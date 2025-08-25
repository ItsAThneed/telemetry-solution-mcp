# Database Layer

This directory contains the database schema, migrations, and seed data for the Telemetry Solution MCP project.

## Overview

The database layer uses PostgreSQL with Prisma ORM to implement the complex IAU (Identity-App-User) business logic described in the requirements.

## Core Business Logic - IAU System

### Identity × App × User (IAU) Combinations

The heart of the telemetry system is the IAU combination logic:

1. **Identity**: Hardware-based signature (same user on different devices = different identities)
2. **App**: The application being used
3. **User**: Optional user identification from the app
4. **Version Tracking**: Only store LATEST version for each IAU combination

### Key Business Rules

1. **Version Updates**: For any Identity × App × User combination, we only store the LATEST version
2. **User Association Logic**:
   - If Identity + App exists without user, later user updates should UPDATE the record
   - If Identity + App + User exists (IAU1), then new Identity + App with no user creates NEW record (IAU2)
   - Subsequent users on IAU2 should UPDATE that record

## Database Schema

### Core Tables

- **users**: Unique users across all apps (external_id from apps)
- **identities**: Hardware-based device signatures
- **apps**: Registered applications
- **iau_combinations**: The core IAU business logic table
- **sessions**: App usage sessions with start/end times
- **actions**: Flexible action logging with categories and data
- **application_errors**: System errors from applications
- **user_feedback**: User-submitted feedback and error reports

### Relationships

All telemetry data (sessions, actions, errors, feedback) references back to an IAU combination, ensuring proper data organization and querying capabilities.

## Usage

### Local Development Setup

1. **Start Database**: `docker-compose up -d postgres`
2. **Install Dependencies**: `npm install`
3. **Generate Client**: `npm run generate`
4. **Run Migrations**: `npm run migrate:dev`
5. **Seed Data**: `npm run seed`
6. **Open Studio**: `npm run studio`

### Migration Commands

```bash
# Create and apply new migration
npm run migrate:dev

# Deploy migrations to production
npm run migrate:deploy

# Reset database (development only)
npm run migrate:reset

# Push schema changes without migration
npm run db:push
```

### Prisma Studio

Access the database GUI at http://localhost:5555:
```bash
npm run studio
```

## Environment Variables

Required environment variables (see .env.example):

```env
DATABASE_URL="postgresql://telemetry_user:telemetry_password@localhost:5432/telemetry_dev"
```

## Sample Data

The seed script generates approximately 1000 rows of realistic sample data including:

- Multiple identities (devices)
- Several applications
- Various users (some shared across identities)
- Session data with realistic patterns
- Action logs with different categories
- Application errors
- User feedback entries

This sample data demonstrates all IAU combination scenarios and edge cases.

## Security Considerations

- All database queries use Prisma ORM (parameterized queries prevent SQL injection)
- User feedback input is validated and sanitized
- Foreign key constraints maintain data integrity
- UUIDs used for all primary keys
- Proper indexing on frequently queried fields

## Testing

Database tests cover:

- IAU business logic scenarios
- Data integrity constraints
- Migration rollbacks
- Seed data generation
- Complex query operations