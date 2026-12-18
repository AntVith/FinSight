package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/joho/godotenv"

	"github.com/AntVith/FinSight/backend/api"
	"github.com/AntVith/FinSight/backend/db"
	finsightAuth "github.com/AntVith/FinSight/backend/internal/auth"
	"github.com/AntVith/FinSight/backend/internal/plaid"
)

// purgeUnverifiedSignups frees emails held by signups that never verified their phone.
func purgeUnverifiedSignups(authService *finsightAuth.Service) {
	ticker := time.NewTicker(time.Hour)
	defer ticker.Stop()
	for {
		purgeContext, cancel := context.WithTimeout(context.Background(), time.Minute)
		if removed, err := authService.PurgeUnverifiedSignups(purgeContext); err != nil {
			log.Printf("purge unverified signups: %v", err)
		} else if removed > 0 {
			log.Printf("purged %d unverified signups", removed)
		}
		cancel()
		<-ticker.C
	}
}

func main() {
	// godotenv.Load is best-effort: production hosts inject env vars directly,
	// so a missing .env file is fine and we keep booting.
	_ = godotenv.Load()

	db.Connect()

	if err := db.RunMigrations(context.Background()); err != nil {
		log.Fatalf("error running database migrations: %v", err)
	}

	plaid.Init()

	authService, err := finsightAuth.NewFromEnv()
	if err != nil {
		log.Fatalf("error initializing auth service: %v", err)
	}

	smsSender, smsProviderName, err := newSMSSenderFromEnv(os.Getenv)
	if err != nil {
		log.Fatalf("error initializing sms sender: %v", err)
	}
	authService.SetSMSSender(smsSender)
	log.Printf("sms provider: %s", smsProviderName)

	go purgeUnverifiedSignups(authService)

	router := api.NewRouter(authService)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	fmt.Printf("server starting on port %s\n", port)
	if err := http.ListenAndServe(":"+port, router); err != nil {
		log.Fatalf("error starting server: %v", err)
	}
}
