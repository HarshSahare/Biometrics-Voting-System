import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';

interface AuthRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: 'user' | 'admin' | 'super_admin';
    isVerified: boolean;
    hasVoted: boolean;
  };
}

// Basic authentication middleware
export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ 
        success: false, 
        message: 'Access token is required' 
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const decoded = verifyToken(token);

    if (!decoded) {
      res.status(401).json({ 
        success: false, 
        message: 'Invalid or expired token' 
      });
      return;
    }
    
    // Verify user still exists and is active
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
     
      res.status(401).json({ 
        success: false, 
        message: 'User account not found or inactive' 
      });
      return;
    }

    // Attach user info to request
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: user.role,
      isVerified: user.emailVerified && user.phoneVerified,
      hasVoted: user.hasVoted
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal authentication error' 
    });
  }
};

// Middleware to ensure user is fully verified (email + phone)
export const requireVerification = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  if (!req.user?.isVerified) {
    res.status(403).json({
      success: false,
      message: 'Account verification required. Please verify your email and phone number.',
      verification_status: {
        email_verified: false,
        phone_verified: false
      }
    });
    return;
  }
  next();
};

// Middleware to ensure user is eligible to vote
export const requireVotingEligibility = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
      return;
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
      return;
    }

    if (!user.isEligibleToVote) {
      res.status(403).json({
        success: false,
        message: 'Your account is not yet approved for voting. Please wait for administrative approval.'
      });
      return;
    }

    if (user.hasVoted) {
      res.status(403).json({
        success: false,
        message: 'You have already cast your vote in this election.'
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Voting eligibility check error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal error checking voting eligibility' 
    });
  }
};

// Future: Middleware for biometric verification
export const requireBiometricVerification = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
      return;
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
      return;
    }

    // Check if biometric verification is enabled in the system
    const biometricRequired = process.env.REQUIRE_BIOMETRIC_VERIFICATION === 'true';
    
    if (biometricRequired && !user.retinaScanVerified) {
      res.status(403).json({
        success: false,
        message: 'Biometric verification (retina scan) is required for voting. Please verify your retina scan first.',
        biometric_status: {
          retina_scan_verified: user.retinaScanVerified,
          biometric_required: true,
          retina_enrolled: !!user.biometricHash,
          verification_endpoint: '/api/auth/retina/verify'
        }
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Biometric verification check error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal error checking biometric verification' 
    });
  }
};

// Admin middleware
export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
      return;
    }

    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
      res.status(403).json({
        success: false,
        message: 'Administrative privileges required.'
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Admin authorization error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal authorization error' 
    });
  }
};

// Super admin middleware (for critical operations)
export const requireSuperAdmin = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
      return;
    }

    if (req.user.role !== 'super_admin') {
      res.status(403).json({
        success: false,
        message: 'Super administrator privileges required.'
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Super admin authorization error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal authorization error' 
    });
  }
};

export { AuthRequest };
