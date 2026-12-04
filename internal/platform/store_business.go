package platform

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
)

// businessKinds excludes report bodies and password credentials from business/content transitions.
var businessKinds = []string{"settings", "users", "gemstones", "orders", "bookings", "meetings", "jobs", "webhooks", "otps", "sessions", "expenses", "distributions", "reconciliations", "rules", "video_links"}

// updateBusiness preserves the shared transaction guard while omitting immutable order snapshots and unrelated report bodies.
// reportID optionally supplies one read-only report for PDF checkout. Existing snapshots cannot be replaced or deleted here.
// Events and Audits are append buffers, so transitions never download or rewrite their historical entries.
func (s *Store) updateBusiness(ctx context.Context, reportID string, change func(*State) error) error {
	if s.client == nil {
		return s.Update(ctx, func(full *State) error {
			selected, err := stateSubset(full, businessKinds)
			if err != nil {
				return err
			}
			orders := make(map[string]*Order, len(full.Orders))
			for key, order := range full.Orders {
				copy := *order
				copy.Snapshot = nil
				orders[key] = &copy
			}
			selected["orders"] = orders
			if report := full.Reports[reportID]; reportID != "" && report != nil {
				selected["reports"] = map[string]*Report{reportID: report}
			}
			data, err := json.Marshal(selected)
			if err != nil {
				return err
			}
			partial := seed()
			if err = json.Unmarshal(data, partial); err != nil {
				return err
			}
			if err = change(partial); err != nil {
				return err
			}
			for key, original := range full.Orders {
				order := partial.Orders[key]
				if order == nil || order.Snapshot != nil {
					return fmt.Errorf("existing orders and their snapshots cannot be replaced by a business update")
				}
				order.Snapshot = original.Snapshot
			}
			full.Settings, full.Users, full.Gemstones = partial.Settings, partial.Users, partial.Gemstones
			full.Orders, full.Bookings, full.Meetings = partial.Orders, partial.Bookings, partial.Meetings
			full.Jobs, full.Webhooks = partial.Jobs, partial.Webhooks
			full.Events = append(full.Events, partial.Events...)
			if len(full.Events) > 100000 {
				full.Events = full.Events[len(full.Events)-100000:]
			}
			full.Audits = append(full.Audits, partial.Audits...)
			full.OTPs, full.Sessions = partial.OTPs, partial.Sessions
			full.Expenses, full.Distributions, full.Reconciliations = partial.Expenses, partial.Distributions, partial.Reconciliations
			full.Rules, full.VideoLinks = partial.Rules, partial.VideoLinks
			return nil
		})
	}
	return s.transactRecords(ctx, func(tx context.Context) error {
		choices := bson.A{bson.M{"kind": bson.M{"$in": businessKinds}}}
		if reportID != "" {
			choices = append(choices, bson.M{"kind": "reports", "key": reportID})
		}
		filter := bson.D{{Key: "$or", Value: choices}}
		partial, before, err := s.readMongoRecords(tx, filter, bson.D{{Key: "data.value.snapshot", Value: 0}})
		if err != nil {
			return err
		}
		if err = change(partial); err != nil {
			return err
		}
		selected, err := stateSubset(partial, businessKinds)
		if err != nil {
			return err
		}
		after, err := encodeRecordFields(selected)
		if err != nil {
			return err
		}
		writes := []mongo.WriteModel{}
		for key, entity := range after {
			previous, exists := before[key]
			if entity.Kind == "orders" && exists && partial.Orders[entity.Key].Snapshot != nil {
				return fmt.Errorf("purchased snapshots are immutable in business updates")
			}
			if exists && bytes.Equal(previous.Data, entity.Data) {
				continue
			}
			if entity.Kind == "orders" && exists {
				// Only update metadata fields: replacing a projected order would erase its purchased snapshot.
				update, err := orderMetadataUpdate(previous.Data, entity.Data)
				if err != nil {
					return err
				}
				writes = append(writes, mongo.NewUpdateOneModel().SetFilter(bson.M{"_id": key}).SetUpdate(update))
			} else {
				writes = append(writes, mongo.NewReplaceOneModel().SetFilter(bson.M{"_id": key}).SetReplacement(entity).SetUpsert(true))
			}
		}
		for key, entity := range before {
			if entity.Kind == "reports" {
				continue
			} // Target reports are read-only checkout inputs.
			if _, exists := after[key]; !exists {
				if entity.Kind == "orders" {
					return fmt.Errorf("existing orders cannot be deleted by a business update")
				}
				writes = append(writes, mongo.NewDeleteOneModel().SetFilter(bson.M{"_id": key}))
			}
		}
		if len(writes) > 0 {
			_, err = s.db.Collection("records").BulkWrite(tx, writes)
		}
		if err != nil {
			return err
		}
		for _, entry := range partial.Audits {
			if err = s.appendMongoLog(tx, "audits", entry, 0); err != nil {
				return err
			}
		}
		for _, entry := range partial.Events {
			if err = s.appendMongoLog(tx, "events", entry, 100000); err != nil {
				return err
			}
		}
		return nil
	})
}

// orderMetadataUpdate sets/removes ordinary order fields without ever addressing data.value.snapshot.
func orderMetadataUpdate(before, after bson.Raw) (bson.M, error) {
	var old, next struct {
		Value bson.M `bson:"value"`
	}
	if err := bson.Unmarshal(before, &old); err != nil {
		return nil, err
	}
	if err := bson.Unmarshal(after, &next); err != nil {
		return nil, err
	}
	set, unset := bson.M{}, bson.M{}
	for key, value := range next.Value {
		if key != "snapshot" {
			set["data.value."+key] = value
		}
	}
	for key := range old.Value {
		if key != "snapshot" {
			if _, exists := next.Value[key]; !exists {
				unset["data.value."+key] = ""
			}
		}
	}
	update := bson.M{"$set": set}
	if len(unset) > 0 {
		update["$unset"] = unset
	}
	return update, nil
}
