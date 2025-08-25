#!/bin/bash

# Telemetry Solution MCP - Local Development Setup Script
# This script sets up the complete local development environment

set -e  # Exit on any error

echo "🚀 Setting up Telemetry Solution MCP local development environment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Check if required tools are installed
echo "📋 Checking prerequisites..."

if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js 18+ and try again."
    exit 1
fi

if ! command -v npm &> /dev/null; then
    print_error "npm is not installed. Please install npm and try again."
    exit 1
fi

if ! command -v docker &> /dev/null; then
    print_error "Docker is not installed. Please install Docker and try again."
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    print_error "Docker Compose is not installed. Please install Docker Compose and try again."
    exit 1
fi

print_status "All prerequisites are installed"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    print_status "Creating .env file from template..."
    cp .env.example .env
    print_warning "Please update the .env file with your actual configuration values"
else
    print_status ".env file already exists"
fi

# Start PostgreSQL database
echo "🗄️ Starting PostgreSQL database..."
if docker compose version &> /dev/null; then
    docker compose up -d postgres
else
    docker-compose up -d postgres
fi

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
sleep 10

# Function to install dependencies with retry
install_deps() {
    local dir=$1
    local max_retries=3
    local retry=0
    
    cd $dir
    while [ $retry -lt $max_retries ]; do
        echo "📦 Installing dependencies in $dir (attempt $((retry + 1)))..."
        if npm install; then
            print_status "Dependencies installed in $dir"
            cd ..
            return 0
        else
            retry=$((retry + 1))
            if [ $retry -lt $max_retries ]; then
                print_warning "Installation failed, retrying in 5 seconds..."
                sleep 5
                npm cache clean --force
            fi
        fi
    done
    
    print_error "Failed to install dependencies in $dir after $max_retries attempts"
    cd ..
    return 1
}

# Install dependencies in each package
echo "📦 Installing npm dependencies..."

# Try to install root dependencies first
npm install || print_warning "Root dependency installation had issues, continuing..."

# Install dependencies for each component
for dir in database api web-app mcp-server; do
    if [ -d "$dir" ]; then
        install_deps $dir || {
            print_error "Critical: Failed to install dependencies in $dir"
            exit 1
        }
    fi
done

# Generate Prisma client and run migrations
echo "🏗️ Setting up database schema..."
cd database

# Generate Prisma client
echo "Generating Prisma client..."
npx prisma generate || {
    print_error "Failed to generate Prisma client"
    exit 1
}

# Run database migrations
echo "Running database migrations..."
npx prisma migrate dev --name init || {
    print_error "Failed to run database migrations"
    exit 1
}

print_status "Database schema created successfully"

cd ..

echo "🎉 Local development setup complete!"
echo ""
echo "📖 Next steps:"
echo "  1. Update .env file with your actual configuration"
echo "  2. Run 'npm run dev' to start all services"
echo "  3. Access the API at http://localhost:3001"
echo "  4. Access the web app at http://localhost:5173 (after running npm run dev)"
echo "  5. Run 'npm run db:studio' to open Prisma Studio"
echo ""
print_status "Setup completed successfully!"