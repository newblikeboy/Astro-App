package platform

import (
	"bytes"
	"context"
	"fmt"
	"testing"
)

// TestAuthenticationWritesStayInScope checks rollback, deletion and preservation of unrelated reports and purchased snapshots.
func TestAuthenticationWritesStayInScope(t *testing.T) {
	a := testApp(t)
	putUser(t, a, "owner")
	a.Store.state.Reports["private"] = &Report{ID: "private", UserID: "owner", Birth: Birth{Name: "Keep this report"}}
	a.Store.state.Orders["paid"] = &Order{ID: "paid", Snapshot: &Report{Birth: Birth{Name: "Keep this purchase"}}}
	before, err := encodeState(a.Store.state)
	if err != nil {
		t.Fatal(err)
	}
	err = a.Store.updateAuthentication(context.Background(), []string{"users", "sessions"}, func(s *State) error {
		s.Users["owner"].Marketing = true
		s.Sessions["new"] = &Session{UserID: "owner", Role: "customer"}
		// Even an incorrect callback cannot write an undeclared record kind.
		s.Reports["private"] = &Report{ID: "changed"}
		return nil
	})
	if err != nil || !a.Store.state.Users["owner"].Marketing || a.Store.state.Sessions["new"] == nil {
		t.Fatalf("authentication update failed: %v", err)
	}
	after, err := encodeState(a.Store.state)
	if err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"reports:private", "orders:paid", "settings:root"} {
		if !bytes.Equal(before[key].Data, after[key].Data) {
			t.Fatalf("authentication changed unrelated record: %s", key)
		}
	}
	err = a.Store.updateAuthentication(context.Background(), []string{"sessions"}, func(s *State) error {
		delete(s.Sessions, "new")
		return fmt.Errorf("rollback")
	})
	if err == nil || a.Store.state.Sessions["new"] == nil {
		t.Fatal("failed authentication update was committed")
	}
	if err = a.Store.updateAuthentication(context.Background(), []string{"reports"}, func(*State) error { return nil }); err == nil {
		t.Fatal("authentication accepted a business-record scope")
	}
	if err = a.Store.updateAuthentication(context.Background(), []string{"sessions"}, func(s *State) error { delete(s.Sessions, "new"); return nil }); err != nil || a.Store.state.Sessions["new"] != nil {
		t.Fatal("session revocation was not persisted")
	}
}
