#!/bin/bash
# Script to deploy the application to AKS
# Usage: ./deploy.sh <image-tag> <environment>

set -e

IMAGE_TAG=${1:-latest}
ENVIRONMENT=${2:-dev}
NAMESPACE=${3:-default}
REGISTRY=${ACR_REGISTRY:-myregistry.azurecr.io}

echo "=========================================="
echo "GIS Automation UI - AKS Deployment Script"
echo "=========================================="
echo "Image Tag: $IMAGE_TAG"
echo "Environment: $ENVIRONMENT"
echo "Namespace: $NAMESPACE"
echo "Registry: $REGISTRY"
echo ""

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo "ERROR: kubectl is not installed"
    exit 1
fi

# Check cluster connectivity
echo "Checking Kubernetes cluster connectivity..."
if ! kubectl cluster-info &> /dev/null; then
    echo "ERROR: Unable to connect to Kubernetes cluster"
    exit 1
fi

# Create namespace if it doesn't exist
echo "Creating namespace if needed..."
kubectl create namespace $NAMESPACE --dry-run=client -o yaml | kubectl apply -f -

# Update ConfigMap
echo "Applying ConfigMap..."
kubectl apply -f k8s/configmap.yaml -n $NAMESPACE

# Update Deployment with image
echo "Applying Deployment..."
kubectl apply -f k8s/deployment.yaml -n $NAMESPACE

# Update image in deployment
echo "Setting image to: $REGISTRY/gis-automation-ui:$IMAGE_TAG"
kubectl set image deployment/gis-automation-ui \
  gis-automation-ui=$REGISTRY/gis-automation-ui:$IMAGE_TAG \
  -n $NAMESPACE

# Apply Service
echo "Applying Service..."
kubectl apply -f k8s/service.yaml -n $NAMESPACE

# Apply HPA for auto-scaling
echo "Applying KEDA ScaledObject..."
kubectl apply -f k8s/keda-scaler.yaml -n $NAMESPACE

# Apply Ingress
echo "Applying Ingress..."
kubectl apply -f k8s/ingress.yaml -n $NAMESPACE

# Wait for rollout
echo "Waiting for deployment to be ready..."
kubectl rollout status deployment/gis-automation-ui -n $NAMESPACE --timeout=5m

# Get deployment info
echo ""
echo "=========================================="
echo "Deployment Status"
echo "=========================================="
kubectl get deployment gis-automation-ui -n $NAMESPACE
echo ""
echo "Pods:"
kubectl get pods -l app=gis-automation-ui -n $NAMESPACE
echo ""
echo "Service:"
kubectl get service gis-automation-ui -n $NAMESPACE
echo ""
echo "Ingress:"
kubectl get ingress gis-automation-ui -n $NAMESPACE
echo ""
echo "KEDA ScaledObject:"
kubectl get scaledobject gis-automation-ui -n $NAMESPACE
echo ""
echo "=========================================="
echo "Deployment completed successfully!"
echo "=========================================="
