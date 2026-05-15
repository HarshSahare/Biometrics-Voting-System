import jwt from 'jsonwebtoken';
import { IUser } from '../models/User.js';

interface JWTPayload {
  userId: string;
  email: string;
  isVerified: boolean;
  hasVoted: boolean;
  iat?: number;
  exp?: number;
}

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key';
const TOKEN_EXPIRY = process.env.TOKEN_EXPIRY_HOURS || '24';

export const generateToken = (user: IUser): string => {
  const payload: JWTPayload = {
    userId: (user._id as any).toString(),
    email: user.email,
    isVerified: user.emailVerified && user.phoneVerified,
    hasVoted: user.hasVoted
  };

  const token = jwt.sign(payload, JWT_SECRET, {
    expiresIn: `${TOKEN_EXPIRY}h`,
    issuer: 'voting-system',
    audience: 'voting-app'
  } as jwt.SignOptions);
  return token;
};

export const verifyToken = (token: string): JWTPayload | null => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'voting-system',
      audience: 'voting-app',
      clockTolerance: 300 // Allow 5 minutes clock skew
    }) as JWTPayload;
    
    return decoded;
  } catch (error) {
    console.error('JWT verification failed:', error);
    return null;
  }
};

export const generateRefreshToken = (user: IUser): string => {
  const payload = {
    userId: (user._id as any).toString(),
    type: 'refresh'
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: '7d',
    issuer: 'voting-system',
    audience: 'voting-app'
  } as jwt.SignOptions);
};

// Generate secure verification tokens
export const generateVerificationToken = (): string => {
  const payload = {
    type: 'verification',
    timestamp: Date.now()
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: `${process.env.VERIFICATION_TOKEN_EXPIRY_MINUTES || '15'}m`,
    issuer: 'voting-system'
  } as jwt.SignOptions);
};

export const verifyVerificationToken = (token: string): boolean => {
  try {
    jwt.verify(token, JWT_SECRET, {
      issuer: 'voting-system'
    });
    return true;
  } catch (error) {
    return false;
  }
};
