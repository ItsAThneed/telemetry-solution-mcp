# Environment Setup Guide

## Consolidated Environment Configuration

All environment variables are now managed from the **root `.env` file** for consistency and ease of setup.

### File Structure
- `/.env` - **Main environment file** (all services read from here)
- `/.env.example` - Template with all required variables
- `/web-app/.env.example` - Reference only (not used)  
- `/mcp-server/.env.example` - Reference only (not used)

### Required Services & Keys

1. **Supabase** (Authentication)
   - `VITE_SUPABASE_URL` 
   - `VITE_SUPABASE_ANON_KEY`

2. **Local API Keys** (Generated)
   - `API_KEY`
   - `MCP_API_KEYS`
   - `MCP_ADMIN_API_KEYS`

3. **Database** (Docker PostgreSQL)
   - `DATABASE_URL` (pre-configured)

### Setup Steps
1. Copy `.env.example` to `.env`
2. Create Supabase project and get keys
3. Generate secure API keys for services
4. Start local environment

All services will automatically pick up variables from the root `.env` file.