# Secure Government Online Voting System - Backend API

This is a secure backend API built with Node.js, TypeScript, Express, and MongoDB, featuring:

- User registration with strong validation
- Email verification
- Phone (SMS) verification
- JWT-based authentication
- Secure vote casting (one vote per position, encrypted records)
- Rate limiting, CORS, security headers
- Ready for future biometric (retina scan) integration

## Prerequisites

- Node.js 18+
- MongoDB 6+ (local or cloud, e.g. MongoDB Atlas)

## Setup

1) Copy environment variables:

   cp .env.example .env

   Edit .env with your values (Mongo URI, JWT secret, email, Twilio, etc.)

2) Install dependencies:

   npm install

3) Seed sample candidates and admin user (optional for testing):

   npm run seed

4) Start the server (development):

   npm run dev

API will be available at http://localhost:5000

## API Endpoints

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/verify-email
- POST /api/auth/request-phone-verification (auth required)
- POST /api/auth/verify-phone (auth required)
- GET  /api/auth/profile (auth required)

- GET  /api/voting/candidates (auth + verification required)
- GET  /api/voting/status (auth required)
- POST /api/voting/cast (auth + verification + eligibility required)
- GET  /api/voting/results (demo)

- GET  /api/health

## Security Notes

- Passwords are hashed with bcrypt
- JWT tokens have limited lifetime
- Verification tokens expire in 15 minutes
- Strict rate limiting on auth and voting endpoints
- Security headers via helmet, custom anti-abuse safeguards
- Votes are stored with anonymous voter IDs (SHA-256 of userId + salt) and encrypted payloads

## Biometric (Retina) Integration Roadmap

- Fields and middleware placeholders are present
- When integrating biometric hardware/API:
  - Implement enrollment endpoint to create and store biometric hash (never raw data)
  - Implement verification step before /voting/cast
  - Gate with env flag REQUIRE_BIOMETRIC_VERIFICATION=true

## Admin Notes (out of scope for this MVP)

- Add role-based access control
- Admin endpoints to approve voters (set isEligibleToVote=true)
- Audit trails and immutable logs (e.g., append-only store)

## Development Tips

- In development, SMS service runs in mock mode if Twilio is not configured (verification codes printed to console)
- Email service requires proper SMTP configuration (or use a transactional email service)

## Disclaimer

This code is for demonstration and a strong foundation. For real government elections you must undergo rigorous security reviews, pen testing, compliance checks, cryptographic protocol audits, and deploy with hardware security measures and independent verifiability.
