package sms

import (
	"context"
	"sync"
)

// SentMessage is one message captured by Fake.
type SentMessage struct {
	To   string
	Body string
}

// Fake records sends in memory for tests and local development.
type Fake struct {
	mu   sync.Mutex
	sent []SentMessage
	// Err, when set before Send, is returned instead of recording.
	Err error
}

// NewFake returns an empty Fake.
func NewFake() *Fake { return &Fake{} }

// Send records the message, or returns Err when set.
func (f *Fake) Send(_ context.Context, toE164, body string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.Err != nil {
		return f.Err
	}
	f.sent = append(f.sent, SentMessage{To: toE164, Body: body})
	return nil
}

// Sent returns a copy of all recorded messages in order.
func (f *Fake) Sent() []SentMessage {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]SentMessage(nil), f.sent...)
}

// Last returns the most recent message and whether one exists.
func (f *Fake) Last() (SentMessage, bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.sent) == 0 {
		return SentMessage{}, false
	}
	return f.sent[len(f.sent)-1], true
}

// Reset clears recorded messages.
func (f *Fake) Reset() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.sent = nil
}
