package main

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"github.com/joho/godotenv"
)

type PipelineRun struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Branch    string    `json:"branch"`
	Status    string    `json:"status"`
	Duration  string    `json:"duration"`
	StartedAt time.Time `json:"startedAt"`
	CommitMsg string    `json:"commitMsg"`
	Author    string    `json:"author"`
}

type Container struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Image  string `json:"image"`
	Status string `json:"status"`
	CPU    string `json:"cpu"`
	Memory string `json:"memory"`
	Uptime string `json:"uptime"`
}

type DashboardData struct {
	Type       string        `json:"type"`
	Pipelines  []PipelineRun `json:"pipelines,omitempty"`
	Containers []Container   `json:"containers,omitempty"`
	Stats      interface{}   `json:"stats,omitempty"`
}

var (
	clients   = make(map[*websocket.Conn]bool)
	clientsMu sync.Mutex
	upgrader  = websocket.Upgrader{CheckOrigin: func(r *http.Request) bool { return true }}
)

var statuses = []string{"success", "running", "failed", "pending"}
var branches = []string{"main", "develop", "feature/auth", "fix/bug-123", "release/v2.0"}
var authors = []string{"kenza.nabaghi", "alex.schmidt", "maria.weber", "jan.mueller"}
var commits = []string{"feat: add OAuth2 support", "fix: resolve memory leak", "chore: update dependencies", "feat: improve performance", "docs: update API docs"}
var services = []string{"api-gateway", "user-service", "auth-service", "payment-service", "notification-service"}

func generatePipelines() []PipelineRun {
	pipelines := make([]PipelineRun, 8)
	for i := range pipelines {
		status := statuses[rand.Intn(len(statuses))]
		dur := fmt.Sprintf("%dm %ds", rand.Intn(10), rand.Intn(60))
		if status == "running" { dur = fmt.Sprintf("%ds", rand.Intn(120)) }
		pipelines[i] = PipelineRun{
			ID: fmt.Sprintf("run-%d", 1000+i), Name: services[rand.Intn(len(services))],
			Branch: branches[rand.Intn(len(branches))], Status: status, Duration: dur,
			StartedAt: time.Now().Add(-time.Duration(rand.Intn(120)) * time.Minute),
			CommitMsg: commits[rand.Intn(len(commits))], Author: authors[rand.Intn(len(authors))],
		}
	}
	return pipelines
}

func generateContainers() []Container {
	containers := make([]Container, 6)
	states := []string{"running", "running", "running", "running", "stopped", "restarting"}
	for i, svc := range services[:5] {
		containers[i] = Container{
			ID: fmt.Sprintf("%x", rand.Int())[:12], Name: svc,
			Image: fmt.Sprintf("kenza/%s:latest", svc), Status: states[i],
			CPU: fmt.Sprintf("%.1f%%", rand.Float64()*30),
			Memory: fmt.Sprintf("%dMiB", 50+rand.Intn(400)),
			Uptime: fmt.Sprintf("%dh %dm", rand.Intn(720), rand.Intn(60)),
		}
	}
	containers[5] = Container{ID: fmt.Sprintf("%x", rand.Int())[:12], Name: "redis-cache",
		Image: "redis:7-alpine", Status: states[5], CPU: "0.5%", Memory: "32MiB", Uptime: "0m 15s"}
	return containers
}

func broadcast(data interface{}) {
	msg, _ := json.Marshal(data)
	clientsMu.Lock()
	defer clientsMu.Unlock()
	for c := range clients {
		if err := c.WriteMessage(websocket.TextMessage, msg); err != nil {
			c.Close()
			delete(clients, c)
		}
	}
}

func startBroadcastLoop() {
	for {
		pipelines := generatePipelines()
		containers := generateContainers()
		success := 0
		for _, p := range pipelines {
			if p.Status == "success" { success++ }
		}
		broadcast(DashboardData{
			Type: "update", Pipelines: pipelines, Containers: containers,
			Stats: map[string]interface{}{
				"totalRuns": 1247, "successRate": fmt.Sprintf("%.0f%%", float64(success)/float64(len(pipelines))*100),
				"avgDuration": "4m 32s", "activeContainers": 5,
			},
		})
		time.Sleep(5 * time.Second)
	}
}

func main() {
	godotenv.Load()
	rand.Seed(time.Now().UnixNano())
	go startBroadcastLoop()

	r := gin.Default()
	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Headers", "*")
		c.Next()
	})

	r.GET("/api/health", func(c *gin.Context) { c.JSON(200, gin.H{"status": "ok", "app": "DevOps Dashboard"}) })
	r.GET("/api/pipelines", func(c *gin.Context) { c.JSON(200, generatePipelines()) })
	r.GET("/api/containers", func(c *gin.Context) { c.JSON(200, generateContainers()) })

	r.GET("/ws", func(c *gin.Context) {
		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil { return }
		clientsMu.Lock()
		clients[conn] = true
		clientsMu.Unlock()
		conn.WriteJSON(DashboardData{Type: "init", Pipelines: generatePipelines(), Containers: generateContainers()})
		for { if _, _, err := conn.ReadMessage(); err != nil { clientsMu.Lock(); delete(clients, conn); clientsMu.Unlock(); break } }
	})

	port := os.Getenv("PORT"); if port == "" { port = "8095" }
	fmt.Printf("\n🚀 DevOps Dashboard API on http://localhost:%s\n\n", port)
	log.Fatal(r.Run(":" + port))
}
