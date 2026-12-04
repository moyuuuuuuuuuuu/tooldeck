package platform

import (
	"strings"
	"testing"
)

func TestMailGatewayConfigurationDoesNotRequireSMTP(t *testing.T) {
	t.Setenv("TOOLDECK_SMTP_HOST", "")
	t.Setenv("TOOLDECK_SMTP_FROM", "")
	t.Setenv("MAIL_GATEWAY_URL", "https://mail.example.test/v1/send")
	t.Setenv("MAIL_PROJECT_TOKEN", strings.Repeat("a", 43))
	if !emailConfigured() {
		t.Fatal("gateway configuration incorrectly requires SMTP")
	}
	t.Setenv("MAIL_PROJECT_TOKEN", "")
	if emailConfigured() {
		t.Fatal("incomplete gateway configuration was accepted")
	}
}
