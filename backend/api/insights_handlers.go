package api

import (
	"net/http"
	"strconv"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/insights"
)

const (
	defaultHistoryLimit = 12
	maxHistoryLimit     = 24
)

type insightHistoryItem struct {
	ID          int    `json:"id"`
	PeriodStart string `json:"period_start"`
	PeriodEnd   string `json:"period_end"`
	Summary     string `json:"summary"`
	CreatedAt   string `json:"created_at"`
}

// parseBoundedInt reads an optional integer query value; ok is false when the
// value is present but not an integer within [minimum, maximum].
func parseBoundedInt(raw string, fallback, minimum, maximum int) (value int, ok bool) {
	if raw == "" {
		return fallback, true
	}
	parsed, err := strconv.Atoi(raw)
	if err != nil || parsed < minimum || parsed > maximum {
		return 0, false
	}
	return parsed, true
}

// getInsightHistoryHandler lists the caller's past insights, newest first,
// including every run within the same month.
func getInsightHistoryHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	limit, ok := parseBoundedInt(r.URL.Query().Get("limit"), defaultHistoryLimit, 1, maxHistoryLimit)
	if !ok {
		writeError(w, http.StatusBadRequest, "limit must be an integer from 1 to 24")
		return
	}

	history, err := repository.ListInsightHistory(r.Context(), userIdentifier, limit)
	if err != nil {
		writeLoggedInternalError(w, "load insight history", err, "could not load insight history")
		return
	}

	items := make([]insightHistoryItem, 0, len(history))
	for _, entry := range history {
		items = append(items, insightHistoryItem{
			ID:          entry.ID,
			PeriodStart: entry.PeriodStart.Format("2006-01-02"),
			PeriodEnd:   entry.PeriodEnd.Format("2006-01-02"),
			Summary:     entry.Summary,
			CreatedAt:   entry.CreatedAt.UTC().Format(time.RFC3339),
		})
	}
	writeJSON(w, http.StatusOK, items)
}

// getInsightTrendsHandler returns month-over-month category spend for ?months=N.
func getInsightTrendsHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	months, ok := parseBoundedInt(r.URL.Query().Get("months"), insights.DefaultTrendMonths, 1, insights.MaxTrendMonths)
	if !ok {
		writeError(w, http.StatusBadRequest, "months must be an integer from 1 to 12")
		return
	}

	trends, err := insights.BuildTrends(r.Context(), userIdentifier, months, time.Now())
	if err != nil {
		writeLoggedInternalError(w, "load insight trends", err, "could not load insight trends")
		return
	}
	writeJSON(w, http.StatusOK, trends)
}
