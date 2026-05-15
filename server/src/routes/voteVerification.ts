import { Router } from 'express';
import {
  startVoteVerification,
  verifyEmailOTP,
  verifySMSOTP,
  verifyRetinaForVoting,
  getVerificationStatus,
  resendOTPs
} from '../controllers/voteVerificationController.js';
import { 
  authenticate, 
  requireVerification, 
  requireVotingEligibility
} from '../middleware/auth.js';
import { upload } from '../controllers/retinaController.js';
import { 
  votingLimiter, 
  requestSizeLimiter,
  auditLogger 
} from '../middleware/security.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/vote-verification/start
 * @desc    Start vote verification session (generates email and SMS OTPs)
 * @access  Private (requires verification and voting eligibility)
 */
router.post('/start',
  votingLimiter,
  requestSizeLimiter(1024), // 1KB limit
  auditLogger,
  requireVerification,
  requireVotingEligibility,
  startVoteVerification
);

/**
 * @route   POST /api/vote-verification/verify-email
 * @desc    Verify email OTP for voting
 * @access  Private
 * @body    { sessionId, otp }
 */
router.post('/verify-email',
  votingLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  verifyEmailOTP
);

/**
 * @route   POST /api/vote-verification/verify-sms
 * @desc    Verify SMS OTP for voting
 * @access  Private
 * @body    { sessionId, otp }
 */
router.post('/verify-sms',
  votingLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  verifySMSOTP
);

/**
 * @route   POST /api/vote-verification/verify-retina
 * @desc    Verify retina scan for voting (requires retina image upload)
 * @access  Private
 * @body    FormData with sessionId and retinaImage file
 */
router.post('/verify-retina',
  votingLimiter,
  requestSizeLimiter(5 * 1024 * 1024), // 5MB for retina image
  auditLogger,
  upload.single('retinaImage'),
  verifyRetinaForVoting
);

/**
 * @route   GET /api/vote-verification/status
 * @desc    Get current verification session status
 * @access  Private
 */
router.get('/status',
  getVerificationStatus
);

/**
 * @route   POST /api/vote-verification/resend
 * @desc    Resend OTP codes
 * @access  Private
 * @body    { sessionId, type: 'email' | 'sms' | 'both' }
 */
router.post('/resend',
  votingLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  resendOTPs
);

// Health check for vote verification service
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Vote verification service is running',
    timestamp: new Date().toISOString(),
    features: {
      email_otp: 'active',
      sms_otp: 'active',
      retina_verification: 'active',
      session_management: 'active'
    }
  });
});

export default router;
