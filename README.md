# Chitthi
Somethings are easier to write than say

# Chitthi – Personal Letter Writing App

Chitthi is a web-based personal letter-writing application that allows users to register, log in, write letters, and manage their saved letters.

The application is built with a modern web stack and containerized using Podman Compose.

## 1. Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js, Node.js 22 |
| Backend | Python 3.12, FastAPI |
| Database | SQLite |
| Reverse Proxy | Caddy |
| Containerization | Podman |
| Orchestration | Podman Compose |

## 2. Application Architecture

The application consists of three services:

- **Frontend:** Provides the user interface and communicates with the backend through the `/api` endpoint.
- **Backend:** Provides REST API endpoints, handles authentication and letter management, and interacts with SQLite.
- **Caddy:** Acts as a reverse proxy, routing frontend and API requests.

### Architecture

```text
                 User Browser
                      |
                      |
               localhost:8080
                      |
                   Caddy
                      |
             -----------------
             |               |
          Frontend         Backend
          Next.js          FastAPI
          Port 3000        Port 8000
                              |
                              |
                          SQLite DB
                       /data/chitthi.db
```

## 3. Project Structure

```text
chitthi/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── data/
│       └── chitthi.db
│
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   └── ...
│
├── Caddyfile
├── compose.yaml
├── backups/
└── README.md
```

## 4. Running the Application

### Prerequisites

- macOS or Linux
- Podman
- Podman Desktop (optional)
- Podman Compose

### Start Podman

On macOS:

```bash
podman machine start
```

### Start the application

Clone the repository and navigate to the project directory:

```bash
git clone <repository-url>
cd chitthi
```

Build and start the services:

```bash
podman compose up -d --build
```

Check running containers:

```bash
podman ps
```

Open the application:

http://localhost:8080

### Stop the application

```bash
podman compose down
```

This stops and removes the application containers but preserves the database and named volumes.

## 5. Backend API Endpoints

The current backend provides the following REST API endpoints:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Root endpoint |
| GET | `/health` | Backend health check |
| POST | `/register` | Register a user |
| POST | `/login` | Authenticate a user |
| GET | `/me` | Retrieve current user |
| POST | `/logout` | Log out |
| POST | `/letters` | Create a letter |
| GET | `/letters` | Retrieve letters |
| DELETE | `/letters/{letter_id}` | Delete a letter |

## 6. Persistent Database Storage

Chitthi uses SQLite for data storage.

The database path inside the backend container is:

```text
/data/chitthi.db
```

The database is persisted on the host through a bind mount:

```yaml
volumes:
  - ./backend/data:/data
```

This ensures that database records survive container recreation and image rebuilds.

### Database Backup

Create a backup using:

```bash
mkdir -p backups
cp backend/data/chitthi.db backups/chitthi-backup.db
```

## 7. Health Checks and Container Management

The backend exposes a health endpoint:

```text
GET /health
```

Expected response:

```json
{
  "status": "healthy"
}
```

Test the endpoint from inside the backend container:

```bash
podman exec chitthi-backend python -c \
"import urllib.request; print(urllib.request.urlopen('http://localhost:8000/health').read().decode())"
```

Inspect container logs:

```bash
podman logs chitthi-backend
podman logs chitthi-frontend
podman logs chitthi-caddy
```

Inspect container status:

```bash
podman ps
```

## 8. Rebuilding Services

After modifying backend code:

```bash
podman compose build backend
podman compose up -d backend
```

After modifying frontend code:

```bash
podman compose build frontend
podman compose up -d frontend
```

Rebuild all services:

```bash
podman compose up -d --build
```

## 9. DevOps Learning Objectives

This project provides hands-on experience with:

- Containerizing a full-stack web application.
- Building optimized multi-stage Docker images.
- Managing multiple services using Podman Compose.
- Configuring reverse proxy routing with Caddy.
- Implementing persistent database storage.
- Managing container health checks and logs.
- Automating application builds and deployments.

## 10. Future Improvements

Planned improvements include:

- Automated CI/CD using GitHub Actions.
- Production environment configuration and secrets management.
- Frontend and backend health checks.
- Database backup automation.
- Centralized logging and monitoring.
- HTTPS configuration and production deployment.

---

**Project:** Chitthi  
**Purpose:** Full-stack application and DevOps portfolio project  
**Container Runtime:** Podman
