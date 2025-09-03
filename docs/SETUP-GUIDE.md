# Initial Setup Guide

**© 2025 ItsAThneed. All Rights Reserved.**

*This document is part of the Telemetry Solution MCP system and is proprietary and confidential. Unauthorized distribution or copying is prohibited.*

---

## Overview

This guide walks you through the initial setup of the Telemetry Solution MCP system, including the critical bootstrap process for API key management.

## Prerequisites

- Node.js 18+
- Docker and Docker Compose (for database)
- A text editor for configuration files

## Step 1: Environment Setup

### 1.1 Copy Environment Template

```bash
cp .env.example .env
```

### 1.2 Generate Your Admin API Key

**CRITICAL**: You must create your own admin API key. This is a one-time setup that enables all other API key creation.

#### Option A: Generate a Secure Key (Recommended)

```bash
# Generate a secure 64-character admin key
node -e "console.log('admin_' + require('crypto').randomBytes(32).toString('hex'))"
```

Example output: `admin_7f3a8b9c2d1e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a`

#### Option B: Create Your Own

Create any string that is:
- At least 32 characters long
- Contains only letters, numbers, hyphens, and underscores
- Starts with "admin_" (recommended for clarity)

### 1.3 Set the Admin API Key

Edit your `.env` file and set:

```bash
ADMIN_API_KEY="admin_your_64_character_key_here"
```

**⚠️ IMPORTANT**: 
- Save this key securely - you'll need it to manage API keys
- Never commit this to version control
- This is the master key for creating all other API keys

## Step 2: Database Setup

### 2.1 Start PostgreSQL

```bash
cd database
docker-compose up -d
```

### 2.2 Run Migrations

```bash
npx prisma migrate deploy
npx prisma generate
```

### 2.3 (Optional) Seed Sample Data

```bash
npm run seed
```

## Step 3: Start Services

### 3.1 API Server

```bash
cd api
npm install
npm run dev
```

The API server will now recognize your `ADMIN_API_KEY` from the environment.

### 3.2 Web Dashboard

```bash
cd web-app
npm install
npm run dev
```

## Step 4: Create Your First Application API Key

### Option A: Using the Web Dashboard (Recommended)

1. Open the dashboard at http://localhost:5173
2. Sign in with Google or GitHub OAuth
3. Navigate to **Settings** (bottom of sidebar)
4. Scroll to **API Key Management** section
5. Enter your admin API key (from Step 1.2) in the input field
6. Click **Load Keys** to verify it works
7. Click **Create New API Key**
8. Fill in:
   - **App Name**: Your application name
   - **Contact Email**: Developer email
   - **Description**: Optional description
9. Click **Create API Key**
10. The API key is created successfully. You can copy it anytime using the "Copy API Key" button in the management table.

### Option B: Using cURL

```bash
curl -X POST http://localhost:3001/api/v1/admin/apps/register \
  -H "Authorization: Bearer YOUR_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "app_name": "My First App",
    "contact_email": "dev@example.com",
    "app_description": "My telemetry-enabled application"
  }'
```

Response:
```json
{
  "success": true,
  "data": {
    "app_id": "uuid-here",
    "app_name": "My First App",
    "api_key": "myfirstapp_64_character_api_key_here",
    "setup_instructions": {
      "environment_variable": "TELEMETRY_API_KEY=\"myfirstapp_64_character_api_key_here\""
    }
  }
}
```

### Option C: Using the CLI Script

```bash
npm run register-app
```

Follow the interactive prompts.

### Retrieving Existing API Keys

If you need to retrieve an API key that was created previously:

1. Go to **Settings** page in the web dashboard
2. Enter your admin API key in the **Admin API Key** field
3. In the applications table, click the **"Copy API Key"** button next to the desired application
4. The full API key will be copied to your clipboard

**API Endpoint:**
```bash
GET /api/v1/admin/apps/{app_id}/api-key
Authorization: Bearer YOUR_ADMIN_API_KEY
```

## Step 5: Use Your Application API Key

Now you can use the generated application API key in your applications:

```javascript
// In your application
const telemetryClient = new TelemetryClient({
  apiKey: 'myfirstapp_64_character_api_key_here',
  baseUrl: 'http://localhost:3001/api/v1'
});
```

## Understanding the Key Hierarchy

```
┌─────────────────────────────────────┐
│         ADMIN_API_KEY               │
│   (Set once in .env by you)         │
│   Used to manage all API keys       │
└──────────────┬──────────────────────┘
               │
               │ Creates
               ▼
┌─────────────────────────────────────┐
│     Application API Keys            │
│   (Created via admin endpoints)     │
│   Used by apps to send telemetry    │
└─────────────────────────────────────┘
```

## Security Best Practices

### 1. Admin API Key

- **Generate Once**: Create a strong admin key during initial setup
- **Store Securely**: Keep in `.env` file and password manager
- **Never Share**: This key has full administrative access
- **Rotate Periodically**: Generate a new one if compromised

### 2. Application API Keys

- **One Per Application**: Each app should have its own key
- **Minimal Permissions**: Keys only have write access to telemetry
- **Rotate on Compromise**: Use admin panel to rotate if needed
- **Monitor Usage**: Check dashboard for unusual activity

### 3. Production Deployment

- **Environment Variables**: Use proper secret management (not `.env` files)
- **HTTPS Only**: Ensure all API communication is encrypted
- **Rate Limiting**: Configure appropriate limits per API key
- **Access Logs**: Monitor admin endpoint access

## Troubleshooting

### "Admin authorization required" Error

**Problem**: API returns 401 when trying to create keys

**Solution**: 
1. Check that `ADMIN_API_KEY` is set in your `.env` file
2. Restart the API server after setting the key
3. Ensure you're using the exact key value in requests

### "Invalid admin credentials" Error

**Problem**: Admin API key is rejected

**Solution**:
1. Verify the key is at least 32 characters
2. Check for typos or extra spaces
3. Ensure no quotes are included in the actual key value

### Can't See API Key Management in Dashboard

**Problem**: Settings page doesn't show API Key Management section

**Solution**:
1. Ensure you're signed in as an authenticated user
2. Check browser console for JavaScript errors
3. Verify the web app is connected to the API server

## Quick Reference

### Generate Admin Key
```bash
node -e "console.log('admin_' + require('crypto').randomBytes(32).toString('hex'))"
```

### Test Admin Key
```bash
curl http://localhost:3001/api/v1/admin/apps \
  -H "Authorization: Bearer YOUR_ADMIN_API_KEY"
```

### Create App Key (cURL)
```bash
curl -X POST http://localhost:3001/api/v1/admin/apps/register \
  -H "Authorization: Bearer YOUR_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"app_name": "Test App", "contact_email": "test@example.com"}'
```

---

*For more detailed integration instructions, see the [Integration Guide](./INTEGRATION-GUIDE.md)*