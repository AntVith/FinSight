// Package sms sends text messages through a pluggable provider.
package sms

import "context"

// SMSSender delivers a message body to an E.164 phone number.
type SMSSender interface {
	// Send delivers body to toE164. Implementations must not leak credentials or the full number in errors.
	Send(ctx context.Context, toE164, body string) error
}
