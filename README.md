# FormFlow

FormFlow is a simple form-builder and lead-capture application. It has a modern web interface, an Express API, and a PostgreSQL database.

## What is included

- **Frontend:** A responsive HTML and Tailwind CSS interface with Alpine.js
- **Backend:** A Node.js and Express API
- **Database:** PostgreSQL
- **Local deployment:** Docker Compose
- **Automatic deployment:** GitHub Actions
- **Rollback:** A manual GitHub Actions workflow

## Project structure

```text
formflow-saas/
├── frontend/                 # Website and nginx configuration
├── backend/                  # Express API
├── .github/workflows/        # Deployment and rollback workflows
├── docker-compose.yml        # Runs frontend, backend, and database
├── .env.example              # Example environment settings
└── README.md
```

## Requirements

Install these tools before starting:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Git
- A Docker Hub account for building and publishing images

Docker Desktop must be running when you use the Docker commands below.

## Local setup

### 1. Open the project

Open the `formflow-saas` folder in VS Code, then open a terminal in that folder.

### 2. Create your local settings file

Copy the example settings:

```powershell
Copy-Item .env.example .env
```

Open `.env`:

```powershell
notepad .env
```

Replace the example values with your own:

```env
DOCKERHUB_USERNAME=your-dockerhub-username
IMAGE_TAG=dev
POSTGRES_DB=formflow
POSTGRES_USER=formflow
POSTGRES_PASSWORD=choose-a-password
```

The `IMAGE_TAG` is a label for your local Docker images. `dev` is suitable for local testing.

> `.env` contains local settings and a database password. It is ignored by Git and should not be committed.

### 3. Build the frontend and backend images

Run each command separately:

```powershell
docker build -t your-dockerhub-username/formflow-frontend:dev .\frontend
docker build -t your-dockerhub-username/formflow-backend:dev .\backend
```

Replace `your-dockerhub-username` with the username in your `.env` file.

### 4. Start the application

```powershell
docker compose up -d
```

Open `http://localhost` in your browser.

### 5. Useful commands

View logs:

```powershell
docker compose logs -f
```

Stop the application:

```powershell
docker compose down
```

Stop the application and remove its database volume:

```powershell
docker compose down -v
```

The database volume stores submitted form entries. Use `down -v` only when you want to delete those entries.

## Application URLs

When the application is running locally:

- Website: `http://localhost`
- API health check: `http://localhost/api/health`
- API version: `http://localhost/api/version`
- Submissions API: `http://localhost/api/submissions`

## GitHub Actions deployment

The `.github/workflows/deploy.yml` workflow runs when changes are pushed to `main`.

It:

1. Builds the frontend and backend images.
2. Tags both images with the first seven characters of the commit SHA.
3. Pushes the images to Docker Hub.
4. Copies `docker-compose.yml` to `/opt/formflow` on the Linux VM.
5. Updates `IMAGE_TAG` in the VM's `.env` file.
6. Starts the updated application with Docker Compose.

### Required GitHub secrets

Add these secrets in **GitHub repository settings → Secrets and variables → Actions**:

| Secret | Purpose |
| --- | --- |
| `DOCKERHUB_USERNAME` | Your Docker Hub username |
| `DOCKERHUB_TOKEN` | A Docker Hub access token |
| `VM_HOST` | The VM's IP address or hostname |
| `VM_USER` | The Linux username used for SSH |
| `VM_SSH_KEY` | The private SSH key for that user |

Never add these values to the repository.

## Manual rollback

The `.github/workflows/rollback.yml` workflow can be started manually from the **Actions** tab in GitHub.

Enter the seven-character commit SHA tag you want to restore. The workflow updates `IMAGE_TAG`, pulls that image tag, restarts the application, and prints the running container images.

## Development notes

- The frontend sends submissions to `/api/submissions`.
- The backend creates the submissions table automatically when it starts.
- The frontend nginx configuration sends `/api/*` requests to the backend container.
- The database data is stored in the named Docker volume `postgres_data`.
- The backend and database schema should be changed only when a feature specifically requires it.
