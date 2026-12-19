package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/AntVith/FinSight/backend/db/repository"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
)

// learnMaxCompletedLessons caps stored completions per user.
const learnMaxCompletedLessons = 100

var learnLessonIDPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,63}$`)

// learnIncomeBands is the server-validated set of monthly income bands.
var learnIncomeBands = map[string]struct{}{
	"under_2k": {}, "2k_4k": {}, "4k_6k": {}, "6k_9k": {}, "9k_plus": {},
}

type learnCompletionResponse struct {
	LessonID    string    `json:"lesson_id"`
	CompletedAt time.Time `json:"completed_at"`
}

type learnProfileResponse struct {
	MonthlyIncomeBand *string `json:"monthly_income_band"`
	HasChildren       *bool   `json:"has_children"`
	HasStudentLoans   *bool   `json:"has_student_loans"`
}

type learnProgressResponse struct {
	Completed []learnCompletionResponse `json:"completed"`
	Profile   learnProfileResponse      `json:"profile"`
}

func newLearnProfileResponse(profile *repository.LearnProfile) learnProfileResponse {
	return learnProfileResponse{
		MonthlyIncomeBand: profile.MonthlyIncomeBand,
		HasChildren:       profile.HasChildren,
		HasStudentLoans:   profile.HasStudentLoans,
	}
}

// getLearnProgressHandler returns completed lessons plus the user's learn profile.
func getLearnProgressHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	completions, err := repository.ListLearnCompletions(r.Context(), userIdentifier)
	if err != nil {
		writeLoggedInternalError(w, "load learn progress", err, "could not load learn progress")
		return
	}
	profile, err := repository.GetLearnProfile(r.Context(), userIdentifier)
	if err != nil {
		writeLoggedInternalError(w, "load learn profile", err, "could not load learn progress")
		return
	}

	response := learnProgressResponse{
		Completed: make([]learnCompletionResponse, 0, len(completions)),
		Profile:   newLearnProfileResponse(profile),
	}
	for _, completion := range completions {
		response.Completed = append(response.Completed, learnCompletionResponse{
			LessonID: completion.LessonID, CompletedAt: completion.CompletedAt,
		})
	}
	writeJSON(w, http.StatusOK, response)
}

// putLearnLessonHandler marks one lesson complete; repeating the call is a no-op.
func putLearnLessonHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	lessonID := chi.URLParam(r, "lesson_id")
	if !learnLessonIDPattern.MatchString(lessonID) {
		writeError(w, http.StatusBadRequest, "invalid lesson id")
		return
	}

	completion, err := repository.CompleteLesson(r.Context(), userIdentifier, lessonID, learnMaxCompletedLessons)
	if errors.Is(err, repository.ErrLearnProgressLimit) {
		writeError(w, http.StatusConflict, "lesson limit reached")
		return
	}
	if err != nil {
		writeLoggedInternalError(w, "complete lesson", err, "could not save progress")
		return
	}
	writeJSON(w, http.StatusOK, learnCompletionResponse{
		LessonID: completion.LessonID, CompletedAt: completion.CompletedAt,
	})
}

// deleteLearnProgressHandler resets all completed lessons for the user.
func deleteLearnProgressHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	if err := repository.ResetLearnProgress(r.Context(), userIdentifier); err != nil {
		writeLoggedInternalError(w, "reset learn progress", err, "could not reset progress")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// parseLearnProfilePatch validates a partial profile body. A JSON null clears a field.
func parseLearnProfilePatch(body []byte) (repository.LearnProfilePatch, bool) {
	var patch repository.LearnProfilePatch
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(body, &fields); err != nil || len(fields) == 0 {
		return patch, false
	}
	for name, raw := range fields {
		isNull := bytes.Equal(bytes.TrimSpace(raw), []byte("null"))
		switch name {
		case "monthly_income_band":
			patch.SetMonthlyIncomeBand = true
			if isNull {
				continue
			}
			var band string
			if err := json.Unmarshal(raw, &band); err != nil {
				return patch, false
			}
			if _, valid := learnIncomeBands[band]; !valid {
				return patch, false
			}
			patch.MonthlyIncomeBand = &band
		case "has_children", "has_student_loans":
			var value *bool
			if !isNull {
				var parsed bool
				if err := json.Unmarshal(raw, &parsed); err != nil {
					return patch, false
				}
				value = &parsed
			}
			if name == "has_children" {
				patch.SetHasChildren, patch.HasChildren = true, value
			} else {
				patch.SetHasStudentLoans, patch.HasStudentLoans = true, value
			}
		default:
			return patch, false
		}
	}
	return patch, true
}

// putLearnProfileHandler partially updates the learn profile; null clears a field.
func putLearnProfileHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	var body json.RawMessage
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid profile")
		return
	}
	patch, valid := parseLearnProfilePatch(body)
	if !valid {
		writeError(w, http.StatusBadRequest, "invalid profile")
		return
	}

	profile, err := repository.UpdateLearnProfile(r.Context(), userIdentifier, patch)
	if err != nil {
		writeLoggedInternalError(w, "save learn profile", err, "could not save profile")
		return
	}
	writeJSON(w, http.StatusOK, newLearnProfileResponse(profile))
}

// deleteLearnProfileHandler removes every stored profile answer for the user.
func deleteLearnProfileHandler(w http.ResponseWriter, r *http.Request) {
	userIdentifier, authenticated := finsightAuth.AuthenticatedUserID(r.Context())
	if !authenticated {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	if err := repository.DeleteLearnProfile(r.Context(), userIdentifier); err != nil {
		writeLoggedInternalError(w, "delete learn profile", err, "could not delete profile")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
