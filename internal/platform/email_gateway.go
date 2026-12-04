package platform

import (
	"context"
	"os"
	"strings"

	"github.com/moyuuuuuuuuuuu/tooldeck/internal/mailgateway"
)

func configuredMailGateway() *mailgateway.Client {
	endpoint, token := strings.TrimSpace(os.Getenv("MAIL_GATEWAY_URL")), os.Getenv("MAIL_PROJECT_TOKEN")
	if endpoint == "" && token == "" {
		return nil
	}
	return &mailgateway.Client{Endpoint: endpoint, Token: token}
}

func emailConfigured() bool {
	if gateway := configuredMailGateway(); gateway != nil {
		return gateway.Validate() == nil
	}
	return os.Getenv("TOOLDECK_SMTP_HOST") != "" && os.Getenv("TOOLDECK_SMTP_FROM") != ""
}

func sendEmailMessage(to, subject, body, key string) error {
	if gateway := configuredMailGateway(); gateway != nil {
		return gateway.Send(context.Background(), to, subject, body, key)
	}
	return sendSMTPMessage(to, subject, body)
}
