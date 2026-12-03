package platform

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/event"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
	"golang.org/x/crypto/bcrypt"
)

// authenticationMongoFixture opens a disposable test database only through the explicit isolated Mongo test URI.
func authenticationMongoFixture(t *testing.T) *Store {
	t.Helper()
	uri := os.Getenv("MONGODB_TEST_URI")
	if uri == "" {
		t.Skip("set MONGODB_TEST_URI to an isolated replica set")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	t.Cleanup(cancel)
	if os.Getenv("MONGODB_TEST_INIT") == "true" {
		if !strings.HasPrefix(uri, "mongodb://127.0.0.1:27028/") {
			t.Fatal("test initialization requires dedicated localhost port 27028")
		}
		client, err := mongo.Connect(options.Client().ApplyURI("mongodb://127.0.0.1:27028/?directConnection=true"))
		if err != nil {
			t.Fatal(err)
		}
		var hello bson.M
		_ = client.Database("admin").RunCommand(ctx, bson.D{{Key: "hello", Value: 1}}).Decode(&hello)
		if hello["setName"] == nil {
			if err = client.Database("admin").RunCommand(ctx, bson.D{{Key: "replSetInitiate", Value: bson.M{"_id": "m4ytest", "members": bson.A{bson.M{"_id": 0, "host": "127.0.0.1:27028"}}}}}).Err(); err != nil {
				t.Fatal(err)
			}
		}
		_ = client.Disconnect(ctx)
	}
	name := "m4y_test_auth_" + strings.TrimPrefix(id("db"), "db_")
	store, err := OpenStore(ctx, uri, "", name)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = store.db.Drop(context.Background()); store.Close() })
	return store
}

// TestMongoAuthenticationUsesBoundedRecords checks real Mongo transactions, payload size, ownership, immutable purchases and cross-connection signup uniqueness.
func TestMongoAuthenticationUsesBoundedRecords(t *testing.T) {
	first := authenticationMongoFixture(t)
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	digest, err := bcrypt.GenerateFromPassword([]byte("Fixture!123"), bcrypt.DefaultCost)
	if err != nil {
		t.Fatal(err)
	}
	large := strings.Repeat("HEAVY_REPORT_MARKER", 75000)
	if err = first.Update(ctx, func(s *State) error {
		for _, owner := range []string{"owner", "other"} {
			s.Users[owner] = &User{ID: owner, Email: owner + "@example.test"}
			s.Reports[owner] = &Report{ID: owner, UserID: owner, Birth: Birth{Name: owner}, Place: Places[0], Rules: []Rule{{Hindi: large}}}
		}
		s.PasswordCredentials["owner"] = &PasswordCredential{Hash: string(digest)}
		s.Orders["paid"] = &Order{ID: "paid", UserID: "owner", Snapshot: s.Reports["owner"]}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
	var purchase bson.Raw
	if err = first.db.Collection("records").FindOne(ctx, bson.M{"_id": "orders:paid"}).Decode(&purchase); err != nil {
		t.Fatal(err)
	}
	before := sha256.Sum256(purchase)
	var allowBodies atomic.Bool
	var unexpected atomic.Int64
	var transferred atomic.Int64
	monitor := &event.CommandMonitor{Succeeded: func(_ context.Context, event *event.CommandSucceededEvent) {
		if event.CommandName != "find" && event.CommandName != "getMore" {
			return
		}
		cursor, ok := event.Reply.Lookup("cursor").DocumentOK()
		if !ok || cursor.Lookup("ns").StringValue() != first.db.Name()+".records" {
			return
		}
		batch, ok := cursor.Lookup("firstBatch").ArrayOK()
		if !ok {
			batch, _ = cursor.Lookup("nextBatch").ArrayOK()
		}
		values, _ := batch.Values()
		for _, value := range values {
			doc, _ := value.DocumentOK()
			transferred.Add(int64(len(doc)))
			kind, _ := doc.Lookup("kind").StringValueOK()
			if !allowBodies.Load() && (kind == "reports" || kind == "orders") {
				unexpected.Add(1)
			}
		}
	}}
	client, err := mongo.Connect(options.Client().ApplyURI(os.Getenv("MONGODB_TEST_URI")).SetMonitor(monitor))
	if err != nil {
		t.Fatal(err)
	}
	defer client.Disconnect(context.Background())
	tracked := &Store{client: client, db: client.Database(first.db.Name()), state: seed()}
	a := testApp(t)
	a.Store = tracked
	w := request(t, a, "POST", "/api/auth/login", map[string]string{"email": "owner@example.test", "password": "Fixture!123"}, nil, "")
	if w.Code != 200 || len(w.Result().Cookies()) != 1 {
		t.Fatalf("login failed: %d", w.Code)
	}
	cookie := w.Result().Cookies()[0]
	if w = request(t, a, "GET", "/api/me?summary=1", nil, cookie, ""); w.Code != 200 || unexpected.Load() != 0 || transferred.Load() > 50000 {
		t.Fatal("login/session summary transferred unrelated business records")
	}
	allowBodies.Store(true)
	transferred.Store(0)
	w = request(t, a, "GET", "/api/me?dashboard=1", nil, cookie, "")
	var dashboard struct {
		Reports []Report `json:"reports"`
	}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &dashboard) != nil || len(dashboard.Reports) != 1 || dashboard.Reports[0].ID != "owner" || strings.Contains(w.Body.String(), "HEAVY_REPORT_MARKER") || transferred.Load() > 50000 {
		t.Fatalf("dashboard did not project owned report metadata: status=%d, bytes=%d", w.Code, transferred.Load())
	}
	if w = request(t, a, "GET", "/api/reports/other", nil, cookie, ""); w.Code != 404 {
		t.Fatal("another customer's report was accessible")
	}
	allowBodies.Store(false)
	transferred.Store(0)
	otherApp := testApp(t)
	otherApp.Store = first
	var group sync.WaitGroup
	codes := make(chan int, 2)
	for _, app := range []*App{a, otherApp} {
		group.Add(1)
		go func(app *App) {
			defer group.Done()
			codes <- request(t, app, "POST", "/api/auth/register", map[string]string{"email": "unique@example.test", "password": "Fixture!123"}, nil, "").Code
		}(app)
	}
	group.Wait()
	close(codes)
	counts := map[int]int{}
	for code := range codes {
		counts[code]++
	}
	if counts[200] != 1 || counts[409] != 1 || unexpected.Load() != 0 {
		t.Fatalf("scoped signup lost uniqueness or read report bodies: %v", counts)
	}
	var after bson.Raw
	if err = first.db.Collection("records").FindOne(ctx, bson.M{"_id": "orders:paid"}).Decode(&after); err != nil || sha256.Sum256(after) != before {
		t.Fatal("authentication rewrote the purchased report snapshot")
	}
}
