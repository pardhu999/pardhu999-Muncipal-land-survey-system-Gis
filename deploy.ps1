@echo off
REM Script to deploy the application to AKS (Windows/PowerShell version)
REM Usage: deploy.ps1 -ImageTag latest -Environment dev -Namespace default

param(
    [Parameter(Mandatory=$false)]
    [string]$ImageTag = "latest",
    
    [Parameter(Mandatory=$false)]
    [string]$Environment = "dev",
    
    [Parameter(Mandatory=$false)]
    [string]$Namespace = "default",
    
    [Parameter(Mandatory=$false)]
    [string]$Registry = $env:ACR_REGISTRY ? $env:ACR_REGISTRY : "myregistry.azurecr.io"
)

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "GIS Automation UI - AKS Deployment Script" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Image Tag: $ImageTag" -ForegroundColor Yellow
Write-Host "Environment: $Environment" -ForegroundColor Yellow
Write-Host "Namespace: $Namespace" -ForegroundColor Yellow
Write-Host "Registry: $Registry" -ForegroundColor Yellow
Write-Host ""

# Check if kubectl is installed
try {
    $null = kubectl version --client 2>$null
} catch {
    Write-Host "ERROR: kubectl is not installed" -ForegroundColor Red
    exit 1
}

# Check cluster connectivity
Write-Host "Checking Kubernetes cluster connectivity..." -ForegroundColor Cyan
try {
    $null = kubectl cluster-info 2>$null
} catch {
    Write-Host "ERROR: Unable to connect to Kubernetes cluster" -ForegroundColor Red
    exit 1
}

# Create namespace if it doesn't exist
Write-Host "Creating namespace if needed..." -ForegroundColor Cyan
kubectl create namespace $Namespace --dry-run=client -o yaml | kubectl apply -f -

# Update ConfigMap
Write-Host "Applying ConfigMap..." -ForegroundColor Cyan
kubectl apply -f k8s/configmap.yaml -n $Namespace

# Update Deployment with image
Write-Host "Applying Deployment..." -ForegroundColor Cyan
kubectl apply -f k8s/deployment.yaml -n $Namespace

# Update image in deployment
Write-Host "Setting image to: $Registry/gis-automation-ui:$ImageTag" -ForegroundColor Cyan
kubectl set image deployment/gis-automation-ui `
  gis-automation-ui="$Registry/gis-automation-ui:$ImageTag" `
  -n $Namespace

# Apply Service
Write-Host "Applying Service..." -ForegroundColor Cyan
kubectl apply -f k8s/service.yaml -n $Namespace

# Apply KEDA ScaledObject
Write-Host "Applying KEDA ScaledObject..." -ForegroundColor Cyan
kubectl apply -f k8s/keda-scaler.yaml -n $Namespace

# Apply Ingress
Write-Host "Applying Ingress..." -ForegroundColor Cyan
kubectl apply -f k8s/ingress.yaml -n $Namespace

# Wait for rollout
Write-Host "Waiting for deployment to be ready..." -ForegroundColor Cyan
kubectl rollout status deployment/gis-automation-ui -n $Namespace --timeout=5m

# Get deployment info
Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Deployment Status" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
kubectl get deployment gis-automation-ui -n $Namespace
Write-Host ""
Write-Host "Pods:" -ForegroundColor Green
kubectl get pods -l app=gis-automation-ui -n $Namespace
Write-Host ""
Write-Host "Service:" -ForegroundColor Green
kubectl get service gis-automation-ui -n $Namespace
Write-Host ""
Write-Host "Ingress:" -ForegroundColor Green
kubectl get ingress gis-automation-ui -n $Namespace
Write-Host ""
Write-Host "KEDA ScaledObject:" -ForegroundColor Green
kubectl get scaledobject gis-automation-ui -n $Namespace
Write-Host ""
Write-Host "==========================================" -ForegroundColor Green
Write-Host "Deployment completed successfully!" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
