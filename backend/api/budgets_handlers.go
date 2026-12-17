package api

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/budgets"
)

type budgetResponse struct {
	CategoryPrimary string  `json:"category_primary"`
	MonthlyLimit    float64 `json:"monthly_limit"`
}

// getBudgetsHandler returns budgets with spend for ?month=YYYY-MM (default: current UTC month).
func getBudgetsHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	now := time.Now().UTC()
	month := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	if rawMonth := r.URL.Query().Get("month"); rawMonth != "" {
		parsedMonth, err := budgets.ParseMonth(rawMonth)
		if err != nil {
			writeError(w, http.StatusBadRequest, "month must be formatted YYYY-MM")
			return
		}
		month = parsedMonth
	}

	summary, err := budgets.BuildSummary(r.Context(), userIdentifier, month, now)
	if err != nil {
		writeLoggedInternalError(w, "load budgets", err, "could not load budgets")
		return
	}
	writeJSON(w, http.StatusOK, summary)
}

// putBudgetHandler creates or updates the limit for one category.
func putBudgetHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	category := chi.URLParam(r, "category_primary")
	if err := budgets.ValidateCategory(category); err != nil {
		writeError(w, http.StatusBadRequest, "invalid category")
		return
	}

	var body struct {
		MonthlyLimit *float64 `json:"monthly_limit"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.MonthlyLimit == nil {
		writeError(w, http.StatusBadRequest, "monthly_limit must be a number")
		return
	}
	limit, err := budgets.ValidateLimit(*body.MonthlyLimit)
	if err != nil {
		writeError(w, http.StatusBadRequest, "monthly_limit must be greater than 0")
		return
	}

	saved, err := repository.UpsertBudget(r.Context(), userIdentifier, category, limit)
	if err != nil {
		writeLoggedInternalError(w, "save budget", err, "could not save budget")
		return
	}
	writeJSON(w, http.StatusOK, budgetResponse{
		CategoryPrimary: saved.CategoryPrimary,
		MonthlyLimit:    saved.MonthlyLimit,
	})
}

// deleteBudgetHandler removes the limit for one category.
func deleteBudgetHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	category := chi.URLParam(r, "category_primary")
	if err := budgets.ValidateCategory(category); err != nil {
		writeError(w, http.StatusBadRequest, "invalid category")
		return
	}

	existed, err := repository.DeleteBudget(r.Context(), userIdentifier, category)
	if err != nil {
		writeLoggedInternalError(w, "delete budget", err, "could not delete budget")
		return
	}
	if !existed {
		writeError(w, http.StatusNotFound, "budget not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
