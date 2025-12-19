# Docker Build Guide

## Quick Start

### 1. Build the Docker Image

```bash
docker build -t gis-automation-ui:latest .
```

### 2. Build for Specific Platform (for Apple Silicon/M1)

```bash
docker build --platform linux/amd64 -t gis-automation-ui:latest .
```

### 3. Build with BuildKit for Better Caching

```bash
DOCKER_BUILDKIT=1 docker build -t gis-automation-ui:latest .
```

## Push to Container Registry

### Azure Container Registry (ACR)

```bash
# Login to ACR
az acr login --name <registry-name>

# Tag image
docker tag gis-automation-ui:latest <registry-name>.azurecr.io/gis-automation-ui:latest

# Push to ACR
docker push <registry-name>.azurecr.io/gis-automation-ui:latest
```

### Docker Hub

```bash
# Login to Docker Hub
docker login

# Tag image
docker tag gis-automation-ui:latest <your-username>/gis-automation-ui:latest

# Push to Docker Hub
docker push <your-username>/gis-automation-ui:latest
```

## Local Testing

### Run Container Locally

```bash
docker run -p 3000:3000 gis-automation-ui:latest
```

Access at: `http://localhost:3000`

### Run with Environment Variables

```bash
docker run -p 3000:3000 \
  -e VITE_API_BASE_URL=http://localhost:8080 \
  gis-automation-ui:latest
```

### Interactive Shell

```bash
docker run -it -p 3000:3000 gis-automation-ui:latest /bin/sh
```

## Docker Compose (Optional)

Create a `docker-compose.yml` file for local development:

```yaml
version: '3.8'

services:
  gis-ui:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - VITE_API_BASE_URL=http://localhost:8080
    volumes:
      - ./dist:/app/dist:ro
```

Run with Docker Compose:
```bash
docker-compose up
```

## Image Optimization

### View Image Layers
```bash
docker history gis-automation-ui:latest
```

### Scan for Vulnerabilities
```bash
# Using Docker Scout (built into Docker)
docker scout cves gis-automation-ui:latest

# Or using Trivy
trivy image gis-automation-ui:latest
```

### Reduce Image Size
The multi-stage build already optimizes for size:
- Build stage: Uses full Node.js with dependencies
- Runtime stage: Only includes production artifacts
- Result: Smaller final image (~150-200MB)

## Versioning Strategy

```bash
# Development version
docker build -t gis-automation-ui:dev .

# Release version
docker build -t gis-automation-ui:v1.0.0 .

# Latest tag
docker build -t gis-automation-ui:latest .

# All at once
docker build \
  -t gis-automation-ui:latest \
  -t gis-automation-ui:v1.0.0 \
  .
```

## Clean Up

```bash
# Remove stopped containers
docker container prune

# Remove unused images
docker image prune

# Remove all unused images
docker image prune -a

# Remove unused volumes
docker volume prune

# Clean up everything
docker system prune -a
```

## Troubleshooting

### Build Fails with "Cannot find module"
- Clear node_modules and package-lock.json
- Rebuild: `docker build --no-cache -t gis-automation-ui:latest .`

### Port Already in Use
```bash
# Use different port
docker run -p 8080:3000 gis-automation-ui:latest
```

### View Build Logs
```bash
docker build --progress=plain -t gis-automation-ui:latest .
```

### Check Container Logs
```bash
docker logs <container-id>
docker logs -f <container-id>  # Follow logs
```

## Notes

- The image uses Node.js 20 Alpine (lightweight Linux distribution)
- Multi-stage build reduces final image size significantly
- Health check is included and will run every 30 seconds
- The application runs with `serve` to serve the built React application
