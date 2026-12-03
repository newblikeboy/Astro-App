package platform

import (
	"context"

	"go.mongodb.org/mongo-driver/v2/bson"
)

// viewAccount reads dashboard data; MongoDB filters report ownership and projects out report bodies and purchased snapshots.
// Report bodies are loaded separately through the ownership-checked report endpoint.
func (s *Store) viewAccount(ctx context.Context, userID string, read func(*State) error) error {
	if s.client == nil {
		return s.ViewWithoutOrderSnapshots(ctx, []string{"users", "settings", "reports", "orders", "bookings", "jobs"}, read)
	}
	filter := bson.D{{Key: "$or", Value: bson.A{
		bson.M{"kind": "users", "key": userID},
		bson.M{"kind": "settings"},
		bson.M{"kind": bson.M{"$in": bson.A{"reports", "orders", "bookings"}}, "data.value.user_id": userID},
		bson.M{"kind": "jobs", "data.value.kind": "pdf"},
	}}}
	projection := bson.D{{Key: "data.value.snapshot", Value: 0}}
	for _, field := range []string{"source_readings", "source_interpretation", "source_house_routes", "guruji_faladesh", "numerology", "chart", "details", "navamsa", "dasha", "checks", "transits", "rules", "limitations"} {
		projection = append(projection, bson.E{Key: "data.value." + field, Value: 0})
	}
	return s.viewMongo(ctx, filter, projection, read)
}

// viewOwnedReport narrows MongoDB reads to one owned report; both stores retain the handler's ownership check.
func (s *Store) viewOwnedReport(ctx context.Context, id, userID string, read func(*State) error) error {
	if s.client == nil {
		return s.ViewKinds(ctx, []string{"reports"}, read)
	}
	return s.viewMongo(ctx, bson.D{{Key: "kind", Value: "reports"}, {Key: "key", Value: id}, {Key: "data.value.user_id", Value: userID}}, nil, read)
}
