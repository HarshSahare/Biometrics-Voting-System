import { Router } from 'express';
import {
  getUsersPendingApproval,
  approveUserForVoting,
  revokeVotingEligibility,
  getAllUsers,
  createParty,
  getAllParties,
  updateParty,
  createPosition,
  getAllPositions,
  updatePosition,
  createCandidate,
  updateCandidate,
  deleteCandidate,
  getDashboardStats,
  getAuditLogs,
  getPendingBiometricSubmissions,
  getAllBiometricSubmissions,
  getBiometricSubmissionDetails,
  approveBiometricSubmission,
  rejectBiometricSubmission,
  getBiometricImage
} from '../controllers/adminController.js';
import { 
  authenticate, 
  requireAdmin, 
  requireSuperAdmin 
} from '../middleware/auth.js';
import { 
  adminLimiter, 
  requestSizeLimiter,
  auditLogger 
} from '../middleware/security.js';

const router = Router();

// All admin routes require authentication and admin role
router.use(authenticate);
router.use(requireAdmin);

// Dashboard and Analytics
router.get('/dashboard/stats', getDashboardStats);
router.get('/audit-logs', getAuditLogs);

// User Management Routes
router.get('/users', getAllUsers);
router.get('/users/pending-approval', getUsersPendingApproval);

router.patch('/users/:userId/approve-voting',
  adminLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  approveUserForVoting
);

router.patch('/users/:userId/revoke-voting',
  adminLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  revokeVotingEligibility
);

// Biometric Submission Management Routes
router.get('/biometric/pending', getPendingBiometricSubmissions);
router.get('/biometric/submissions', getAllBiometricSubmissions);
router.get('/biometric/submission/:submissionId', getBiometricSubmissionDetails);

// Secure image serving for admin review
router.get('/biometric/image/:submissionId', getBiometricImage);

router.post('/biometric/submission/:submissionId/approve',
  adminLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  approveBiometricSubmission
);

router.post('/biometric/submission/:submissionId/reject',
  adminLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  rejectBiometricSubmission
);

// Party Management Routes
router.get('/parties', getAllParties);

router.post('/parties',
  adminLimiter,
  requestSizeLimiter(2048),
  auditLogger,
  createParty
);

router.patch('/parties/:partyId',
  adminLimiter,
  requestSizeLimiter(2048),
  auditLogger,
  updateParty
);

// Position Management Routes
router.get('/positions', getAllPositions);

router.post('/positions',
  adminLimiter,
  requestSizeLimiter(2048),
  auditLogger,
  createPosition
);

router.patch('/positions/:positionId',
  adminLimiter,
  requestSizeLimiter(2048),
  auditLogger,
  updatePosition
);

// Candidate Management Routes
router.post('/candidates',
  adminLimiter,
  requestSizeLimiter(5120), // 5KB for candidate data including images
  auditLogger,
  createCandidate
);

router.patch('/candidates/:candidateId',
  adminLimiter,
  requestSizeLimiter(5120),
  auditLogger,
  updateCandidate
);

// Super admin only - delete candidate (dangerous operation)
router.delete('/candidates/:candidateId',
  requireSuperAdmin,
  adminLimiter,
  requestSizeLimiter(1024),
  auditLogger,
  deleteCandidate
);

// Admin service health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Admin service is running',
    timestamp: new Date().toISOString(),
    features: {
      userManagement: 'active',
      partyManagement: 'active',
      positionManagement: 'active',
      candidateManagement: 'active',
      auditLogging: 'active',
      dashboard: 'active'
    }
  });
});

export default router;
