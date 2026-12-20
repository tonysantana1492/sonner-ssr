package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"
)

func main() {
	data, err := os.ReadFile("notice.json")
	if err != nil || !json.Valid(data) {
		log.Fatal("Cannot read notice.json")
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "public/index.html") })
	mux.HandleFunc("GET /web.js", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "public/web.js") })
	mux.HandleFunc("GET /notification", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(data)
	})
	mux.HandleFunc("GET /events", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-store")
		flush := http.NewResponseController(w)
		for i, percent := range []int{10, 60, 100} {
			var doc map[string]any
			if err := json.Unmarshal(data, &doc); err != nil {
				return
			}
			done := percent == 100
			state := "ready"
			if !done {
				state = "working"
				doc["type"] = "info"
				blocks := doc["content"].([]any)
				blocks[0].(map[string]any)["text"] = "Preparing report"
				blocks[2].(map[string]any)["value"] = percent
				delete(doc, "expanded")
			}
			frame, err := json.Marshal(map[string]any{"id": doc["id"], "seq": i + 1, "state": state, "notification": doc, "done": done, "sentAt": time.Now().UnixMilli()})
			if err != nil {
				return
			}
			if _, err := fmt.Fprintf(w, "data: %s\n\n", frame); err != nil || flush.Flush() != nil || done {
				return
			}
			select {
			case <-r.Context().Done():
				return
			case <-time.After(600 * time.Millisecond):
			}
		}
	})
	server := http.Server{Addr: "127.0.0.1:" + os.Args[1], Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(server.ListenAndServe())
}
