import { Router } from 'express';
import {
  getCandidates,
  castVote,
  getVotingStatus,
  getElectionResults,
  verifyBiometricForVoting
} from '../controllers/votingController.js';
import { 
  authenticate, 
  requireVerification, 
  requireVotingEligibility,
  requireBiometricVerification 
} from '../middleware/auth.js';
import { 
  votingLimiter, 
  requestSizeLimiter,
  auditLogger 
} from '../middleware/security.js';

const router = Router();

// All voting routes require authentication
router.use(authenticate);

// Get candidates (requires verification)
router.get('/candidates', 
  requireVerification,
  getCandidates
);

// Get voting status for current user
router.get('/status',
  getVotingStatus
);

// Cast vote (requires full verification and eligibility)
router.post('/cast',
  votingLimiter,
  requestSizeLimiter(2048), // 2KB limit for vote casting
  auditLogger,
  requireVerification,
  requireVotingEligibility,
  requireBiometricVerification, // Enable biometric verification
  castVote
);

// Get election results (for demonstration - in real elections, this would be restricted)
router.get('/results',
  getElectionResults
);

// Biometric verification status - use /api/auth/retina/* endpoints for actual verification
router.get('/biometric-status',
  votingLimiter,
  auditLogger,
  requireVerification,
  verifyBiometricForVoting
);

// Voting service health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Voting service is running',
    timestamp: new Date().toISOString(),
    features: {
      candidates: 'active',
      voting: 'active',
      results: 'active',
      biometric: 'planned'
    }
  });
});

export default router;
