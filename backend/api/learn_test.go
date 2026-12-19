package api

import (
	"bytes"
	"log"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestLearnRoutesRequireBearer(t *testing.T) {
	router := newTestRouter(t)
	for _, route := range [][2]string{
		{http.MethodGet, "/api/learn/progress"},
		{http.MethodPut, "/api/learn/progress/fake-lesson"},
		{http.MethodDelete, "/api/learn/progress"},
		{http.MethodPut, "/api/learn/profile"},
		{http.MethodDelete, "/api/learn/profile"},
	} {
		if code := send(router, route[0], route[1], `{"has_children":true}`, uniqueTestIP(), nil).Code; code != http.StatusUnauthorized {
			t.Errorf("%s %s without token = %d, want 401", route[0], route[1], code)
		}
	}
}

func TestPutLearnLessonRejectsInvalidIDs(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())
	for _, lessonID := range []string{"Upper", "-lead", "has_underscore", "dot.dot", strings.Repeat("a", 65)} {
		recorder := send(router, http.MethodPut, "/api/learn/progress/"+lessonID, "", uniqueTestIP(), headers)
		if recorder.Code != http.StatusBadRequest {
			t.Errorf("lesson %q = %d, want 400", lessonID, recorder.Code)
		}
	}
}

func TestPutLearnLessonCompletesAndReportsCap(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())
	completedAt := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
	columns := []string{"lesson_id", "completed_at"}

	mock.ExpectExec(`INSERT INTO finsight\.learn_progress`).
		WithArgs(7, "debit-vs-credit", learnMaxCompletedLessons).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectQuery(`FROM finsight\.learn_progress`).
		WillReturnRows(sqlmock.NewRows(columns).AddRow("debit-vs-credit", completedAt))
	recorder := send(router, http.MethodPut, "/api/learn/progress/debit-vs-credit", "", uniqueTestIP(), headers)
	if recorder.Code != http.StatusOK {
		t.Fatalf("complete = %d %s", recorder.Code, recorder.Body.String())
	}
	var body learnCompletionResponse
	decodeJSON(t, recorder, &body)
	if body.LessonID != "debit-vs-credit" || !body.CompletedAt.Equal(completedAt) {
		t.Fatalf("unexpected body %+v", body)
	}

	mock.ExpectExec(`INSERT INTO finsight\.learn_progress`).WillReturnResult(sqlmock.NewResult(0, 0))
	mock.ExpectQuery(`FROM finsight\.learn_progress`).WillReturnRows(sqlmock.NewRows(columns))
	if code := send(router, http.MethodPut, "/api/learn/progress/one-more", "", uniqueTestIP(), headers).Code; code != http.StatusConflict {
		t.Fatalf("over cap = %d, want 409", code)
	}
}

func TestGetLearnProgressReturnsCompletionsAndProfile(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())
	completedAt := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
	mock.ExpectQuery(`FROM finsight\.learn_progress`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"lesson_id", "completed_at"}).AddRow("a-lesson", completedAt))
	mock.ExpectQuery(`FROM finsight\.learn_profile`).
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"monthly_income_band", "has_children", "has_student_loans"}).AddRow("6k_9k", nil, false))

	recorder := send(router, http.MethodGet, "/api/learn/progress", "", uniqueTestIP(), headers)
	if recorder.Code != http.StatusOK {
		t.Fatalf("get = %d %s", recorder.Code, recorder.Body.String())
	}
	var body learnProgressResponse
	decodeJSON(t, recorder, &body)
	if len(body.Completed) != 1 || body.Completed[0].LessonID != "a-lesson" ||
		body.Profile.MonthlyIncomeBand == nil || *body.Profile.MonthlyIncomeBand != "6k_9k" ||
		body.Profile.HasChildren != nil || body.Profile.HasStudentLoans == nil || *body.Profile.HasStudentLoans {
		t.Fatalf("unexpected body %+v", body)
	}
}

func TestGetLearnProgressEmptyCompletedIsArray(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())
	mock.ExpectQuery(`FROM finsight\.learn_progress`).
		WillReturnRows(sqlmock.NewRows([]string{"lesson_id", "completed_at"}))
	mock.ExpectQuery(`FROM finsight\.learn_profile`).
		WillReturnRows(sqlmock.NewRows([]string{"monthly_income_band", "has_children", "has_student_loans"}))

	recorder := send(router, http.MethodGet, "/api/learn/progress", "", uniqueTestIP(), headers)
	if !strings.Contains(recorder.Body.String(), `"completed":[]`) {
		t.Fatalf("expected empty array, got %s", recorder.Body.String())
	}
}

func TestPutLearnProfileValidation(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())
	for _, badBody := range []string{
		``, `{}`, `[]`, `not json`,
		`{"monthly_income_band":"1000000"}`,
		`{"monthly_income_band":-5}`,
		`{"monthly_income_band":"3k_5k"}`,
		`{"monthly_income_cents":-100}`,
		`{"has_children":"yes"}`,
		`{"has_student_loans":1}`,
		`{"unknown":true}`,
	} {
		if code := send(router, http.MethodPut, "/api/learn/profile", badBody, uniqueTestIP(), headers).Code; code != http.StatusBadRequest {
			t.Errorf("body %q = %d, want 400", badBody, code)
		}
	}
}

func TestPutLearnProfilePartialUpdateAndNullClear(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())
	columns := []string{"monthly_income_band", "has_children", "has_student_loans"}

	mock.ExpectQuery(`INSERT INTO finsight\.learn_profile`).
		WithArgs(7, sqlmock.AnyArg(), sqlmock.AnyArg(), sqlmock.AnyArg(), true, true, false).
		WillReturnRows(sqlmock.NewRows(columns).AddRow("4k_6k", true, nil))
	recorder := send(router, http.MethodPut, "/api/learn/profile", `{"monthly_income_band":"4k_6k","has_children":true}`, uniqueTestIP(), headers)
	if recorder.Code != http.StatusOK {
		t.Fatalf("partial = %d %s", recorder.Code, recorder.Body.String())
	}
	var body learnProfileResponse
	decodeJSON(t, recorder, &body)
	if body.MonthlyIncomeBand == nil || *body.MonthlyIncomeBand != "4k_6k" || body.HasChildren == nil || !*body.HasChildren {
		t.Fatalf("unexpected body %+v", body)
	}

	mock.ExpectQuery(`INSERT INTO finsight\.learn_profile`).
		WithArgs(7, nil, nil, nil, true, false, false).
		WillReturnRows(sqlmock.NewRows(columns).AddRow(nil, true, nil))
	recorder = send(router, http.MethodPut, "/api/learn/profile", `{"monthly_income_band":null}`, uniqueTestIP(), headers)
	if recorder.Code != http.StatusOK || !strings.Contains(recorder.Body.String(), `"monthly_income_band":null`) {
		t.Fatalf("null clear = %d %s", recorder.Code, recorder.Body.String())
	}
}

func TestLearnDeleteRoutes(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())

	mock.ExpectExec(`DELETE FROM finsight\.learn_progress WHERE user_id = \$1`).
		WithArgs(7).WillReturnResult(sqlmock.NewResult(0, 3))
	if code := send(router, http.MethodDelete, "/api/learn/progress", "", uniqueTestIP(), headers).Code; code != http.StatusNoContent {
		t.Fatalf("reset progress = %d, want 204", code)
	}
	mock.ExpectExec(`DELETE FROM finsight\.learn_profile WHERE user_id = \$1`).
		WithArgs(7).WillReturnResult(sqlmock.NewResult(0, 1))
	if code := send(router, http.MethodDelete, "/api/learn/profile", "", uniqueTestIP(), headers).Code; code != http.StatusNoContent {
		t.Fatalf("delete profile = %d, want 204", code)
	}
}

func TestLearnProfileValuesNeverLogged(t *testing.T) {
	router := newTestRouter(t)
	mock := useMockDB(t)
	headers := signIn(t, router, mock, 7, uniqueTestIP())
	var logs bytes.Buffer
	previousWriter := log.Writer()
	log.SetOutput(&logs)
	t.Cleanup(func() { log.SetOutput(previousWriter) })

	mock.ExpectQuery(`INSERT INTO finsight\.learn_profile`).WillReturnError(sqlmockFailure{})
	recorder := send(router, http.MethodPut, "/api/learn/profile", `{"monthly_income_band":"9k_plus","has_children":true}`, uniqueTestIP(), headers)
	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("expected 500, got %d", recorder.Code)
	}
	if strings.Contains(logs.String(), "9k_plus") {
		t.Fatalf("profile value leaked into logs: %q", logs.String())
	}
}

type sqlmockFailure struct{}

func (sqlmockFailure) Error() string { return "fake database failure" }
