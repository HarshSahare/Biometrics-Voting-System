import { Router } from "express";
import {
  register,
  login,
  verifyEmail,
  requestPhoneVerification,
  verifyPhone,
  getUserProfile,
} from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";
import {
  authLimiter,
  registerLimiter,
  verificationLimiter,
  requestSizeLimiter,
} from "../middleware/security.js";

const router = Router();

// Public routes
router.post(
  "/register",
  registerLimiter,
  requestSizeLimiter(10 * 1024), // 10KB limit for registration
  register
);

router.post(
  "/login",
  authLimiter,
  requestSizeLimiter(1024), // 1KB limit for login
  login
);

router.post(
  "/verify-email",
  verificationLimiter,
  requestSizeLimiter(1024),
  verifyEmail
);

// Protected routes (require authentication)
router.post(
  "/request-phone-verification",
  verificationLimiter,
  authenticate,
  requestPhoneVerification
);

router.post(
  "/verify-phone",
  verificationLimiter,
  requestSizeLimiter(1024),
  authenticate,
  verifyPhone
);

router.get("/profile", authenticate, getUserProfile);

// Health check for auth service
router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "Authentication service is running",
    timestamp: new Date().toISOString(),
  });
});

export default router;
