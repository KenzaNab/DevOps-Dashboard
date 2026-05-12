# DevOps Dashboard

Live CI/CD pipeline monitor and container status dashboard. Go backend + React frontend connected via WebSocket.

> Go 1.21 · Gin · WebSocket · React 18

## Features
- Real-time pipeline status (success, running, failed, pending)
- Container health monitoring (CPU, memory, uptime)
- Stats: total runs, success rate, avg duration
- Auto-reconnect WebSocket
- Updates every 5 seconds

## Quick start

```bash
# Backend (Go 1.21 required)
cd backend
go run ./cmd/server

# Frontend
cd frontend
npm install && npm start
```

Backend: http://localhost:8095 · Frontend: http://localhost:3000

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/pipelines | List pipeline runs |
| GET | /api/containers | List containers |
| GET | /ws | WebSocket stream |

## License
MIT — Kenza Nabaghi
