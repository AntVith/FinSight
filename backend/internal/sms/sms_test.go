package sms

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

const (
	testSID   = "ACfake000000000000000000000000000"
	testToken = "fake-auth-token-value"
	testMsgSv = "MGfake00000000000000000000000000"
	testTo    = "+12125550100"
)

func TestFakeRecordsConcurrently(t *testing.T) {
	f := NewFake()
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_ = f.Send(context.Background(), testTo, "code")
		}()
	}
	wg.Wait()
	if got := len(f.Sent()); got != 20 {
		t.Fatalf("sent = %d, want 20", got)
	}
	last, ok := f.Last()
	if !ok || last.To != testTo || last.Body != "code" {
		t.Fatalf("last = %+v, %v", last, ok)
	}
	f.Reset()
	if _, ok := f.Last(); ok || len(f.Sent()) != 0 {
		t.Fatal("expected empty after reset")
	}
}

func TestFakeErr(t *testing.T) {
	f := NewFake()
	f.Err = errors.New("boom")
	if err := f.Send(context.Background(), testTo, "x"); err == nil {
		t.Fatal("expected error")
	}
	if len(f.Sent()) != 0 {
		t.Fatal("failed send must not record")
	}
}

func TestNewTwilioValidates(t *testing.T) {
	cases := []TwilioConfig{
		{},
		{AccountSID: testSID, AuthToken: testToken},
		{AccountSID: testSID, MessagingServiceSID: testMsgSv},
		{AuthToken: testToken, MessagingServiceSID: testMsgSv},
	}
	for _, cfg := range cases {
		if _, err := NewTwilio(cfg); err == nil {
			t.Errorf("expected error for %+v", cfg)
		}
	}
}

func newTestTwilio(t *testing.T, srv *httptest.Server) *Twilio {
	t.Helper()
	tw, err := NewTwilio(TwilioConfig{AccountSID: testSID, AuthToken: testToken, MessagingServiceSID: testMsgSv, BaseURL: srv.URL})
	if err != nil {
		t.Fatal(err)
	}
	return tw
}

func TestTwilioSendSuccess(t *testing.T) {
	var gotPath, gotUser, gotPass, gotCT string
	var gotForm map[string]string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotPath = r.URL.Path
		gotUser, gotPass, _ = r.BasicAuth()
		gotCT = r.Header.Get("Content-Type")
		_ = r.ParseForm()
		gotForm = map[string]string{"To": r.PostForm.Get("To"), "Body": r.PostForm.Get("Body"), "Svc": r.PostForm.Get("MessagingServiceSid")}
		w.WriteHeader(http.StatusCreated)
	}))
	defer srv.Close()

	if err := newTestTwilio(t, srv).Send(context.Background(), testTo, "Your code is 123456"); err != nil {
		t.Fatal(err)
	}
	if gotPath != "/2010-04-01/Accounts/"+testSID+"/Messages.json" {
		t.Errorf("path = %q", gotPath)
	}
	if gotUser != testSID || gotPass != testToken {
		t.Error("basic auth not set")
	}
	if gotCT != "application/x-www-form-urlencoded" {
		t.Errorf("content type = %q", gotCT)
	}
	if gotForm["To"] != testTo || gotForm["Body"] != "Your code is 123456" || gotForm["Svc"] != testMsgSv {
		t.Errorf("form = %+v", gotForm)
	}
}

func TestTwilioErrorsLeakNothing(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = io.WriteString(w, `{"message":"bad creds `+testToken+` for `+testTo+`"}`)
	}))
	tw := newTestTwilio(t, srv)
	err := tw.Send(context.Background(), testTo, "code 123456")
	srv.Close()
	if err == nil {
		t.Fatal("expected error on 401")
	}
	assertClean(t, err)
	if !strings.Contains(err.Error(), "401") || !strings.Contains(err.Error(), "***0100") {
		t.Errorf("error should carry status and masked number: %v", err)
	}

	// Transport failure after the server is closed.
	err = tw.Send(context.Background(), testTo, "code")
	if err == nil {
		t.Fatal("expected transport error")
	}
	assertClean(t, err)
}

func assertClean(t *testing.T, err error) {
	t.Helper()
	msg := err.Error()
	for _, secret := range []string{testToken, testTo, testSID, "123456"} {
		if strings.Contains(msg, secret) {
			t.Errorf("error leaks %q: %s", secret, msg)
		}
	}
}

func TestTwilioTimeoutAndCancel(t *testing.T) {
	release := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-release:
		case <-r.Context().Done():
		}
	}))
	defer srv.Close()
	defer close(release)

	tw, err := NewTwilio(TwilioConfig{AccountSID: testSID, AuthToken: testToken, MessagingServiceSID: testMsgSv, BaseURL: srv.URL, HTTPClient: &http.Client{Timeout: 50 * time.Millisecond}})
	if err != nil {
		t.Fatal(err)
	}
	if err := tw.Send(context.Background(), testTo, "x"); err == nil {
		t.Fatal("expected timeout error")
	} else {
		assertClean(t, err)
	}

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	tw2 := newTestTwilio(t, srv)
	if err := tw2.Send(ctx, testTo, "x"); !errors.Is(err, context.Canceled) {
		t.Fatalf("err = %v, want context.Canceled", err)
	}
}

func TestTwilioDefaultClientHasTimeout(t *testing.T) {
	tw, err := NewTwilio(TwilioConfig{AccountSID: testSID, AuthToken: testToken, MessagingServiceSID: testMsgSv})
	if err != nil {
		t.Fatal(err)
	}
	if tw.client.Timeout <= 0 || tw.cfg.BaseURL != twilioBaseURL {
		t.Fatalf("defaults not applied: %v %q", tw.client.Timeout, tw.cfg.BaseURL)
	}
}

func TestMaskTo(t *testing.T) {
	if maskTo("+12125550100") != "***0100" || maskTo("1") != "***" {
		t.Fatal("maskTo wrong")
	}
}
