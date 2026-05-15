# 👨‍💻 Developer Guide - Secure Voting System

This comprehensive guide helps developers understand the codebase architecture, make modifications, and extend functionality safely.

## 📋 Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Backend Deep Dive](#backend-deep-dive)
3. [Frontend Deep Dive](#frontend-deep-dive)
4. [Security Implementation](#security-implementation)
5. [Database Schema](#database-schema)
6. [API Documentation](#api-documentation)
7. [Making Changes](#making-changes)
8. [Testing Strategy](#testing-strategy)
9. [Deployment Guide](#deployment-guide)
10. [Troubleshooting](#troubleshooting)

## 🏗️ Architecture Overview

### System Components

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Client  │────│  Express API    │────│   MongoDB       │
│   (Port 3000)   │    │  (Port 5000)    │    │   Database      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                        │                        │
         │              ┌─────────────────┐               │
         │              │  External APIs  │               │
         │              │ • Email (SMTP)  │               │
         │              │ • SMS (Twilio)  │               │
         │              └─────────────────┘               │
         │                                                 │
    ┌─────────────────────────────────────────────────────┘
    │
┌─────────────────┐
│   File Storage  │
│ • Logs          │
│ • Biometric     │
│   Images        │
│ • Temp Files    │
└─────────────────┘
```

### Technology Stack

**Backend:**
- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Security**: Helmet, CORS, Rate Limiting
- **Email**: Nodemailer (SMTP)
- **SMS**: Twilio API
- **File Upload**: Multer (multipart/form-data)
- **Image Processing**: Sharp, Jimp
- **Biometric Processing**: Custom retina scan analysis
- **Encryption**: bcrypt, crypto (Node.js)

**Frontend:**
- **Framework**: React 18+
- **Language**: TypeScript
- **State Management**: Context API + useReducer pattern
- **Routing**: React Router v6
- **HTTP Client**: Axios
- **Form Handling**: React Hook Form + Zod validation
- **Styling**: CSS3 with CSS Variables

## 🔧 Backend Deep Dive

### Project Structure

```
server/
├── src/
│   ├── config/
│   │   └── database.ts          # MongoDB connection configuration
│   ├── controllers/
│   │   ├── authController.ts    # Authentication endpoints
│   │   ├── adminController.ts   # Admin management endpoints
│   │   ├── retinaController.ts  # Biometric upload/verification
│   │   ├── voteVerificationController.ts # Vote verification logic
│   │   └── votingController.ts  # Voting endpoints
│   ├── middleware/
│   │   ├── auth.ts             # JWT authentication middleware
│   │   └── security.ts         # Security middleware (rate limiting, etc.)
│   ├── models/
│   │   ├── User.ts             # User schema and methods
│   │   ├── BiometricSubmission.ts # Biometric image submissions
│   │   ├── AuditLog.ts         # Admin action logging
│   │   ├── Candidate.ts        # Candidate schema
│   │   ├── Party.ts            # Political party schema
│   │   ├── Position.ts         # Electoral position schema
│   │   ├── Vote.ts             # Vote schema with encryption
│   │   └── VoteVerification.ts # Multi-factor vote verification
│   ├── routes/
│   │   ├── auth.ts             # Authentication routes
│   │   ├── admin.ts            # Admin management routes
│   │   ├── retina.ts           # Biometric routes
│   │   ├── voteVerification.ts # Vote verification routes
│   │   └── voting.ts           # Voting routes
│   ├── services/
│   │   ├── emailService.ts     # Email sending logic
│   │   ├── smsService.ts       # SMS sending logic
│   │   └── retinaScanService.ts # Biometric analysis service
│   ├── scripts/
│   │   └── seedData.ts         # Database seeding script
│   ├── utils/
│   │   ├── jwt.ts              # JWT token utilities
│   │   └── validation.ts       # Zod schemas for validation
│   └── index.ts                # Main application entry point
├── .env.example                # Environment variables template
├── package.json                # Dependencies and scripts
├── tsconfig.json               # TypeScript configuration
└── README.md                   # Backend documentation
```

### Key Backend Files Explained

#### `src/index.ts` - Main Application Entry Point
```typescript
// Core functionality:
// - Express app setup with security middleware
// - Database connection initialization
// - Route mounting
// - Error handling
// - Graceful shutdown handling

// Security layers applied:
app.use(helmetConfig);           // Security headers
app.use(customSecurityHeaders);  // Custom security headers
app.use(cors(corsOptions));      // CORS protection
app.use(validateOrigin);         // Origin validation
app.use(auditLogger);            // Request logging
app.use(generalLimiter);         // Rate limiting
```

#### `src/models/User.ts` - User Data Model
```typescript
// Key features:
// - Password hashing with bcrypt (pre-save hook)
// - Email/phone uniqueness constraints
// - Verification status tracking
// - Biometric readiness fields
// - Virtual properties for computed values

// Security considerations:
// - Passwords never stored in plain text
// - Unique constraints prevent duplicate registrations
// - Verification flags control access levels
```

#### `src/middleware/auth.ts` - Authentication Middleware
```typescript
// Authentication layers:
authenticate()              // Basic JWT verification
requireVerification()       // Ensure email + phone verified
requireVotingEligibility()  // Check admin approval + not voted
requireBiometricApproval()  // Check approved biometric submission
requireAdmin()              // Admin-only operations
requireSuperAdmin()         // Super admin-only operations

// Each middleware:
// 1. Validates JWT token
// 2. Checks user exists and is active
// 3. Verifies specific requirements
// 4. Attaches user info to request
```

#### `src/services/emailService.ts` - Email Service
```typescript
// Features:
// - HTML email templates with inline CSS
// - Verification email with secure tokens
// - Welcome emails after verification
// - Password reset functionality
// - Error handling with fallbacks

// Templates include:
// - Security notices and warnings
// - Step-by-step verification instructions
// - Government branding appropriate styling
```

### Security Implementation Details

#### Password Security
```typescript
// In User model pre-save hook:
const rounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
this.password = await bcrypt.hash(this.password, rounds);

// Password comparison:
userSchema.methods.comparePassword = async function(candidatePassword: string) {
  return bcrypt.compare(candidatePassword, this.password);
};
```

#### Vote Encryption
```typescript
// Vote anonymization:
const hashVoterId = (userId: string, salt: string) => {
  return crypto.createHash('sha256').update(userId + salt).digest('hex');
};

// Vote encryption:
const encryptVote = (voteData: string, key: string) => {
  const cipher = crypto.createCipher('aes-256-cbc', key);
  let encrypted = cipher.update(voteData, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
};
```

#### Rate Limiting Configuration
```typescript
// Different limits for different endpoints:
generalLimiter: 100 requests/15min          // General API
authLimiter: 5 requests/15min               // Login attempts
registerLimiter: 3 requests/hour            // Registration
verificationLimiter: 10 requests/15min      // Verification
votingLimiter: 10 requests/hour             // Voting operations
```

## ⚛️ Frontend Deep Dive

### Project Structure

```
client/
├── public/
│   └── index.html              # HTML template with CSP headers
├── src/
│   ├── components/
│   │   ├── Navbar.tsx          # Navigation with auth state
│   │   └── Navbar.css          # Navigation styles
│   ├── contexts/
│   │   └── AuthContext.tsx     # Global authentication state
│   ├── pages/
│   │   ├── Home.tsx            # Landing page
│   │   ├── Login.tsx           # Login form
│   │   ├── Register.tsx        # Registration form
│   │   ├── Dashboard.tsx       # User dashboard
│   │   ├── VerifyEmail.tsx     # Email verification
│   │   ├── VerifyPhone.tsx     # Phone verification
│   │   ├── Vote.tsx            # Voting interface
│   │   └── Results.tsx         # Election results
│   ├── services/
│   │   └── api.ts              # API client configuration
│   ├── App.tsx                 # Main app component with routing
│   ├── App.css                 # Global styles
│   └── index.tsx               # React entry point
├── package.json                # Dependencies and scripts
└── tsconfig.json               # TypeScript configuration
```

### Key Frontend Files Explained

#### `src/contexts/AuthContext.tsx` - Authentication State Management
```typescript
// Manages global authentication state:
// - User information and token storage
// - Login/logout functionality
// - Automatic token refresh
// - Persistent login across page reloads

// Key methods:
login(email, password)      // Authenticate user
register(userData)          // Create new account
logout()                    // Clear authentication
refreshUser()               // Update user data from server
```

#### `src/services/api.ts` - API Client Configuration
```typescript
// Axios configuration:
// - Base URL and timeout settings
// - Automatic token attachment
// - Response interceptors for error handling
// - Automatic logout on token expiration

// API organization:
authService = {             // Authentication endpoints
  login, register, verifyEmail, etc.
}
votingAPI = {               // Voting endpoints  
  getCandidates, castVote, getResults, etc.
}
```

#### `src/pages/Dashboard.tsx` - User Dashboard
```typescript
// Features:
// - Verification status overview with visual indicators
// - Step-by-step verification guide
// - Phone verification code request
// - Voting eligibility status
// - Account information display

// State management:
// - Real-time user data refresh
// - Loading states for async operations
// - Error handling with user feedback
// - Conditional rendering based on verification status
```

### Component Communication Patterns

#### Authentication Flow
```
1. Login Form → AuthContext → API Call → Token Storage
2. Protected Route → AuthContext → Check Token → Render/Redirect
3. API Request → Axios Interceptor → Add Token → Server
4. Token Expired → Interceptor → Logout → Redirect to Login
```

#### State Management Pattern
```typescript
// Global state (AuthContext):
const [user, setUser] = useState<User | null>(null);
const [token, setToken] = useState<string | null>(null);
const [loading, setLoading] = useState(true);

// Local state (Components):
const [formData, setFormData] = useState({...});
const [error, setError] = useState('');
const [loading, setLoading] = useState(false);
```

## 🗄️ Database Schema

### User Collection
```javascript
{
  _id: ObjectId,
  firstName: String,
  lastName: String,
  email: String (unique, lowercase),
  password: String (hashed),
  phone: String (unique, E.164 format),
  dateOfBirth: Date,
  nationalId: String (unique),
  
  // Verification status
  emailVerified: Boolean (default: false),
  phoneVerified: Boolean (default: false),
  retinaScanVerified: Boolean (default: false),
  
  // Verification tokens (temporary)
  emailVerificationToken: String,
  phoneVerificationToken: String,
  emailVerificationExpires: Date,
  phoneVerificationExpires: Date,
  
  // Biometric data (for future use)
  biometricHash: String,
  
  // Voting status
  hasVoted: Boolean (default: false),
  votedAt: Date,
  
  // Account status
  isActive: Boolean (default: true),
  isEligibleToVote: Boolean (default: false),
  registeredAt: Date (default: now),
  
  createdAt: Date,
  updatedAt: Date
}
```

### Vote Collection
```javascript
{
  _id: ObjectId,
  voterId: String (hashed user ID for anonymity),
  candidateId: ObjectId (ref: Candidate),
  position: String,
  encryptedVote: String (encrypted vote data),
  verificationMethod: String (enum: 'email_phone' | 'email_phone_biometric'),
  ipAddress: String (for audit),
  userAgent: String (for audit),
  timestamp: Date (default: now),
  
  createdAt: Date,
  updatedAt: Date
}

// Unique index on: { voterId: 1, position: 1 }
// Prevents duplicate votes per position
```

### BiometricSubmission Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: User),
  imagePath: String,
  fileName: String,
  originalName: String,
  mimeType: String (enum: 'image/jpeg', 'image/jpg', 'image/png'),
  fileSize: Number,
  
  // Submission status
  status: String (enum: 'pending', 'approved', 'rejected', default: 'pending'),
  
  // Admin review info
  reviewedBy: ObjectId (ref: User),
  reviewedAt: Date,
  adminComments: String,
  rejectionReason: String,
  
  // Image analysis results
  qualityScore: Number (0-1),
  confidence: Number (0-1),
  analysisErrors: [String],
  
  // Timestamps
  submittedAt: Date (default: now),
  
  // Metadata
  ipAddress: String,
  userAgent: String,
  
  createdAt: Date,
  updatedAt: Date
}

// Indexes:
// { userId: 1, status: 1 }
// { status: 1, submittedAt: -1 }
// { userId: 1, status: 1 } unique where status: 'pending'
```

### Candidate Collection
```javascript
{
  _id: ObjectId,
  name: String,
  party: String,
  position: String,
  description: String,
  imageUrl: String (optional),
  isActive: Boolean (default: true),
  votesReceived: Number (default: 0),
  
  createdAt: Date,
  updatedAt: Date
}
```

## 🔗 API Documentation

### Authentication Endpoints

#### `POST /api/auth/register`
```typescript
// Request body:
{
  firstName: string,
  lastName: string,
  email: string,
  password: string,      // Min 8 chars, mixed case, number, special char
  phone: string,         // E.164 format (+1234567890)
  dateOfBirth: string,   // ISO date string
  nationalId: string
}

// Response (201):
{
  success: true,
  message: "Registration successful. Please check your email.",
  data: {
    userId: string,
    email: string,
    phone: string,
    verificationStatus: { ... }
  }
}
```

#### `POST /api/auth/login`
```typescript
// Request body:
{
  email: string,
  password: string
}

// Response (200):
{
  success: true,
  message: "Login successful",
  data: {
    token: string,      // JWT token
    user: {
      id: string,
      firstName: string,
      lastName: string,
      email: string,
      phone: string,
      verificationStatus: {
        emailVerified: boolean,
        phoneVerified: boolean,
        retinaScanVerified: boolean,
        isFullyVerified: boolean,
        isEligibleToVote: boolean,
        hasVoted: boolean
      }
    }
  }
}
```

### Biometric Endpoints

#### `POST /api/auth/retina/upload`
```typescript
// Headers: Authorization: Bearer <token>, Content-Type: multipart/form-data
// Requires: Authentication + Email/Phone Verification

// Request body (form data):
{
  biometricImage: File  // Image file (JPEG/PNG, max 5MB)
}

// Response (201):
{
  success: true,
  message: "Biometric image uploaded successfully and is pending admin review.",
  data: {
    submissionId: string,
    fileName: string,
    submittedAt: Date,
    status: "pending",
    quality: number,      // 0-1 quality score
    confidence: number,   // 0-1 confidence score
    isValidImage: boolean,
    errors: string[],
    nextSteps: string[]
  }
}
```

#### `GET /api/auth/retina/status`
```typescript
// Headers: Authorization: Bearer <token>
// Requires: Authentication

// Response (200):
{
  success: true,
  data: {
    user: {
      id: string,
      firstName: string,
      lastName: string,
      email: string
    },
    biometricStatus: {
      hasSubmission: boolean,
      submissionStatus: "pending" | "approved" | "rejected" | null,
      submittedAt: Date,
      reviewedAt: Date,
      canSubmit: boolean,
      isApproved: boolean,
      canVote: boolean
    },
    submissionDetails: {
      id: string,
      fileName: string,
      status: string,
      adminComments?: string,
      rejectionReason?: string,
      qualityScore: number,
      confidence: number
    }
  }
}
```

### Admin Biometric Management Endpoints

#### `GET /api/admin/biometric/pending`
```typescript
// Headers: Authorization: Bearer <admin-token>
// Requires: Admin Role

// Response (200):
{
  success: true,
  data: {
    submissions: [{
      _id: string,
      userId: {
        firstName: string,
        lastName: string,
        email: string,
        nationalId: string
      },
      fileName: string,
      originalName: string,
      submittedAt: Date,
      qualityScore: number,
      confidence: number,
      imageUrl: string  // Admin-only preview URL
    }],
    pagination: {
      page: number,
      limit: number,
      total: number,
      pages: number
    }
  }
}
```

#### `POST /api/admin/biometric/submission/:submissionId/approve`
```typescript
// Headers: Authorization: Bearer <admin-token>
// Requires: Admin Role

// Request body:
{
  comments?: string  // Optional admin comments
}

// Response (200):
{
  success: true,
  message: "Biometric submission approved successfully",
  data: {
    submissionId: string,
    userId: string,
    approvedAt: Date,
    adminComments?: string
  }
}
```

#### `POST /api/admin/biometric/submission/:submissionId/reject`
```typescript
// Headers: Authorization: Bearer <admin-token>
// Requires: Admin Role

// Request body:
{
  reason: string,    // Required rejection reason
  comments?: string  // Optional additional comments
}

// Response (200):
{
  success: true,
  message: "Biometric submission rejected successfully",
  data: {
    submissionId: string,
    userId: string,
    rejectedAt: Date,
    rejectionReason: string,
    adminComments?: string
  }
}
```

### Voting Endpoints

#### `GET /api/voting/candidates`
```typescript
// Headers: Authorization: Bearer <token>
// Requires: Authentication + Verification

// Response (200):
{
  success: true,
  data: {
    candidates: {
      "President": [
        {
          id: string,
          name: string,
          party: string,
          position: string,
          description: string,
          imageUrl?: string
        }
      ],
      "Governor": [...],
      "Mayor": [...]
    },
    positions: string[]
  }
}
```

#### `POST /api/voting/cast`
```typescript
// Headers: Authorization: Bearer <token>
// Requires: Authentication + Verification + Eligibility + Approved Biometric + Not Voted

// Request body:
{
  candidateId: string,   // MongoDB ObjectId
  position: string
}

// Response (200):
{
  success: true,
  message: "Vote cast successfully",
  data: {
    voteConfirmation: {
      position: string,
      candidateName: string,
      timestamp: Date,
      voteId: string     // Partial ID for confirmation
    }
  }
}

// Error Response (403) - Missing Biometric Approval:
{
  success: false,
  message: "Biometric verification required. Please upload and get approval for your biometric image before voting.",
  nextSteps: [
    "Upload a clear biometric image (eye/retina scan)",
    "Wait for admin approval of your biometric submission",
    "Return to vote once your biometric is approved"
  ]
}
```

## 🔧 Making Changes

### Adding New Features

#### 1. Adding a New Authentication Method

**Backend Changes:**
1. Add fields to User model:
```typescript
// In src/models/User.ts
export interface IUser extends Document {
  // ... existing fields
  newAuthMethodVerified: boolean;
  newAuthMethodData?: string;
}
```

2. Create middleware:
```typescript
// In src/middleware/auth.ts
export const requireNewAuthMethod = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await User.findById(req.user.userId);
  if (!user.newAuthMethodVerified) {
    return res.status(403).json({
      success: false,
      message: 'New authentication method required'
    });
  }
  next();
};
```

3. Add controller methods:
```typescript
// In src/controllers/authController.ts
export const verifyNewAuthMethod = async (req: Request, res: Response) => {
  // Implementation here
};
```

4. Add routes:
```typescript
// In src/routes/auth.ts
router.post('/verify-new-method', authenticate, verifyNewAuthMethod);
```

**Frontend Changes:**
1. Update AuthContext type:
```typescript
interface User {
  // ... existing fields
  verificationStatus: {
    // ... existing fields
    newAuthMethodVerified: boolean;
  };
}
```

2. Update Dashboard to show new verification step
3. Create new verification page component
4. Add API service methods

#### 2. Adding Election Management

**Database Schema:**
```typescript
// New Election model
interface IElection {
  name: string;
  description: string;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  positions: string[];
  candidates: ObjectId[];
}
```

**Implementation Steps:**
1. Create Election model
2. Add election management controller
3. Create admin routes for election management
4. Update voting controller to check election status
5. Create admin frontend pages
6. Update voting page to show current election

### Modifying Existing Features

#### Changing Password Requirements
```typescript
// In src/utils/validation.ts
export const registerSchema = z.object({
  password: z.string()
    .min(12, 'Password must be at least 12 characters')  // Changed from 8
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{12,}$/, 
      'New password requirements here'),
  // ... other fields
});
```

#### Modifying Rate Limits
```typescript
// In src/middleware/security.ts
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,  // Changed from 5 to 3 attempts
  message: {
    success: false,
    message: 'Too many login attempts, try again in 15 minutes.',
  }
});
```

#### Adding New Validation Rules
```typescript
// In src/utils/validation.ts
export const registerSchema = z.object({
  nationalId: z.string()
    .min(9)
    .max(9)
    .regex(/^\d{9}$/, 'National ID must be exactly 9 digits')  // New format
    .refine(async (id) => {
      // Custom async validation
      const exists = await User.findOne({ nationalId: id });
      return !exists;
    }, 'National ID already registered'),
});
```

### Security Considerations When Making Changes

#### 1. Input Validation
- Always validate input on both client and server
- Use Zod schemas for consistent validation
- Sanitize user input to prevent injection attacks
- Implement rate limiting on new endpoints

#### 2. Authentication & Authorization
- Ensure new endpoints have appropriate middleware
- Check user permissions at multiple levels
- Validate JWT tokens on every protected request
- Implement proper error handling without information leakage

#### 3. Database Operations
- Use transactions for multi-step operations
- Implement proper indexing for new queries
- Avoid exposing internal database structure
- Use parameterized queries to prevent injection

#### 4. File Upload Security
- Validate file types and sizes before processing
- Store uploaded files outside web root
- Generate unique filenames to prevent conflicts
- Scan files for malware before processing
- Implement secure file serving with authentication
- Set appropriate file permissions (read-only for web server)

#### 5. Audit & Logging
```typescript
// Add audit logging for new sensitive operations
console.log(`[AUDIT] ${new Date().toISOString()} - NEW_OPERATION - User: ${userId} - IP: ${req.ip}`);

// Biometric submission logging
console.log(`[AUDIT] ${new Date().toISOString()} - BIOMETRIC_UPLOAD - User: ${userId} - File: ${filename} - IP: ${req.ip}`);

// Admin biometric review logging
console.log(`[AUDIT] ${new Date().toISOString()} - BIOMETRIC_${action.toUpperCase()} - Admin: ${adminId} - Submission: ${submissionId} - IP: ${req.ip}`);
```

## 🧪 Testing Strategy

### Unit Testing Setup

#### Backend Testing (Jest + Supertest)
```bash
cd server
npm install --save-dev jest @types/jest ts-jest supertest @types/supertest
```

**Test Structure:**
```
server/
├── src/
│   └── __tests__/
│       ├── controllers/
│       │   ├── authController.test.ts
│       │   └── votingController.test.ts
│       ├── middleware/
│       │   ├── auth.test.ts
│       │   └── security.test.ts
│       ├── models/
│       │   └── User.test.ts
│       └── utils/
│           └── validation.test.ts
```

**Sample Test File:**
```typescript
// src/__tests__/controllers/authController.test.ts
import request from 'supertest';
import app from '../../index';
import User from '../../models/User';

describe('Auth Controller', () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const userData = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        password: 'Password123!',
        phone: '+1234567890',
        dateOfBirth: '1990-01-01',
        nationalId: 'TEST123'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.email).toBe(userData.email);
    });

    it('should reject invalid email', async () => {
      const userData = { /* invalid email */ };
      
      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
```

#### Frontend Testing (React Testing Library)
```bash
cd client
npm install --save-dev @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

**Test Structure:**
```
client/
├── src/
│   └── __tests__/
│       ├── components/
│       │   └── Navbar.test.tsx
│       ├── pages/
│       │   ├── Login.test.tsx
│       │   └── Dashboard.test.tsx
│       └── contexts/
│           └── AuthContext.test.tsx
```

**Sample Test File:**
```typescript
// src/__tests__/pages/Login.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Login from '../pages/Login';
import { AuthProvider } from '../contexts/AuthContext';

const renderLogin = () => {
  return render(
    <BrowserRouter>
      <AuthProvider>
        <Login />
      </AuthProvider>
    </BrowserRouter>
  );
};

describe('Login Page', () => {
  it('renders login form', () => {
    renderLogin();
    
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('shows error for invalid credentials', async () => {
    renderLogin();
    
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: 'invalid@example.com' }
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'wrongpassword' }
    });
    
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    
    await waitFor(() => {
      expect(screen.getByText(/invalid email or password/i)).toBeInTheDocument();
    });
  });
});
```

### Integration Testing

#### API Integration Tests
```typescript
// Test complete flows with database
describe('Registration Flow Integration', () => {
  it('should complete full registration and verification flow', async () => {
    // 1. Register user
    const registerResponse = await request(app)
      .post('/api/auth/register')
      .send(validUserData);
    
    // 2. Extract verification token from database
    const user = await User.findOne({ email: validUserData.email });
    const token = user.emailVerificationToken;
    
    // 3. Verify email
    const verifyResponse = await request(app)
      .post('/api/auth/verify-email')
      .send({ token });
    
    expect(verifyResponse.body.success).toBe(true);
    
    // 4. Check user status
    const updatedUser = await User.findById(user._id);
    expect(updatedUser.emailVerified).toBe(true);
  });
});
```

### Security Testing

#### 1. Authentication Tests
```typescript
describe('Authentication Security', () => {
  it('should reject requests without token', async () => {
    await request(app)
      .get('/api/voting/candidates')
      .expect(401);
  });

  it('should reject expired tokens', async () => {
    const expiredToken = jwt.sign(
      { userId: 'test' }, 
      JWT_SECRET, 
      { expiresIn: '-1h' }
    );
    
    await request(app)
      .get('/api/voting/candidates')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });
});
```

#### 2. Rate Limiting Tests
```typescript
describe('Rate Limiting', () => {
  it('should block after max login attempts', async () => {
    const invalidLogin = {
      email: 'test@example.com',
      password: 'wrong'
    };

    // Make maximum allowed attempts
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/auth/login')
        .send(invalidLogin)
        .expect(401);
    }

    // Next attempt should be rate limited
    await request(app)
      .post('/api/auth/login')
      .send(invalidLogin)
      .expect(429);
  });
});
```

#### 3. Input Validation Tests
```typescript
describe('Input Validation', () => {
  it('should reject SQL injection attempts', async () => {
    const maliciousInput = {
      email: "'; DROP TABLE users; --",
      password: 'password'
    };

    await request(app)
      .post('/api/auth/login')
      .send(maliciousInput)
      .expect(400);
  });

  it('should sanitize XSS attempts', async () => {
    const xssInput = {
      firstName: '<script>alert("xss")</script>',
      lastName: 'User',
      email: 'test@example.com',
      // ... other fields
    };

    const response = await request(app)
      .post('/api/auth/register')
      .send(xssInput)
      .expect(201);

    const user = await User.findOne({ email: 'test@example.com' });
    expect(user.firstName).not.toContain('<script>');
  });
});
```

#### 4. Biometric Upload Tests
```typescript
describe('Biometric Upload Security', () => {
  it('should reject non-image files', async () => {
    const token = await loginAsUser();
    
    await request(app)
      .post('/api/auth/retina/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('biometricImage', Buffer.from('malicious content'), 'malware.exe')
      .expect(400);
  });

  it('should reject oversized files', async () => {
    const token = await loginAsUser();
    const largeBuffer = Buffer.alloc(6 * 1024 * 1024); // 6MB
    
    await request(app)
      .post('/api/auth/retina/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('biometricImage', largeBuffer, 'large.jpg')
      .expect(413); // Payload too large
  });

  it('should require authentication for biometric upload', async () => {
    await request(app)
      .post('/api/auth/retina/upload')
      .attach('biometricImage', validImageBuffer, 'eye.jpg')
      .expect(401);
  });

  it('should prevent duplicate pending submissions', async () => {
    const token = await loginAsUser();
    
    // First upload should succeed
    await request(app)
      .post('/api/auth/retina/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('biometricImage', validImageBuffer, 'eye1.jpg')
      .expect(201);
    
    // Second upload should be rejected
    await request(app)
      .post('/api/auth/retina/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('biometricImage', validImageBuffer, 'eye2.jpg')
      .expect(400);
  });
});

describe('Admin Biometric Management', () => {
  it('should require admin role for biometric approval', async () => {
    const userToken = await loginAsUser();
    const submissionId = await createTestSubmission();
    
    await request(app)
      .post(`/api/admin/biometric/submission/${submissionId}/approve`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ comments: 'Approved' })
      .expect(403);
  });

  it('should update user biometric status on approval', async () => {
    const adminToken = await loginAsAdmin();
    const { userId, submissionId } = await createTestSubmission();
    
    await request(app)
      .post(`/api/admin/biometric/submission/${submissionId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comments: 'Quality verified' })
      .expect(200);
    
    // Check submission status
    const submission = await BiometricSubmission.findById(submissionId);
    expect(submission.status).toBe('approved');
    
    // Check user can now vote
    const user = await User.findById(userId);
    expect(user.retinaScanVerified).toBe(true);
  });
});
```

## 🚀 Deployment Guide

### Environment Setup

#### Production Environment Variables
```bash
# Database - Use MongoDB Atlas in production
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/voting-system?retryWrites=true&w=majority

# JWT Secret - Generate strong random string
JWT_SECRET=your-production-jwt-secret-256-bits-minimum

# Email Service - Use transactional email service
EMAIL_HOST=smtp.sendgrid.net
EMAIL_PORT=587
EMAIL_USER=apikey
EMAIL_PASS=your-sendgrid-api-key

# SMS Service - Twilio production credentials
TWILIO_ACCOUNT_SID=your-production-account-sid
TWILIO_AUTH_TOKEN=your-production-auth-token
TWILIO_PHONE_NUMBER=your-verified-twilio-number

# Server Configuration
PORT=5000
NODE_ENV=production
CORS_ORIGIN=https://yourdomain.com,https://www.yourdomain.com

# Security
BCRYPT_ROUNDS=14
TOKEN_EXPIRY_HOURS=8
VERIFICATION_TOKEN_EXPIRY_MINUTES=10

# Vote encryption key - Generate random 256-bit key
VOTE_ENCRYPTION_KEY=your-vote-encryption-key

# Biometric Configuration
REQUIRE_BIOMETRIC_VERIFICATION=true
BIOMETRIC_UPLOAD_PATH=/app/uploads/biometric
MAX_BIOMETRIC_FILE_SIZE=5242880  # 5MB in bytes
ALLOWED_IMAGE_TYPES=image/jpeg,image/jpg,image/png
```

#### Docker Deployment

**Dockerfile (Backend):**
```dockerfile
# server/Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm ci --only=production

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Create directories for file uploads
RUN mkdir -p uploads/biometric

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S voting -u 1001

# Set correct permissions for upload directory
RUN chown -R voting:nodejs uploads
RUN chmod -R 755 uploads

USER voting

EXPOSE 5000

CMD ["node", "dist/index.js"]
```

**Dockerfile (Frontend):**
```dockerfile
# client/Dockerfile
FROM node:18-alpine as builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

**docker-compose.yml:**
```yaml
version: '3.8'

services:
  mongodb:
    image: mongo:6
    environment:
      MONGO_INITDB_ROOT_USERNAME: admin
      MONGO_INITDB_ROOT_PASSWORD: secure_password
    volumes:
      - mongodb_data:/data/db
    ports:
      - "27017:27017"

  backend:
    build: ./server
    environment:
      - MONGODB_URI=mongodb://admin:secure_password@mongodb:27017/voting-system?authSource=admin
      - JWT_SECRET=${JWT_SECRET}
      - NODE_ENV=production
    volumes:
      - biometric_uploads:/app/uploads/biometric
    ports:
      - "5000:5000"
    depends_on:
      - mongodb

  frontend:
    build: ./client
    ports:
      - "80:80"
    depends_on:
      - backend

volumes:
  mongodb_data:
  biometric_uploads:
```

#### Cloud Deployment (AWS)

**Using AWS ECS with RDS:**
```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  backend:
    image: your-registry/voting-backend:latest
    environment:
      - MONGODB_URI=${MONGODB_URI}  # MongoDB Atlas
      - JWT_SECRET=${JWT_SECRET}
      - NODE_ENV=production
    ports:
      - "5000:5000"

  frontend:
    image: your-registry/voting-frontend:latest
    ports:
      - "80:80"
```

### Security Hardening for Production

#### 1. HTTPS Configuration
```nginx
# nginx.conf for frontend
server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    
    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    
    location / {
        root /usr/share/nginx/html;
        try_files $uri $uri/ /index.html;
    }
    
    location /api {
        proxy_pass http://backend:5000;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Host $host;
    }
}
```

#### 2. Database Security
```typescript
// Connection with SSL and authentication
const MONGODB_URI = `mongodb+srv://${username}:${password}@${cluster}/${database}?ssl=true&authSource=admin`;

await mongoose.connect(MONGODB_URI, {
  ssl: true,
  sslValidate: true,
  sslCA: fs.readFileSync('/path/to/ca-cert.pem'),
});
```

#### 3. API Security
```typescript
// In production, enhance security middleware
if (process.env.NODE_ENV === 'production') {
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'none'"],
        frameSrc: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    }
  }));
}
```

## 🐛 Troubleshooting

### Common Issues and Solutions

#### 1. Database Connection Issues

**Problem**: `MongooseError: Operation users.findOne() buffering timed out`

**Solutions:**
```bash
# Check MongoDB connection string
echo $MONGODB_URI

# Test connection manually
mongo "mongodb://localhost:27017/voting-system"

# For Atlas, check IP whitelist and credentials
```

**Code Fix:**
```typescript
// Add connection timeout and retry logic
await mongoose.connect(MONGODB_URI, {
  serverSelectionTimeoutMS: 10000,
  maxPoolSize: 10,
  retryWrites: true,
  retryReads: true
});
```

#### 2. JWT Token Issues

**Problem**: `JsonWebTokenError: invalid token`

**Debug Steps:**
```typescript
// Add debug logging
console.log('Token:', token);
console.log('Secret:', JWT_SECRET.substring(0, 10) + '...');

// Verify token manually
try {
  const decoded = jwt.verify(token, JWT_SECRET);
  console.log('Decoded token:', decoded);
} catch (error) {
  console.log('Token verification failed:', error.message);
}
```

**Common Fixes:**
- Ensure JWT_SECRET is consistent across restarts
- Check token expiration time
- Verify Bearer prefix in Authorization header

#### 3. Email/SMS Not Sending

**Problem**: Email verification emails not being received

**Debug Steps:**
```typescript
// In emailService.ts, add detailed logging
try {
  const info = await this.transporter.sendMail(mailOptions);
  console.log('Email sent successfully:', info.messageId);
  console.log('Preview URL:', nodemailer.getTestMessageUrl(info));
} catch (error) {
  console.error('Email error details:', {
    message: error.message,
    code: error.code,
    response: error.response
  });
}
```

**Solutions:**
- Check email service credentials
- Verify SMTP settings
- Check spam folder
- Use test email service (Ethereal) for development

#### 4. CORS Issues

**Problem**: `Access-Control-Allow-Origin` errors

**Debug:**
```typescript
// Log CORS requests
app.use((req, res, next) => {
  console.log('Origin:', req.headers.origin);
  console.log('Method:', req.method);
  console.log('Headers:', req.headers);
  next();
});
```

**Fix:**
```typescript
// Update CORS configuration
const corsOptions = {
  origin: [
    'http://localhost:3000',
    'https://yourdomain.com',
    'https://www.yourdomain.com'
  ],
  credentials: true,
  optionsSuccessStatus: 200
};
```

#### 5. Rate Limiting Too Aggressive

**Problem**: Legitimate users getting blocked

**Solution:**
```typescript
// Adjust rate limits or implement user-specific limits
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10, // Increased from 5
  skip: (req) => {
    // Skip rate limiting for verified users
    return req.user && req.user.isVerified;
  },
  keyGenerator: (req) => {
    // Use user ID for authenticated requests
    return req.user ? req.user.userId : req.ip;
  }
});
```

#### 6. Biometric Upload Issues

**Problem**: Users can't upload biometric images

**Debug Steps:**
```typescript
// Check file upload directory permissions
const fs = require('fs');
const uploadsDir = path.join(process.cwd(), 'uploads', 'biometric');

try {
  await fs.access(uploadsDir, fs.constants.W_OK);
  console.log('Upload directory is writable');
} catch (error) {
  console.error('Upload directory not writable:', error);
}

// Log multer errors
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    console.error('Multer error:', {
      code: error.code,
      message: error.message,
      field: error.field
    });
    return res.status(400).json({
      success: false,
      message: `File upload error: ${error.message}`
    });
  }
  next(error);
});
```

**Common Solutions:**
- Ensure upload directory exists and is writable
- Check file size limits in environment variables
- Verify allowed file types configuration
- Ensure sufficient disk space

**Problem**: Biometric images not being processed

**Debug Steps:**
```typescript
// Test image processing
const sharp = require('sharp');
const testImagePath = '/path/to/test/image.jpg';

try {
  const metadata = await sharp(testImagePath).metadata();
  console.log('Image metadata:', metadata);
  
  const processedBuffer = await sharp(testImagePath)
    .resize(512, 512)
    .greyscale()
    .jpeg({ quality: 90 })
    .toBuffer();
    
  console.log('Image processed successfully, size:', processedBuffer.length);
} catch (error) {
  console.error('Image processing failed:', error);
}
```

#### 7. Admin Can't Access Biometric Images

**Problem**: Image preview not loading for admins

**Debug Steps:**
```typescript
// Check file exists
const imagePath = submission.imagePath;
try {
  await fs.access(imagePath, fs.constants.R_OK);
  console.log('Image file exists and is readable');
} catch (error) {
  console.error('Image file issue:', error);
}

// Test direct file serving
app.get('/test-image/:id', async (req, res) => {
  try {
    const submission = await BiometricSubmission.findById(req.params.id);
    const buffer = await fs.readFile(submission.imagePath);
    res.set('Content-Type', submission.mimeType);
    res.send(buffer);
  } catch (error) {
    console.error('File serve error:', error);
    res.status(500).json({ error: error.message });
  }
});
```

**Solutions:**
- Verify admin authentication middleware
- Check file path resolution
- Ensure proper MIME type headers
- Test with different browsers (CORS issues)

### Performance Optimization

#### 1. Database Optimization
```typescript
// Add database indexes for common queries
userSchema.index({ email: 1, isActive: 1 });
userSchema.index({ phone: 1, phoneVerified: 1 });
voteSchema.index({ voterId: 1, position: 1 }, { unique: true });
candidateSchema.index({ position: 1, isActive: 1 });

// Use aggregation for complex queries
const results = await Candidate.aggregate([
  { $match: { isActive: true } },
  { $group: { _id: '$position', candidates: { $push: '$$ROOT' } } }
]);
```

#### 2. API Performance
```typescript
// Implement response caching for static data
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 600 }); // 10 minutes

export const getCandidates = async (req: Request, res: Response) => {
  const cacheKey = 'candidates';
  let candidates = cache.get(cacheKey);
  
  if (!candidates) {
    candidates = await Candidate.find({ isActive: true });
    cache.set(cacheKey, candidates);
  }
  
  res.json({ success: true, data: { candidates } });
};
```

#### 3. Frontend Performance
```typescript
// Implement lazy loading for components
const Vote = React.lazy(() => import('./pages/Vote'));
const Results = React.lazy(() => import('./pages/Results'));

// Use React.memo for expensive components
const Dashboard = React.memo(() => {
  // Component implementation
});

// Implement proper dependency arrays in useEffect
useEffect(() => {
  fetchUserData();
}, [userId]); // Only re-run when userId changes
```

### Monitoring and Logging

#### 1. Application Monitoring
```typescript
// Add health check endpoints
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// Add performance monitoring
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (duration > 1000) { // Log slow requests
      console.warn(`Slow request: ${req.method} ${req.path} - ${duration}ms`);
    }
  });
  
  next();
});
```

#### 2. Error Tracking
```typescript
// Implement structured error logging
interface ErrorLog {
  timestamp: string;
  level: 'error' | 'warn' | 'info';
  message: string;
  stack?: string;
  userId?: string;
  path?: string;
  ip?: string;
}

const logError = (error: Error, req?: Request) => {
  const errorLog: ErrorLog = {
    timestamp: new Date().toISOString(),
    level: 'error',
    message: error.message,
    stack: error.stack,
    userId: req?.user?.userId,
    path: req?.path,
    ip: req?.ip
  };
  
  console.error(JSON.stringify(errorLog));
  
  // In production, send to external service
  // await sendToLogService(errorLog);
};
```

This developer guide provides comprehensive information for understanding, modifying, and extending the secure voting system. It covers architecture details, security implementations, testing strategies, and troubleshooting guides to help developers work effectively with the codebase.
