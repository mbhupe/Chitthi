# Chitthi – Personal Letter Writing App

*Some things are easier to write than say.*

Chitthi is a full-stack web application for writing, saving, and managing personal letters. Users can register, log in, create letters, and manage their saved correspondence through a clean web interface. Look into https://github.com/mbhupe/Ansible-Chitthi-Deployment for Ansible deployment.

The project combines modern web development with practical DevOps engineering, including containerization, automated testing, and continuous integration and delivery.

## 1. Features

- User registration and authentication.
- Secure login and logout.
- Create and manage personal letters.
- View saved letters.
- Delete existing letters.
- Responsive Next.js frontend.
- REST API powered by FastAPI.
- Persistent SQLite database.
- Reverse proxy routing with Caddy.
- Containerized frontend and backend services.
- Automated testing and Docker image publishing through GitHub Actions.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Runtime | Node.js 22 |
| Backend | Python 3.12, FastAPI |
| Database | SQLite |
| Reverse Proxy | Caddy |
| Container Runtime | Podman |
| Container Orchestration | Podman Compose |
| Frontend Testing | Vitest, React Testing Library |
| Backend Testing | Pytest |
| CI/CD | GitHub Actions |
| Container Registry | GitHub Container Registry (GHCR) |

## 3. Application Architecture

Chitthi consists of three primary services.

- **Frontend:** Next.js application providing the user interface.
- **Backend:** FastAPI REST API handling authentication, letter management, and database operations.
- **Caddy:** Reverse proxy routing incoming requests to the appropriate service.

### Architecture Diagram

```text
                 User Browser
                      |
                      |
                 HTTP / HTTPS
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

## 4. Project Structure

```text
chitthi/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── data/
│
├── frontend/
│   ├── app/
│   ├── Dockerfile
│   ├── package.json
│   └── ...
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── Caddyfile
├── compose.yaml
├── backups/
└── README.md
```

## 5. Running Locally

### Prerequisites

- macOS or Linux
- Podman
- Podman Compose

### Start Podman

On macOS:

```bash
podman machine start
```

### Clone the repository

```bash
git clone https://github.com/mbhupe/Chitthi.git
cd Chitthi
```

### Build and start the application

```bash
podman compose up -d --build
```

Check running containers:

```bash
podman ps
```

Open the application:

```text
http://localhost:8080
```

### Stop the application

```bash
podman compose down
```

This stops and removes the application containers while preserving persistent database storage.

## 6. Backend API Endpoints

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

## 7. Database Persistence and Backup

Chitthi uses SQLite for persistent data storage.

Database location inside the backend container:

```text
/data/chitthi.db
```

The database is persisted through a host bind mount:

```yaml
volumes:
  - ./backend/data:/data
```

### Create a database backup

```bash
mkdir -p backups

cp backend/data/chitthi.db \
   backups/chitthi-backup.db
```

For production use, a SQLite-aware backup procedure is preferable to a plain file copy when the database may be actively written.

## 8. Testing and Continuous Integration

GitHub Actions automatically executes the CI pipeline when code is pushed or a pull request is opened.

### CI Pipeline

```text
              Git Push / Pull Request
                        |
                 GitHub Actions
                        |
              ---------------------
              |                   |
         Backend Tests       Frontend Tests
            Pytest          Vitest + RTL
              |                   |
              |              ESLint
              |                   |
              |              Next.js Build
              |                   |
              ---------------------
                        |
                 All Tests Pass?
                        |
                       Yes
                        |
                Main Branch Push?
                        |
                       Yes
                        |
                 Docker Image Build
                        |
              ---------------------
              |                   |
         Frontend Image      Backend Image
              |                   |
              ---------------------
                        |
                       GHCR
```

### Backend testing

```bash
cd backend
python -m pytest -v
```

### Frontend testing

```bash
cd frontend
npm ci
npm test
npm run lint
npm run build
```

The publishing job runs only on successful test and build jobs and pushes from the `main` branch.

## 9. Containerization and Image Publishing

Both frontend and backend services have independent Dockerfiles.

The frontend uses a multi-stage production build to reduce the final image size and run the Next.js application in production mode.

GitHub Actions builds and publishes both images to GitHub Container Registry.

### Published container images

**Frontend**

```bash
ghcr.io/mbhupe/chitthi-frontend:latest
```

**Backend**

```bash
ghcr.io/mbhupe/chitthi-backend:latest
```

Each image is also tagged with its corresponding Git commit SHA to support version-specific deployments.

### Pull images manually

```bash
podman pull ghcr.io/mbhupe/chitthi-frontend:latest

podman pull ghcr.io/mbhupe/chitthi-backend:latest
```

For private packages, authenticate first:

```bash
podman login ghcr.io
```

## 10. Container Management

Inspect running containers:

```bash
podman ps
```

Inspect logs:

```bash
podman logs chitthi-backend
podman logs chitthi-frontend
podman logs chitthi-caddy
```

Check backend health:

```bash
podman exec chitthi-backend python -c \
"import urllib.request; print(urllib.request.urlopen('http://localhost:8000/health').read().decode())"
```

Expected response:

```json
{
  "status": "healthy"
}
```

## 11. DevOps Engineering Objectives

This project demonstrates practical experience with:

- Full-stack application development.
- REST API design and implementation.
- Multi-stage container image builds.
- Container orchestration using Podman Compose.
- Reverse proxy configuration using Caddy.
- Persistent database storage.
- Automated backend and frontend testing.
- CI/CD pipeline implementation using GitHub Actions.
- Automated container image publishing.
- Versioned container images using Git commit SHA tags.
- Linux server administration and deployment preparation.

## 12. Future Improvements

Planned enhancements:

- Automated deployment to an Ubuntu server.
- Production HTTPS configuration with Caddy.
- Automated container updates using Podman Compose.
- Database backup automation.
- Centralized logging and monitoring.
- Production secrets management.
- Deployment health checks and rollback strategy.

---

**Project:** Chitthi  
**Category:** Full-Stack Development / DevOps  
**Container Runtime:** Podman  
**CI/CD:** GitHub Actions  
**Container Registry:** GitHub Container Registry  
**Repository:** https://github.com/mbhupe/Chitthi
