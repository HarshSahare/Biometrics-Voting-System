# 🗳️ Secure Government Voting System

A comprehensive, secure online voting system built with modern technologies and government-grade security measures. Features multi-factor authentication (email + SMS) with architecture ready for future biometric (retina scan) integration.

## 🏗️ Architecture Overview

- **Backend**: Node.js + TypeScript + Express + MongoDB
- **Frontend**: React + TypeScript + Context API
- **Security**: JWT authentication, bcrypt hashing, rate limiting, CORS, security headers
- **Verification**: Email verification, SMS verification, future biometric support
- **Database**: MongoDB with encrypted vote storage and anonymous voter IDs

## 🔒 Security Features

- **Multi-Factor Authentication**: Email + SMS verification required
- **Password Security**: bcrypt hashing with configurable rounds
- **Rate Limiting**: Prevents brute force and spam attacks
- **CORS Protection**: Configurable allowed origins
- **Security Headers**: Comprehensive HTTP security headers via Helmet
- **Encrypted Votes**: All votes are encrypted before storage
- **Anonymous Voting**: Voter IDs are hashed for privacy
- **Audit Trails**: Complete logging of all sensitive operations
- **Future-Ready**: Architecture prepared for biometric verification

## 📋 Prerequisites

- Node.js 18+ 
- MongoDB 6+ (local installation or MongoDB Atlas)
- (Optional) Gmail app password for email verification
- (Optional) Twilio account for SMS verification

## 🚀 Setup Instructions

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd "Online Voting system"

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 2. Database Setup

**Option A: Local MongoDB**
- Install MongoDB locally
- Start MongoDB service
- Database will be created automatically

**Option B: MongoDB Atlas (Recommended)**
- Create account at https://cloud.mongodb.com
- Create a new cluster
- Get connection string
- Add your IP to whitelist

### 3. Backend Configuration

```bash
cd server
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Database
MONGODB_URI=mongodb://localhost:27017/voting-system
# OR for Atlas: mongodb+srv://username:password@cluster.mongodb.net/voting-system

# JWT Secret (generate strong random string)
JWT_SECRET=your-super-secret-jwt-key-here

# Email Configuration (Gmail example)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-gmail-app-password

# SMS Configuration (Twilio)
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=your-twilio-phone-number

# Server
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

### 4. Seed Sample Data (Optional)

```bash
cd server
npm run seed
```

This creates sample candidates and an admin user:
- **Admin email**: admin@gov.voting
- **Admin password**: AdminPass123!

### 5. Start the Application

**Terminal 1 - Backend:**
```bash
cd server
npm run dev
```
Server will start on http://localhost:5000

**Terminal 2 - Frontend:**
```bash
cd client
npm start
```
Frontend will start on http://localhost:3000

## 📱 Usage Flow

### For Voters:

1. **Register** - Create account with personal information
2. **Email Verification** - Check email and click verification link
3. **Phone Verification** - Request SMS code and enter it
4. **Wait for Approval** - Election officials approve voting eligibility
5. **Vote** - Cast secure, encrypted votes
6. **View Results** - See election results (when available)

### For Administrators:

- Use the seeded admin account or create admin accounts
- Approve users for voting eligibility
- Monitor system through audit logs
- Manage candidates and elections (future feature)

## 🔧 Development Notes

### Email Service
- In development: Set up Gmail app password for testing
- In production: Use transactional email service (SendGrid, SES, etc.)
- Without email config: Verification links are logged to console

### SMS Service
- In development: Twilio or mock mode (codes logged to console)
- In production: Use Twilio or similar SMS provider
- Without SMS config: Verification codes are logged to console

### Database Security
- Votes are stored with hashed voter IDs (SHA-256)
- Vote content is encrypted before storage
- Prevents vote linking to specific users

## 🔮 Future Biometric Integration

The system is architected to easily add biometric verification:

1. **Database Ready**: User model includes `retinaScanVerified` and `biometricHash` fields
2. **Middleware Ready**: `requireBiometricVerification` middleware exists
3. **API Ready**: Biometric endpoints are stubbed
4. **Frontend Ready**: UI shows biometric status and planned features

To integrate:
1. Add biometric capture hardware/API
2. Implement biometric enrollment endpoint
3. Implement biometric verification before voting
4. Enable with `REQUIRE_BIOMETRIC_VERIFICATION=true`

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/verify-email` - Email verification
- `POST /api/auth/request-phone-verification` - Request SMS code
- `POST /api/auth/verify-phone` - Verify SMS code
- `GET /api/auth/profile` - Get user profile

### Voting
- `GET /api/voting/candidates` - Get candidates list
- `GET /api/voting/status` - Get user voting status
- `POST /api/voting/cast` - Cast vote
- `GET /api/voting/results` - Get election results

## 🛡️ Security Considerations

### Development vs Production

**Development**: 
- Relaxed CORS for localhost
- Mock email/SMS services
- Detailed error messages

**Production**:
- Strict CORS configuration
- Real email/SMS services
- Minimal error disclosure
- HTTPS enforcement
- Rate limiting
- IP whitelisting for admin operations

### Recommended Production Setup

1. **HTTPS Only**: Force SSL/TLS
2. **Database Security**: Use MongoDB Atlas with authentication
3. **Secret Management**: Use proper secret management (AWS Secrets Manager, etc.)
4. **Monitoring**: Implement comprehensive logging and monitoring
5. **Backup**: Regular encrypted database backups
6. **Penetration Testing**: Regular security audits
7. **Compliance**: Ensure compliance with local election laws

## ⚠️ Legal Disclaimer

This is a demonstration system and educational project. For actual government elections, additional requirements apply:

- Legal compliance with election laws
- Certification by election authorities
- Independent security audits
- Physical security measures
- Disaster recovery procedures
- Accessibility compliance (WCAG)
- Multi-language support
- Formal verification processes

## 🤝 Contributing

This project serves as a foundation for secure voting systems. Contributions welcome for:

- Security improvements
- Accessibility features
- Additional verification methods
- Performance optimizations
- Documentation improvements

## 📄 License

This project is provided for educational and demonstration purposes. Please ensure compliance with local laws and regulations when implementing any voting system.

---

**Built with ❤️ for democratic participation and electoral security.**
