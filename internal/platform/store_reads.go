package platform

import (
	"context"

	"go.mongodb.org/mongo-driver/v2/bson"
)

// viewMatchingProfiles reads owned birth metadata and a chart-presence marker, never entire report readings.
func (s *Store) viewMatchingProfiles(ctx context.Context, userID string, read func(*State) error) error {
	if s.client == nil {
		return s.ViewKinds(ctx, []string{"reports"}, read)
	}
	projection := bson.D{{Key: "kind", Value: 1}, {Key: "key", Value: 1}}
	for _, field := range []string{"id", "user_id", "birth", "created", "chart.lagna.rashi_number"} {
		projection = append(projection, bson.E{Key: "data.value." + field, Value: 1})
	}
	return s.viewMongo(ctx, bson.D{{Key: "kind", Value: "reports"}, {Key: "data.value.user_id", Value: userID}}, projection, read)
}

// viewOrder reads one order and its PDF job; callers retain ownership, payment and readiness checks.
// Snapshot omission is only for read-only entitlement or payment metadata checks.
func (s *Store) viewOrder(ctx context.Context, id string, snapshot bool, read func(*State) error) error {
	if s.client == nil {
		if snapshot {
			return s.ViewKinds(ctx, []string{"orders", "jobs"}, read)
		}
		return s.ViewWithoutOrderSnapshots(ctx, []string{"orders", "jobs"}, read)
	}
	filter := bson.D{{Key: "$or", Value: bson.A{
		bson.M{"kind": "orders", "key": id},
		bson.M{"kind": "jobs", "key": "pdf:" + id + ":1"},
	}}}
	var projection bson.D
	if !snapshot {
		projection = bson.D{{Key: "data.value.snapshot", Value: 0}}
	}
	return s.viewMongo(ctx, filter, projection, read)
}

// viewShopCatalog reads products/settings and unpaid, uncancelled stock-hold candidates.
// The existing heldShopQuantity predicate remains authoritative after this database prefilter.
func (s *Store) viewShopCatalog(ctx context.Context, read func(*State) error) error {
	if s.client == nil {
		return s.ViewWithoutOrderSnapshots(ctx, []string{"settings", "gemstones", "orders"}, read)
	}
	filter := bson.D{{Key: "$or", Value: bson.A{
		bson.M{"kind": bson.M{"$in": bson.A{"settings", "gemstones"}}},
		bson.M{"kind": "orders", "data.value.paid_at": nil,
			"data.value.gemstone": bson.M{"$ne": nil},
			"data.value.status":   bson.M{"$nin": bson.A{"cancelled", "expired"}}},
	}}}
	return s.viewMongo(ctx, filter, bson.D{{Key: "data.value.snapshot", Value: 0}}, read)
}

// viewWorkerJob retrieves only the job's business record; only PDF rendering loads its immutable snapshot.
func (s *Store) viewWorkerJob(ctx context.Context, job *Job, read func(*State) error) error {
	if s.client == nil {
		if job.Kind == "pdf" {
			return s.ViewKinds(ctx, []string{"orders", "bookings", "meetings", "users"}, read)
		}
		return s.ViewWithoutOrderSnapshots(ctx, []string{"orders", "bookings", "meetings", "users"}, read)
	}
	filter := bson.D{{Key: "$or", Value: bson.A{
		bson.M{"kind": "users"},
		bson.M{"kind": bson.M{"$in": bson.A{"orders", "bookings", "meetings"}}, "key": job.Ref},
	}}}
	var projection bson.D
	if job.Kind != "pdf" {
		projection = bson.D{{Key: "data.value.snapshot", Value: 0}}
	}
	return s.viewMongo(ctx, filter, projection, read)
}
