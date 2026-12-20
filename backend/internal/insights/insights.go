package insights

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"sort"
	"strings"
	"time"

	"github.com/AntVith/FinSight/backend/db/repository"
)

// maxTokens leaves room for the full JSON object; 1000 truncated long answers.
const maxTokens = 2000

// maxAttempts is the first Claude call plus one retry on an unparseable answer.
const maxAttempts = 2

// topCategoryLimit caps the server-computed top_categories list.
const topCategoryLimit = 5

// ErrRunFailed means the insight run produced no stored insight. The error text
// never carries prompt or model content.
var ErrRunFailed = errors.New("insights: run failed")

type claudeRequest struct {
	Model     string          `json:"model"`
	MaxTokens int             `json:"max_tokens"`
	System    string          `json:"system"`
	Messages  []claudeMessage `json:"messages"`
}

type claudeMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type claudeResponse struct {
	Content []struct {
		Text string `json:"text"`
	} `json:"content"`
}

type insightOutput struct {
	Summary         string                       `json:"summary"`
	TopCategories   []repository.CategorySummary `json:"top_categories"`
	Anomalies       []repository.Anomaly         `json:"anomalies"`
	Recommendations *[]string                    `json:"recommendations"`
}

// runDeps are the side effects of one run, swappable in tests.
type runDeps struct {
	complete  func(ctx context.Context, prompt string) (string, error)
	loadSpend func(ctx context.Context, userID int, month time.Time) ([]repository.CategorySpend, error)
	save      func(ctx context.Context, insight repository.Insight) error
	now       func() time.Time
}

func defaultDeps() runDeps {
	return runDeps{
		complete: callClaude,
		loadSpend: func(ctx context.Context, userID int, month time.Time) ([]repository.CategorySpend, error) {
			return repository.MonthlyCategorySpend(ctx, userID, month, false)
		},
		save: repository.InsertInsight,
		now:  time.Now,
	}
}

// GenerateInsight runs one insight generation for the user and appends the
// result to their history. Category totals come from SQL, not from the model.
func GenerateInsight(ctx context.Context, userID int, transactions []repository.Transaction) error {
	return generate(ctx, defaultDeps(), userID, transactions)
}

func generate(ctx context.Context, deps runDeps, userID int, transactions []repository.Transaction) error {
	if len(transactions) == 0 {
		log.Printf("insight run: user=%d outcome=skipped reason=no transactions", userID)
		return nil
	}

	startedAt := time.Now()
	runID := newRunID()
	attempts := 0
	logOutcome := func(outcome string) {
		log.Printf("insight run: user=%d run=%s outcome=%s attempts=%d duration=%s",
			userID, runID, outcome, attempts, time.Since(startedAt).Round(time.Millisecond))
	}

	now := deps.now().UTC()
	currentMonth := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	priorMonth := currentMonth.AddDate(0, -1, 0)

	currentSpend, err := deps.loadSpend(ctx, userID, currentMonth)
	if err != nil {
		logOutcome("failed")
		return fmt.Errorf("insights: load current month spend: %w", err)
	}
	priorSpend, err := deps.loadSpend(ctx, userID, priorMonth)
	if err != nil {
		logOutcome("failed")
		return fmt.Errorf("insights: load prior month spend: %w", err)
	}

	prompt := buildPrompt(transactions, currentMonth, currentSpend, priorMonth, priorSpend)

	var output *insightOutput
	for attempts < maxAttempts && output == nil {
		attempts++
		text, callErr := deps.complete(ctx, prompt)
		if callErr != nil {
			logOutcome("failed")
			return fmt.Errorf("%w: model call: %v", ErrRunFailed, callErr)
		}
		parsed, parseErr := parseInsightOutput(text)
		if parseErr != nil {
			continue
		}
		output = parsed
	}
	if output == nil {
		logOutcome("failed")
		return fmt.Errorf("%w: model output not parseable after %d attempts", ErrRunFailed, attempts)
	}

	insight := repository.Insight{
		UserID:          userID,
		Summary:         output.Summary,
		TopCategories:   topCategoriesFromSpend(currentSpend),
		Anomalies:       output.Anomalies,
		Recommendations: *output.Recommendations,
		PeriodStart:     currentMonth,
		PeriodEnd:       currentMonth.AddDate(0, 1, -1),
	}
	if err := deps.save(ctx, insight); err != nil {
		logOutcome("failed")
		return fmt.Errorf("insights: save insight: %w", err)
	}
	logOutcome("succeeded")
	return nil
}

func newRunID() string {
	raw := make([]byte, 4)
	if _, err := rand.Read(raw); err != nil {
		return "unknown"
	}
	return hex.EncodeToString(raw)
}

// topCategoriesFromSpend turns SQL totals into the stored top_categories,
// largest first. The model's own numbers are never used.
func topCategoriesFromSpend(spend []repository.CategorySpend) []repository.CategorySummary {
	ranked := append([]repository.CategorySpend(nil), spend...)
	sort.SliceStable(ranked, func(i, j int) bool { return ranked[i].Total > ranked[j].Total })
	if len(ranked) > topCategoryLimit {
		ranked = ranked[:topCategoryLimit]
	}
	categories := make([]repository.CategorySummary, 0, len(ranked))
	for _, entry := range ranked {
		categories = append(categories, repository.CategorySummary{
			Category:    entry.CategoryPrimary,
			TotalAmount: entry.Total,
			Count:       entry.Count,
		})
	}
	return categories
}

// parseInsightOutput extracts the first JSON object from model text, tolerating
// code fences and surrounding prose, and checks the required fields. Errors
// never include the text.
func parseInsightOutput(text string) (*insightOutput, error) {
	start := strings.Index(text, "{")
	if start < 0 {
		return nil, errors.New("insights: no JSON object in model output")
	}
	var output insightOutput
	if err := json.NewDecoder(strings.NewReader(text[start:])).Decode(&output); err != nil {
		return nil, errors.New("insights: model output is not valid JSON")
	}
	if strings.TrimSpace(output.Summary) == "" {
		return nil, errors.New("insights: model output is missing summary")
	}
	if output.Recommendations == nil {
		return nil, errors.New("insights: model output is missing recommendations")
	}
	if output.Anomalies == nil {
		output.Anomalies = []repository.Anomaly{}
	}
	return &output, nil
}

func formatSpendLines(spend []repository.CategorySpend) string {
	if len(spend) == 0 {
		return "- no spending recorded\n"
	}
	var sb strings.Builder
	for _, entry := range spend {
		sb.WriteString(fmt.Sprintf("- %s: $%.2f\n", entry.CategoryPrimary, entry.Total))
	}
	return sb.String()
}

func buildPrompt(
	transactions []repository.Transaction,
	currentMonth time.Time,
	currentSpend []repository.CategorySpend,
	priorMonth time.Time,
	priorSpend []repository.CategorySpend,
) string {
	var sb strings.Builder

	sb.WriteString("You are a personal finance advisor. Analyze the following transactions and return a JSON object with exactly this structure:\n\n")
	sb.WriteString(`{
		"summary": "2-3 sentence plain English overview of the user's financial health, comparing this month to last month",
		"anomalies": [
			{"transaction_id": "id", "name": "merchant", "amount": 0.00, "reason": "why this is unusual"}
		],
		"recommendations": [
			"recommendation 1",
			"recommendation 2",
			"recommendation 3"
		]
	}`)
	sb.WriteString("\n\nYou must respond with ONLY the JSON object above. No introduction, no explanation, no markdown, no backticks. Start your response with { and end with }.\n\n")
	sb.WriteString("Category totals below were computed by the database and are authoritative. Explain them; do not recompute or restate different numbers. The current month is partial (month to date).\n\n")
	sb.WriteString(fmt.Sprintf("Spending by category, %s (month to date):\n", currentMonth.Format("2006-01")))
	sb.WriteString(formatSpendLines(currentSpend))
	sb.WriteString(fmt.Sprintf("\nSpending by category, %s (full month):\n", priorMonth.Format("2006-01")))
	sb.WriteString(formatSpendLines(priorSpend))
	sb.WriteString("\nTransactions:\n")

	for _, t := range transactions {
		sb.WriteString(fmt.Sprintf("- %s | %s | $%.2f | %s | pending: %v\n",
			t.Date.Format("2006-01-02"),
			t.Name,
			t.Amount,
			t.CategoryPrimary,
			t.Pending,
		))
	}

	return sb.String()
}

// callClaude sends one prompt and returns the raw model text. Errors never
// embed the prompt or the response body.
func callClaude(ctx context.Context, prompt string) (string, error) {
	apiKey := os.Getenv("CLAUDE_API_KEY")
	if apiKey == "" {
		return "", fmt.Errorf("CLAUDE_API_KEY is not set")
	}

	model := os.Getenv("CLAUDE_MODEL")
	if model == "" {
		model = "claude-sonnet-4-20250514"
	}

	reqBody := claudeRequest{
		Model:     model,
		MaxTokens: maxTokens,
		System:    "You are a JSON API. You must respond with only valid JSON. Never include explanatory text, markdown, or code blocks. Your entire response must be parseable by JSON.parse().",
		Messages: []claudeMessage{
			{Role: "user", Content: prompt},
		},
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("insights: marshaling request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, "POST", "https://api.anthropic.com/v1/messages", bytes.NewReader(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("insights: creating request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", apiKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("insights: calling Claude API: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("insights: Claude API returned status %d", resp.StatusCode)
	}

	var claudeResp claudeResponse
	if err := json.NewDecoder(resp.Body).Decode(&claudeResp); err != nil {
		return "", fmt.Errorf("insights: decoding Claude response: %w", err)
	}

	if len(claudeResp.Content) == 0 {
		return "", fmt.Errorf("empty response from Claude")
	}

	return claudeResp.Content[0].Text, nil
}
