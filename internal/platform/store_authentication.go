package platform

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
	"go.mongodb.org/mongo-driver/v2/mongo/readconcern"
	"go.mongodb.org/mongo-driver/v2/mongo/writeconcern"
)

// authenticationKinds restricts scoped writes to authentication records; reports, purchases and financial records are never writable here.
func authenticationKinds(kinds []string) error {
	if len(kinds) == 0 {
		return fmt.Errorf("authentication scope required")
	}
	for _, kind := range kinds {
		switch kind {
		case "users", "password_credentials", "sessions", "audits":
		default:
			return fmt.Errorf("unsupported authentication scope")
		}
	}
	return nil
}

// updateAuthentication atomically updates only declared authentication kinds under the same revision guard as full business transactions.
// A partial snapshot is never passed to Store.Update or allowed to delete unrelated records.
func (s *Store) updateAuthentication(ctx context.Context, kinds []string, change func(*State) error) error {
	if err := authenticationKinds(kinds); err != nil {
		return err
	}
	if s.client == nil {
		return s.Update(ctx, func(full *State) error {
			selected, err := stateSubset(full, kinds)
			if err != nil {
				return err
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
			for _, kind := range kinds {
				switch kind {
				case "users":
					full.Users = partial.Users
				case "password_credentials":
					full.PasswordCredentials = partial.PasswordCredentials
				case "sessions":
					full.Sessions = partial.Sessions
				case "audits":
					full.Audits = partial.Audits
				}
			}
			return nil
		})
	}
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
		partial, before, err := s.readMongoRecords(tx, bson.D{{Key: "kind", Value: bson.D{{Key: "$in", Value: kinds}}}})
		if err != nil {
			return nil, err
		}
		if err = change(partial); err != nil {
			return nil, err
		}
		selected, err := stateSubset(partial, kinds)
		if err != nil {
			return nil, err
		}
		after, err := encodeRecordFields(selected)
		if err != nil {
			return nil, err
		}
		writes := []mongo.WriteModel{}
		for key, record := range after {
			if old, ok := before[key]; !ok || !bytes.Equal(old.Data, record.Data) {
				writes = append(writes, mongo.NewReplaceOneModel().SetFilter(bson.M{"_id": key}).SetReplacement(record).SetUpsert(true))
			}
		}
		for key := range before {
			if _, ok := after[key]; !ok {
				writes = append(writes, mongo.NewDeleteOneModel().SetFilter(bson.M{"_id": key}))
			}
		}
		if len(writes) > 0 {
			if _, err = s.db.Collection("records").BulkWrite(tx, writes); err != nil {
				return nil, err
			}
		}
		return nil, nil
	}, options.Transaction().SetReadConcern(readconcern.Snapshot()).SetWriteConcern(writeconcern.Majority()))
	return err
}
