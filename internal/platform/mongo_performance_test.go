package platform

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"astroapp/backend/internal/swisseph"
	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/event"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// TestMongoBoundedBusinessOperations verifies real transfer bounds, atomic rollback and byte-preserved purchased snapshots.
func TestMongoBoundedBusinessOperations(t *testing.T) {
	store := authenticationMongoFixture(t)
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	large := strings.Repeat("HEAVY_HISTORY_MARKER", 70000)
	now := time.Now().UTC()
	if err := store.Update(ctx, func(s *State) error {
		s.Users["owner"] = &User{ID: "owner"}
		for _, owner := range []string{"owner", "other"} {
			s.Reports[owner] = &Report{ID: owner, UserID: owner, Birth: Birth{Name: owner, Date: "1995-11-29", Time: "12:35", PlaceID: "delhi"}, Chart: &swisseph.Kundali{Lagna: swisseph.ZodiacPosition{RashiNumber: 1}}, Rules: []Rule{{Hindi: large}}}
		}
		s.Orders["paid"] = &Order{ID: "paid", UserID: "owner", Product: "pdf", Status: "paid", Snapshot: s.Reports["owner"], RefundReason: "old reason"}
		for _, key := range []string{"active-hold", "expired-hold", "cancelled-hold", "captured-hold"} {
			order := &Order{ID: key, Status: "pending", Gemstone: &GemstoneSale{HoldUntil: now.Add(time.Hour), Items: []ShopLine{{ProductID: "stone", Quantity: 2}}}}
			if key == "expired-hold" {
				order.Gemstone.HoldUntil = now.Add(-time.Hour)
			}
			if key == "cancelled-hold" {
				order.Status = "cancelled"
			}
			if key == "captured-hold" {
				order.Status = "paid"
				order.PaidAt = &now
			}
			s.Orders[key] = order
		}
		audit(s, "fixture", "existing.audit", "paid")
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	var purchase bson.Raw
	if err := store.db.Collection("records").FindOne(ctx, bson.M{"_id": "orders:paid"}).Decode(&purchase); err != nil {
		t.Fatal(err)
	}
	snapshot := append([]byte(nil), purchase.Lookup("data", "value", "snapshot").Value...)
	var transferred atomic.Int64
	var heavy atomic.Bool
	monitor := &event.CommandMonitor{Succeeded: func(_ context.Context, e *event.CommandSucceededEvent) {
		if e.CommandName == "find" || e.CommandName == "getMore" {
			transferred.Add(int64(len(e.Reply)))
			if bytes.Contains(e.Reply, []byte("HEAVY_HISTORY_MARKER")) {
				heavy.Store(true)
			}
		}
	}}
	client, err := mongo.Connect(options.Client().ApplyURI(os.Getenv("MONGODB_TEST_URI")).SetMonitor(monitor))
	if err != nil {
		t.Fatal(err)
	}
	defer client.Disconnect(context.Background())
	tracked := &Store{client: client, db: client.Database(store.db.Name()), state: seed()}
	a := testApp(t)
	a.Store = tracked
	if err = tracked.viewShopCatalog(ctx, func(s *State) error {
		if heldShopQuantity(s, "stone", "", now) != 2 {
			return fmt.Errorf("catalogue query changed active stock holds")
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	if w := request(t, a, "GET", "/api/slots", nil, nil, ""); w.Code != 200 {
		t.Fatalf("slots failed: %d", w.Code)
	}
	if err = tracked.viewMatchingProfiles(ctx, "owner", func(s *State) error {
		if len(s.Reports) != 1 || s.Reports["owner"].Chart == nil || len(s.Reports["owner"].Rules) != 0 {
			return fmt.Errorf("invalid profile metadata")
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	newReport := &Report{ID: "new", UserID: "owner", Birth: Birth{Name: "New report"}}
	if err = tracked.saveOwnedReport(ctx, newReport); err != nil {
		t.Fatal(err)
	}
	if err = tracked.deleteOwnedReport(ctx, "other", "owner"); err == nil {
		t.Fatal("cross-owner report deletion succeeded")
	}
	if err = tracked.deleteOwnedReport(ctx, "new", "owner"); err != nil {
		t.Fatal(err)
	}
	if err = tracked.appendEvent(ctx, Event{Name: "landing_visit", At: time.Now().UTC()}); err != nil {
		t.Fatal(err)
	}
	if err = tracked.updateBusiness(ctx, "", func(s *State) error {
		if len(s.Reports) != 0 || s.Orders["paid"].Snapshot != nil {
			return fmt.Errorf("business transaction downloaded report bodies")
		}
		s.Orders["paid"].Status = "refunded"
		s.Orders["paid"].RefundReason = ""
		audit(s, "owner", "metadata.updated", "paid")
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	if heavy.Load() || transferred.Load() > 100000 {
		t.Fatalf("bounded operations read heavy history: bytes=%d, heavy=%v", transferred.Load(), heavy.Load())
	}
	for _, change := range []func(*State) error{
		func(s *State) error { s.Orders["paid"].Status = "failed"; return fmt.Errorf("rollback fixture") },
		func(s *State) error { s.Orders["paid"].Snapshot = &Report{ID: "replacement"}; return nil },
		func(s *State) error { delete(s.Orders, "paid"); return nil },
	} {
		if err = tracked.updateBusiness(ctx, "", change); err == nil {
			t.Fatal("unsafe or aborted update was committed")
		}
	}
	var after bson.Raw
	if err = store.db.Collection("records").FindOne(ctx, bson.M{"_id": "orders:paid"}).Decode(&after); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(snapshot, after.Lookup("data", "value", "snapshot").Value) || after.Lookup("data", "value", "status").StringValue() != "refunded" {
		t.Fatal("metadata update changed purchased snapshot or rollback failed")
	}
	if after.Lookup("data", "value", "refund_reason").Type != 0 {
		t.Fatal("removed metadata field was retained")
	}
	if err = store.ViewKinds(ctx, []string{"audits"}, func(s *State) error {
		if len(s.Audits) != 4 || s.Audits[0].Action != "existing.audit" || s.Audits[3].Action != "metadata.updated" {
			return fmt.Errorf("targeted audit appends lost history or order")
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	if err = store.updateBusiness(ctx, "owner", func(s *State) error {
		if len(s.Reports) != 1 || len(s.Reports["owner"].Rules) != 1 {
			return fmt.Errorf("PDF checkout did not load its sole report input")
		}
		copy := *s.Reports["owner"]
		s.Orders["new-pdf"] = &Order{ID: "new-pdf", UserID: "owner", Product: "pdf", Snapshot: &copy}
		s.Reports["owner"].Birth.Name = "must not persist"
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	var owned record
	if err = store.db.Collection("records").FindOne(ctx, bson.M{"_id": "reports:owner"}).Decode(&owned); err != nil || owned.Data.Lookup("value", "birth", "name").StringValue() != "owner" {
		t.Fatal("read-only checkout input was persisted")
	}
	if err = store.db.Collection("records").FindOne(ctx, bson.M{"_id": "orders:new-pdf"}).Decode(&owned); err != nil || owned.Data.Lookup("value", "snapshot", "id").StringValue() != "owner" {
		t.Fatal("new PDF snapshot was not saved")
	}
	t.Logf("public reads, report writes, analytics and business transition transferred %d bytes; purchased snapshot unchanged", transferred.Load())
}

// TestMongoCappedLogAfterCanonicalWrite retains ordered newest events when targeted appends and legacy full writes alternate.
func TestMongoCappedLogAfterCanonicalWrite(t *testing.T) {
	store := authenticationMongoFixture(t)
	ctx := context.Background()
	for _, name := range []string{"first", "second", "third"} {
		if err := store.transactRecords(ctx, func(tx context.Context) error { return store.appendMongoLog(tx, "events", Event{Name: name}, 2) }); err != nil {
			t.Fatal(err)
		}
	}
	if err := store.Update(ctx, func(*State) error { return nil }); err != nil {
		t.Fatal(err)
	}
	if err := store.transactRecords(ctx, func(tx context.Context) error { return store.appendMongoLog(tx, "events", Event{Name: "fourth"}, 2) }); err != nil {
		t.Fatal(err)
	}
	if err := store.ViewKinds(ctx, []string{"events"}, func(s *State) error {
		if len(s.Events) != 2 || s.Events[0].Name != "third" || s.Events[1].Name != "fourth" {
			return fmt.Errorf("event retention or ordering changed")
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
}

// TestMongoReportLimitAcrossConnections prevents concurrent report saves from exceeding the customer's fifty-report limit.
func TestMongoReportLimitAcrossConnections(t *testing.T) {
	first := authenticationMongoFixture(t)
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	if err := first.Update(ctx, func(s *State) error {
		s.Users["owner"] = &User{ID: "owner"}
		for i := 0; i < 49; i++ {
			key := fmt.Sprintf("existing-%d", i)
			s.Reports[key] = &Report{ID: key, UserID: "owner"}
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	second, err := OpenStore(ctx, os.Getenv("MONGODB_TEST_URI"), "", first.db.Name())
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	var group sync.WaitGroup
	var saved atomic.Int32
	for i, store := range []*Store{first, second} {
		group.Add(1)
		go func(i int, store *Store) {
			defer group.Done()
			if store.saveOwnedReport(ctx, &Report{ID: fmt.Sprintf("new-%d", i), UserID: "owner"}) == nil {
				saved.Add(1)
			}
		}(i, store)
	}
	group.Wait()
	count, err := first.db.Collection("records").CountDocuments(ctx, bson.M{"kind": "reports", "data.value.user_id": "owner"})
	if err != nil || saved.Load() != 1 || count != 50 {
		t.Fatalf("report limit lost across connections: saves=%d total=%d err=%v", saved.Load(), count, err)
	}
}
