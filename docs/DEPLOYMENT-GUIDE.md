# Deployment Guide

**© 2025 ItsAThneed. All Rights Reserved.**

*This document is part of the Telemetry Solution MCP system and is proprietary and confidential. Unauthorized distribution or copying is prohibited.*

---

## Overview

This guide provides comprehensive instructions for deploying the Telemetry Solution MCP to production environments. The system is designed for cloud-native deployment with support for various hosting platforms.

## Architecture Overview

### Production Deployment Stack

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Web Dashboard │    │   API Server    │    │   MCP Server    │
│ (CloudFlare     │    │ (CloudFlare     │    │ (Dedicated      │
│  Pages)         │    │  Workers)       │    │  Server/VPS)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────┐
                    │   PostgreSQL    │
                    │ (Neon/Supabase  │
                    │  /Self-hosted)  │
                    └─────────────────┘
```

### Recommended Hosting Providers

**Web Dashboard**: CloudFlare Pages, Vercel, Netlify
**API Server**: CloudFlare Workers, Railway, Fly.io
**Database**: Neon, Supabase, DigitalOcean, AWS RDS
**MCP Server**: DigitalOcean Droplet, Railway, Fly.io

## Prerequisites

### System Requirements

- Node.js 18+
- PostgreSQL 14+
- SSL/TLS certificates
- Domain name(s)
- Git repository access

### Environment Preparation

1. **Domain Setup**
   - Primary domain: `yourdomain.com`
   - API subdomain: `api.yourdomain.com`
   - Dashboard subdomain: `dashboard.yourdomain.com` (optional)

2. **SSL Certificates**
   - Managed certificates through CloudFlare or Let's Encrypt
   - Wildcard certificates for subdomains

3. **Database Provisioning**
   - Production PostgreSQL instance
   - Connection pooling (recommended: PgBouncer)
   - Backup and recovery strategy

## Database Deployment

### 1. Neon (Recommended)

**Advantages**: Serverless, automatic scaling, built-in connection pooling

```bash
# Create Neon project
# Visit: https://console.neon.tech

# Get connection string
DATABASE_URL="postgresql://user:pass@ep-xxx.us-east-2.aws.neon.tech/telemetry?sslmode=require"

# Test connection
psql $DATABASE_URL
```

### 2. Supabase

**Advantages**: Includes auth, real-time subscriptions, dashboard

```bash
# Create Supabase project
# Visit: https://supabase.com/dashboard

# Get connection details
DATABASE_URL="postgresql://postgres:password@db.xxx.supabase.co:5432/postgres"
SUPABASE_URL="https://xxx.supabase.co"
SUPABASE_ANON_KEY="eyJ..."
```

### 3. Self-Hosted PostgreSQL

**Setup on Ubuntu/Debian**:

```bash
# Install PostgreSQL
sudo apt update
sudo apt install postgresql postgresql-contrib

# Configure PostgreSQL
sudo -u postgres createdb telemetry
sudo -u postgres createuser --interactive telemetry_user

# Set up SSL
sudo postgresql-setup --initdb
sudo systemctl enable postgresql
sudo systemctl start postgresql
```

### 4. Database Migration

```bash
# Clone repository on deployment server
git clone https://github.com/your-org/telemetry-solution-mcp.git
cd telemetry-solution-mcp/database

# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with production database URL

# Run migrations
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# Seed with sample data (optional)
npm run seed
```

## API Server Deployment

### 1. CloudFlare Workers (Recommended)

**Advantages**: Global edge network, automatic scaling, low latency

```bash
# Install Wrangler CLI
npm install -g wrangler

# Login to CloudFlare
wrangler login

# Navigate to API directory
cd api

# Configure wrangler.toml
cat > wrangler.toml << 'EOF'
name = "telemetry-api"
main = "src/server.js"
compatibility_date = "2024-01-01"

[env.production]
name = "telemetry-api-prod"

[[env.production.kv_namespaces]]
binding = "CACHE"
id = "your-kv-namespace-id"

[env.production.vars]
NODE_ENV = "production"
EOF

# Set secrets
wrangler secret put DATABASE_URL --env production
wrangler secret put API_SECRET_KEY --env production
wrangler secret put SUPABASE_URL --env production
wrangler secret put SUPABASE_ANON_KEY --env production

# Deploy
wrangler deploy --env production
```

**Custom Domain Setup**:
```bash
# Add custom domain
wrangler route add "api.yourdomain.com/*" telemetry-api-prod
```

### 2. Railway

**Advantages**: Simple deployment, integrated database, reasonable pricing

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Initialize project
cd api
railway init

# Set environment variables
railway variables set DATABASE_URL="your-database-url"
railway variables set NODE_ENV="production"
railway variables set API_SECRET_KEY="your-secret-key"

# Deploy
railway up
```

### 3. Fly.io

**Advantages**: Global deployment, Docker-based, competitive pricing

```bash
# Install Fly CLI
curl -L https://fly.io/install.sh | sh

# Login
fly login

# Initialize app
cd api
fly launch --name telemetry-api

# Configure Dockerfile
cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3001
CMD ["npm", "start"]
EOF

# Set secrets
fly secrets set DATABASE_URL="your-database-url"
fly secrets set NODE_ENV="production"

# Deploy
fly deploy
```

### 4. Environment Variables

**Required Production Variables**:
```bash
# Database
DATABASE_URL="postgresql://user:pass@host:5432/telemetry"

# Application
NODE_ENV="production"
PORT="3001"
API_SECRET_KEY="your-256-bit-secret-key"

# Authentication
SUPABASE_URL="https://xxx.supabase.co"
SUPABASE_ANON_KEY="your-supabase-anon-key"

# CORS
ALLOWED_ORIGINS="https://yourdomain.com,https://dashboard.yourdomain.com"

# Rate Limiting
RATE_LIMIT_REQUESTS_PER_HOUR="10000"

# Monitoring
SENTRY_DSN="your-sentry-dsn" # Optional
LOG_LEVEL="info"
```

## Web Dashboard Deployment

### 1. CloudFlare Pages (Recommended)

**Setup via Dashboard**:
1. Connect GitHub repository
2. Configure build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
3. Set environment variables
4. Deploy

**Environment Variables**:
```bash
# API Configuration
VITE_API_BASE_URL="https://api.yourdomain.com"

# Supabase Authentication (Required for Dashboard)
VITE_SUPABASE_URL="https://xxx.supabase.co"
VITE_SUPABASE_ANON_KEY="your-supabase-anon-key"

# Application
VITE_APP_VERSION="1.0.0"
VITE_ENVIRONMENT="production"
VITE_ENABLE_ADMIN_FEATURES="true"
```

**Authentication Setup Checklist**:
- [ ] Supabase project created and configured
- [ ] Google OAuth credentials obtained and configured
- [ ] GitHub OAuth credentials obtained and configured  
- [ ] OAuth providers enabled in Supabase
- [ ] Site URL and redirect URLs configured
- [ ] User roles table created with RLS policies
- [ ] First admin user manually created
- [ ] Authentication flow tested end-to-end

**Custom Domain**:
```bash
# Add custom domain in CloudFlare Pages dashboard
# DNS records are automatically configured
```

### 2. Vercel

```bash
# Install Vercel CLI
npm install -g vercel

# Navigate to web app
cd web-app

# Deploy
vercel --prod

# Set environment variables
vercel env add VITE_API_BASE_URL
vercel env add VITE_SUPABASE_URL
vercel env add VITE_SUPABASE_ANON_KEY

# Redeploy with new environment
vercel --prod
```

### 3. Build Optimization

**Production Build Configuration**:
```javascript
// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    minify: 'terser',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          ui: ['@headlessui/react', '@heroicons/react']
        }
      }
    }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
})
```

## MCP Server Deployment

### 1. Dedicated Server/VPS

**Setup on Ubuntu 22.04**:

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 for process management
sudo npm install -g pm2

# Create deployment user
sudo useradd -m -s /bin/bash telemetry
sudo usermod -aG sudo telemetry

# Switch to deployment user
sudo su - telemetry

# Clone repository
git clone https://github.com/your-org/telemetry-solution-mcp.git
cd telemetry-solution-mcp/mcp-server

# Install dependencies
npm install --production

# Create production environment file
cat > .env.production << 'EOF'
DATABASE_URL="postgresql://user:pass@host:5432/telemetry"
MCP_API_KEYS="prod-key-1,prod-key-2"
MCP_ADMIN_API_KEYS="admin-key-1"
MCP_RATE_LIMIT_PER_HOUR="10000"
NODE_ENV="production"
LOG_LEVEL="info"
EOF

# Create PM2 ecosystem file
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'telemetry-mcp',
    script: 'src/server.js',
    instances: 2,
    exec_mode: 'cluster',
    env_file: '.env.production',
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true,
    max_memory_restart: '500M',
    restart_delay: 5000,
    max_restarts: 10,
    min_uptime: '10s'
  }]
};
EOF

# Create log directory
mkdir -p logs

# Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### 2. Railway (Simpler Alternative)

```bash
# In mcp-server directory
railway init
railway variables set DATABASE_URL="your-db-url"
railway variables set MCP_API_KEYS="your-api-keys"
railway variables set NODE_ENV="production"
railway up
```

### 3. Docker Deployment

```dockerfile
# mcp-server/Dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Copy source
COPY src/ ./src/
COPY tests/ ./tests/

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S mcp -u 1001
USER mcp

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "console.log('Health check passed')" || exit 1

EXPOSE 3000
CMD ["node", "src/server.js"]
```

```yaml
# docker-compose.prod.yml
version: '3.8'
services:
  mcp-server:
    build:
      context: ./mcp-server
      dockerfile: Dockerfile
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - MCP_API_KEYS=${MCP_API_KEYS}
      - NODE_ENV=production
    restart: unless-stopped
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

## SSL/TLS Configuration

### 1. CloudFlare Universal SSL

**Automatic for CloudFlare-hosted services**:
- Flexible SSL (CloudFlare to origin)
- Full SSL (end-to-end encryption)
- Full SSL (Strict) for custom certificates

### 2. Let's Encrypt (Self-hosted)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d api.yourdomain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### 3. Nginx Configuration

```nginx
# /etc/nginx/sites-available/telemetry-api
server {
    listen 80;
    server_name api.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;
    
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 86400;
    }
}
```

## Monitoring & Observability

### 1. Application Monitoring

**Health Check Endpoints**:
```bash
# API Health
curl https://api.yourdomain.com/api/v1/health

# Database connectivity
curl https://api.yourdomain.com/api/v1/health/database
```

### 2. Uptime Monitoring

**UptimeRobot Configuration**:
```bash
# Monitor critical endpoints
- https://api.yourdomain.com/api/v1/health
- https://dashboard.yourdomain.com
- Database connection health
```

### 3. Error Tracking (Sentry)

**API Server Integration**:
```javascript
// src/middleware/errorHandler.js
import * as Sentry from '@sentry/node';

if (process.env.NODE_ENV === 'production') {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
  });
}
```

**Frontend Integration**:
```javascript
// web-app/src/main.jsx
import * as Sentry from '@sentry/react';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_ENVIRONMENT,
});
```

### 4. Performance Monitoring

**Database Performance**:
```sql
-- Monitor slow queries
SELECT query, mean_time, calls, total_time
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;
```

**API Performance**:
```javascript
// Custom metrics middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.path} - ${res.statusCode} - ${duration}ms`);
  });
  next();
});
```

## Security Configuration

### 1. Environment Security

```bash
# Secure file permissions
chmod 600 .env.production
chown telemetry:telemetry .env.production

# Firewall configuration
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

### 2. Database Security

```sql
-- Create read-only user for MCP server
CREATE USER mcp_readonly WITH PASSWORD 'secure-password';
GRANT CONNECT ON DATABASE telemetry TO mcp_readonly;
GRANT USAGE ON SCHEMA public TO mcp_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO mcp_readonly;
```

### 3. API Security Headers

```javascript
// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));
```

## Backup & Recovery

### 1. Database Backups

```bash
# Automated backup script
#!/bin/bash
BACKUP_DIR="/backups/telemetry"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup
pg_dump $DATABASE_URL > "$BACKUP_DIR/telemetry_$DATE.sql"

# Compress backup
gzip "$BACKUP_DIR/telemetry_$DATE.sql"

# Remove old backups (keep 30 days)
find "$BACKUP_DIR" -name "*.gz" -mtime +30 -delete

# Upload to cloud storage (optional)
aws s3 cp "$BACKUP_DIR/telemetry_$DATE.sql.gz" s3://your-backup-bucket/
```

**Cron Schedule**:
```bash
# Daily backups at 2 AM
0 2 * * * /path/to/backup-script.sh
```

### 2. Application Backups

```bash
# Backup application files
tar -czf telemetry-app-$(date +%Y%m%d).tar.gz \
  --exclude=node_modules \
  --exclude=.git \
  --exclude=logs \
  telemetry-solution-mcp/
```

### 3. Recovery Procedures

**Database Recovery**:
```bash
# Stop application
pm2 stop all

# Restore from backup
gunzip -c telemetry_20250115_020000.sql.gz | psql $DATABASE_URL

# Start application
pm2 start all
```

## Performance Optimization

### 1. Database Optimization

```sql
-- Create indexes for common queries
CREATE INDEX CONCURRENTLY idx_sessions_app_id_start_time 
ON sessions(app_id, session_start);

CREATE INDEX CONCURRENTLY idx_actions_session_id_timestamp 
ON actions(session_id, logged_at);

-- Update statistics
ANALYZE;

-- Enable connection pooling
-- Use PgBouncer or built-in connection pooling
```

### 2. CDN Configuration

**CloudFlare Settings**:
- Enable Brotli compression
- Set appropriate cache rules
- Enable Rocket Loader for JavaScript optimization
- Configure Auto Minify for CSS/JS/HTML

### 3. Application Optimization

**Production Build**:
```bash
# Optimize bundle size
npm run build -- --mode production

# Analyze bundle
npm run build:analyze
```

**Caching Strategy**:
```javascript
// API response caching
const cache = new Map();

app.get('/api/v1/analytics/overview', async (req, res) => {
  const cacheKey = JSON.stringify(req.query);
  const cached = cache.get(cacheKey);
  
  if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) { // 5 minutes
    return res.json(cached.data);
  }
  
  const data = await getAnalyticsOverview(req.query);
  cache.set(cacheKey, { data, timestamp: Date.now() });
  res.json(data);
});
```

## Deployment Checklist

### Pre-deployment

- [ ] Environment variables configured
- [ ] Database migrations tested
- [ ] SSL certificates obtained
- [ ] Domain DNS configured
- [ ] Security headers implemented
- [ ] Error tracking configured
- [ ] Monitoring set up
- [ ] Backup procedures tested

### Deployment

- [ ] Database deployed and migrated
- [ ] API server deployed and health-checked
- [ ] Web dashboard deployed and accessible
- [ ] MCP server deployed (if needed)
- [ ] Load balancer configured (if applicable)
- [ ] CDN configured
- [ ] Monitoring alerts active

### Post-deployment

- [ ] End-to-end testing completed
- [ ] Performance metrics baseline established
- [ ] Documentation updated
- [ ] Team notified of deployment
- [ ] Rollback plan tested
- [ ] Security scan completed

## Maintenance

### 1. Updates

```bash
# Check for security updates
npm audit
npm audit fix

# Update dependencies
npm update

# Test updates in staging environment
```

### 2. Log Rotation

```bash
# Configure logrotate
sudo cat > /etc/logrotate.d/telemetry << 'EOF'
/home/telemetry/telemetry-solution-mcp/*/logs/*.log {
    daily
    missingok
    rotate 52
    compress
    notifempty
    create 644 telemetry telemetry
    postrotate
        pm2 reload all
    endscript
}
EOF
```

### 3. Database Maintenance

```sql
-- Regular maintenance tasks
VACUUM ANALYZE;
REINDEX DATABASE telemetry;

-- Monitor table sizes
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

## Support

### Technical Support
- Documentation: Complete deployment guides
- Community: GitHub discussions
- Enterprise: Priority technical support

### Emergency Contacts
- System Administrator: admin@yourdomain.com
- Database Administrator: dba@yourdomain.com
- Security Team: security@yourdomain.com

---

*This deployment guide ensures a secure, scalable, and maintainable production environment. For custom deployment scenarios or enterprise support, contact our technical team at support@itsathneed.com*