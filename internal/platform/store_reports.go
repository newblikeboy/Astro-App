package platform

import (
	"context"
	"fmt"
	"strconv"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
	"go.mongodb.org/mongo-driver/v2/mongo/readconcern"
	"go.mongodb.org/mongo-driver/v2/mongo/writeconcern"
)

// transactRecords serializes targeted writes with all existing business transactions using the shared revision guard.
// The callback must touch only its explicitly queried records; no partial State is passed to Update.
func (s *Store) transactRecords(ctx context.Context, change func(context.Context) error) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	session, err := s.client.StartSession()
	if err != nil {
		return err
	}
	defer session.EndSession(ctx)
	_, err = session.WithTransaction(ctx, func(tx context.Context) (any, error) {
		if _, err := s.db.Collection("transaction_guard").UpdateOne(tx, bson.M{"_id": "state"}, bson.M{"$inc": bson.M{"revision": int64(1)}}); err != nil {
			return nil, err
		}
		return nil, change(tx)
	}, options.Transaction().SetReadConcern(readconcern.Snapshot()).SetWriteConcern(writeconcern.Majority()))
	return err
}

// appendMongoLog appends to the existing ordered log format without downloading its history.
// It runs only inside the shared guarded transaction; capped events retain their newest entries.
func (s *Store) appendMongoLog(ctx context.Context, kind string, value any, cap int64) error {
	var last struct {
		Key string `bson:"key"`
	}
	err := s.db.Collection("records").FindOne(ctx, bson.M{"kind": kind}, options.FindOne().SetSort(bson.D{{Key: "key", Value: -1}}).SetProjection(bson.M{"key": 1})).Decode(&last)
	next := int64(0)
	if err == nil {
		index, parseErr := strconv.ParseInt(last.Key, 10, 64)
		if parseErr != nil || index < 0 || index >= 999999999999 {
			return fmt.Errorf("invalid log sequence")
		}
		next = index + 1
	} else if err != mongo.ErrNoDocuments {
		return err
	}
	record, err := valueRecord(kind, fmt.Sprintf("%012d", next), value)
	if err != nil {
		return err
	}
	if _, err = s.db.Collection("records").InsertOne(ctx, record); err != nil {
		return err
	}
	if cap > 0 && next >= cap {
		_, err = s.db.Collection("records").DeleteMany(ctx, bson.M{"kind": kind, "key": bson.M{"$lte": fmt.Sprintf("%012d", next-cap)}})
	}
	return err
}

// saveOwnedReport inserts one report with an atomic per-owner limit and audit, without reading stored report bodies.
func (s *Store) saveOwnedReport(ctx context.Context, report *Report) error {
	if report == nil || report.ID == "" || report.UserID == "" {
		return fmt.Errorf("owned report required")
	}
	if s.client == nil {
		return s.Update(ctx, func(full *State) error {
			user := full.Users[report.UserID]
			if user == nil || user.Deleted {
				return fmt.Errorf("account unavailable")
			}
			count := 0
			for _, saved := range full.Reports {
				if saved.UserID == report.UserID {
					count++
				}
			}
			if count >= 50 {
				return fmt.Errorf("50 saved reports limit; remove an older report")
			}
			if full.Reports[report.ID] != nil {
				return fmt.Errorf("report already exists")
			}
			full.Reports[report.ID] = report
			audit(full, report.UserID, "report.saved", report.ID)
			return nil
		})
	}
	return s.transactRecords(ctx, func(tx context.Context) error {
		users, err := s.db.Collection("records").CountDocuments(tx, bson.M{"kind": "users", "key": report.UserID, "data.value.deleted": bson.M{"$ne": true}})
		if err != nil {
			return err
		}
		if users != 1 {
			return fmt.Errorf("account unavailable")
		}
		count, err := s.db.Collection("records").CountDocuments(tx, bson.M{"kind": "reports", "data.value.user_id": report.UserID})
		if err != nil {
			return err
		}
		if count >= 50 {
			return fmt.Errorf("50 saved reports limit; remove an older report")
		}
		entity, err := valueRecord("reports", report.ID, report)
		if err != nil {
			return err
		}
		if _, err = s.db.Collection("records").InsertOne(tx, entity); err != nil {
			return err
		}
		return s.appendMongoLog(tx, "audits", Audit{time.Now().UTC(), report.UserID, "report.saved", report.ID}, 0)
	})
}

// deleteOwnedReport removes only the owned report and appends its audit; purchased snapshots are separate immutable records.
func (s *Store) deleteOwnedReport(ctx context.Context, reportID, userID string) error {
	if s.client == nil {
		return s.Update(ctx, func(full *State) error {
			report := full.Reports[reportID]
			if report == nil || report.UserID != userID {
				return fmt.Errorf("report not found")
			}
			delete(full.Reports, reportID)
			audit(full, userID, "report.deleted", reportID)
			return nil
		})
	}
	return s.transactRecords(ctx, func(tx context.Context) error {
		result, err := s.db.Collection("records").DeleteOne(tx, bson.M{"kind": "reports", "key": reportID, "data.value.user_id": userID})
		if err != nil {
			return err
		}
		if result.DeletedCount != 1 {
			return fmt.Errorf("report not found")
		}
		return s.appendMongoLog(tx, "audits", Audit{time.Now().UTC(), userID, "report.deleted", reportID}, 0)
	})
}

// appendEvent writes one validated consented analytics event without loading reports or purchased snapshots.
func (s *Store) appendEvent(ctx context.Context, event Event) error {
	if s.client == nil {
		return s.Update(ctx, func(full *State) error {
			full.Events = append(full.Events, event)
			if len(full.Events) > 100000 {
				full.Events = full.Events[len(full.Events)-100000:]
			}
			return nil
		})
	}
	return s.transactRecords(ctx, func(tx context.Context) error { return s.appendMongoLog(tx, "events", event, 100000) })
}
