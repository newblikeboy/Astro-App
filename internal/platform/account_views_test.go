package platform

import (
	"encoding/json"
	"strings"
	"testing"
)

// TestAccountSummaryAndDashboard checks explicit metadata views, ownership and separate loading of a saved report body.
func TestAccountSummaryAndDashboard(t *testing.T) {
	a := testApp(t)
	putUser(t, a, "owner")
	putUser(t, a, "other")
	cookie, _ := authorize(t, a, "owner", "customer")
	for _, owner := range []string{"owner", "other"} {
		a.Store.state.Reports[owner] = &Report{ID: owner, UserID: owner, Birth: Birth{Name: owner}, Place: Places[0], Rules: []Rule{{Hindi: "PRIVATE REPORT BODY"}}}
	}
	a.Store.state.Orders["paid"] = &Order{ID: "paid", UserID: "owner", Snapshot: a.Store.state.Reports["owner"]}
	var response struct {
		Reports       []Report `json:"reports"`
		Orders        []Order  `json:"orders"`
		DetailsLoaded bool     `json:"details_loaded"`
	}
	w := request(t, a, "GET", "/api/me?summary=1", nil, cookie, "")
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &response) != nil || response.DetailsLoaded || len(response.Reports) != 0 || len(response.Orders) != 0 {
		t.Fatalf("invalid session summary: %d", w.Code)
	}
	w = request(t, a, "GET", "/api/me?dashboard=1", nil, cookie, "")
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &response) != nil || !response.DetailsLoaded || len(response.Reports) != 1 || response.Reports[0].ID != "owner" || len(response.Orders) != 1 || response.Orders[0].Snapshot != nil {
		t.Fatalf("invalid owned dashboard: %d", w.Code)
	}
	if strings.Contains(w.Body.String(), "PRIVATE REPORT BODY") || len(response.Reports[0].Rules) != 0 {
		t.Fatal("dashboard transferred a full report body")
	}
	if a.Store.state.Orders["paid"].Snapshot != a.Store.state.Reports["owner"] || len(a.Store.state.Reports["owner"].Rules) != 1 {
		t.Fatal("metadata view changed stored report data")
	}
	if w = request(t, a, "GET", "/api/reports/owner", nil, cookie, ""); w.Code != 200 {
		t.Fatal("owned report is unavailable")
	}
	if w = request(t, a, "GET", "/api/reports/other", nil, cookie, ""); w.Code != 404 {
		t.Fatal("metadata view bypassed report ownership")
	}
}
