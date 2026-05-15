import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requestSizeLimiter } from '../middleware/security.js';
import {
  uploadBiometricImage,
  verifyRetinaScan,
  getBiometricStatus,
  removeRetinaScan,
  getRetinaStats,
  serveBiometricImage,
  upload
} from '../controllers/retinaController.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/auth/retina/upload
 * @desc    Upload biometric image for admin review and approval
 * @access  Private (requires email and phone verification)
 * @body    Form data with biometric image file
 */
router.post('/upload', requestSizeLimiter(5 * 1024 * 1024), upload.single('biometricImage'), uploadBiometricImage);

/**
 * @route   POST /api/auth/retina/verify
 * @desc    Verify a retina scan against enrolled biometric data (used during voting)
 * @access  Private (requires approved biometric submission)
 * @body    Form data with retina scan image file
 */
router.post('/verify', requestSizeLimiter(5 * 1024 * 1024), upload.single('retinaImage'), verifyRetinaScan);

/**
 * @route   GET /api/auth/retina/status
 * @desc    Get biometric submission status and requirements
 * @access  Private
 */
router.get('/status', getBiometricStatus);

/**
 * @route   DELETE /api/auth/retina/remove
 * @desc    Remove retina scan enrollment (for testing/re-enrollment)
 * @access  Private (not allowed after voting)
 */
router.delete('/remove', removeRetinaScan);

/**
 * @route   GET /api/auth/retina/stats
 * @desc    Get retina scan system statistics
 * @access  Private
 */
router.get('/stats', getRetinaStats);

export default router;
