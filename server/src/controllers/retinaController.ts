import { Request, Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import User from "../models/User.js";
import BiometricSubmission from "../models/BiometricSubmission.js";
import retinaScanService from "../services/retinaScanService.js";
import { AuthRequest } from "../middleware/auth.js";
import { imageFileSchema } from "../utils/validation.js";

// Ensure uploads directory exists
const uploadsDir = path.join(process.cwd(), "uploads", "biometric");

// Configure multer for file uploads with disk storage
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    try {
      await fs.mkdir(uploadsDir, { recursive: true });
      cb(null, uploadsDir);
    } catch (error) {
      cb(error as Error, uploadsDir);
    }
  },
  filename: (req, file, cb) => {
    const userId = (req as AuthRequest).user?.userId || "unknown";
    const timestamp = Date.now();
    const randomHex = crypto.randomBytes(8).toString("hex");
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `biometric_${userId}_${timestamp}_${randomHex}${ext}`);
  },
});

const fileFilter = (
  req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  // Validate file type only (size will be checked by multer limits)
  const allowedMimeTypes = ["image/jpeg", "image/jpg", "image/png"];

  if (!allowedMimeTypes.includes(file.mimetype)) {
    cb(new Error("Invalid file format. Only JPEG and PNG images are allowed."));
    return;
  }

  cb(null, true);
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 1, // Only one file at a time
  },
});

/**
 * Upload biometric image for admin review and approval
 * POST /api/auth/retina/upload
 */
export const uploadBiometricImage = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({
        success: false,
        message: "Biometric image is required",
      });
      return;
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    // Check if user is eligible for biometric submission
    if (!user.emailVerified || !user.phoneVerified) {
      res.status(400).json({
        success: false,
        message:
          "Email and phone verification required before biometric submission",
      });
      return;
    }

    // Check for existing pending submission
    const existingPending = await BiometricSubmission.findOne({
      userId: req.user.userId,
      status: "pending",
    });

    if (existingPending) {
      // Clean up the newly uploaded file since we have a pending submission
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error("Failed to clean up uploaded file:", unlinkError);
      }

      res.status(400).json({
        success: false,
        message:
          "You already have a pending biometric submission. Please wait for admin review.",
        data: {
          submissionId: existingPending._id,
          submittedAt: existingPending.submittedAt,
          status: existingPending.status,
        },
      });
      return;
    }

    // Check if user already has approved biometric
    const existingApproved = await BiometricSubmission.findOne({
      userId: req.user.userId,
      status: "approved",
    });

    if (existingApproved) {
      // Clean up the newly uploaded file
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error("Failed to clean up uploaded file:", unlinkError);
      }

      res.status(400).json({
        success: false,
        message:
          "You already have an approved biometric. Contact admin if you need to resubmit.",
        data: {
          submissionId: existingApproved._id,
          approvedAt: existingApproved.reviewedAt,
          status: existingApproved.status,
        },
      });
      return;
    }

    // Read the uploaded file for analysis
    const imageBuffer = await fs.readFile(req.file.path);

    // Analyze the image quality (but don't store biometric hash yet)
    const analysisResult = await retinaScanService.analyzeRetinaImage(
      imageBuffer
    );

    console.log("Creating BiometricSubmission record...");
    console.log("Analysis result:", {
      quality: analysisResult.quality,
      confidence: analysisResult.confidence,
      isValid: analysisResult.isValid,
      errors: analysisResult.errors,
    });

    // Create submission record
    const submission = new BiometricSubmission({
      userId: req.user.userId,
      imagePath: req.file.path,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      qualityScore: analysisResult.quality,
      confidence: analysisResult.confidence,
      analysisErrors: analysisResult.errors,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    await submission.save();

    res.status(201).json({
      success: true,
      message:
        "Biometric image uploaded successfully and is pending admin review.",
      data: {
        submissionId: submission._id,
        fileName: req.file.filename,
        submittedAt: submission.submittedAt,
        status: submission.status,
        quality: analysisResult.quality,
        confidence: analysisResult.confidence,
        isValidImage: analysisResult.isValid,
        errors: analysisResult.errors,
        nextSteps: [
          "Your biometric image will be reviewed by an administrator",
          "You will be notified once the review is complete",
          "Only after approval will you be able to use biometric verification for voting",
        ],
      },
    });
  } catch (error) {
    console.error("Biometric upload error:", error);

    // Clean up uploaded file on error
    if (req.file?.path) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error(
          "Failed to clean up uploaded file after error:",
          unlinkError
        );
      }
    }

    res.status(500).json({
      success: false,
      message: "Failed to upload biometric image",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Verify a retina scan against enrolled biometric data
 * POST /api/auth/retina/verify
 */
export const verifyRetinaScan = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({
        success: false,
        message: "Retina scan image is required",
      });
      return;
    }

    // Get user from database
    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    // Verification only happens during voting, not directly through this endpoint
    res.status(400).json({
      success: false,
      message:
        "Retina verification is only available during the voting process. Please proceed to voting to verify your retina scan.",
    });
  } catch (error) {
    console.error("Retina verification error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to verify retina scan",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Get biometric submission status
 * GET /api/auth/retina/status
 */
export const getBiometricStatus = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    // Get user from database
    const user = await User.findById(req.user.userId).select("-password");
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    // Get latest biometric submission
    const latestSubmission = await BiometricSubmission.findOne({
      userId: req.user.userId,
    }).sort({ submittedAt: -1 });

    // Get approved submission if exists
    const approvedSubmission = await BiometricSubmission.findOne({
      userId: req.user.userId,
      status: "approved",
    });

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
        },
        biometricStatus: {
          hasSubmission: !!latestSubmission,
          submissionStatus: latestSubmission?.status || null,
          submittedAt: latestSubmission?.submittedAt || null,
          reviewedAt: latestSubmission?.reviewedAt || null,
          canSubmit:
            user.emailVerified &&
            user.phoneVerified &&
            (!latestSubmission || latestSubmission.status === "rejected"),
          isApproved: !!approvedSubmission,
          canVote: !!approvedSubmission && user.isEligibleToVote,
        },
        submissionDetails: latestSubmission
          ? {
              id: latestSubmission._id,
              fileName: latestSubmission.originalName,
              status: latestSubmission.status,
              submittedAt: latestSubmission.submittedAt,
              reviewedAt: latestSubmission.reviewedAt,
              adminComments: latestSubmission.adminComments,
              rejectionReason: latestSubmission.rejectionReason,
              qualityScore: latestSubmission.qualityScore,
              confidence: latestSubmission.confidence,
              errors: latestSubmission.analysisErrors,
            }
          : null,
        verificationStatus: {
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          biometricApproved: !!approvedSubmission,
          isEligibleToVote: user.isEligibleToVote,
          hasVoted: user.hasVoted,
          votedAt: user.votedAt,
        },
        requirements: {
          forSubmission: [
            {
              requirement: "Email verification",
              completed: user.emailVerified,
              description: "Verify your email address",
            },
            {
              requirement: "Phone verification",
              completed: user.phoneVerified,
              description: "Verify your phone number",
            },
          ],
          forVoting: [
            {
              requirement: "Biometric approval",
              completed: !!approvedSubmission,
              description: "Submit biometric image and wait for admin approval",
            },
            {
              requirement: "Voting eligibility",
              completed: user.isEligibleToVote,
              description: "Wait for final admin approval to vote",
            },
          ],
        },
      },
    });
  } catch (error) {
    console.error("Get biometric status error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get biometric submission status",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Serve biometric image for admin review (authenticated route)
 * GET /api/admin/biometric/image/:submissionId
 */
export const serveBiometricImage = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    // Check if user is admin
    const admin = await User.findById(req.user.userId);
    if (!admin || (admin.role !== "admin" && admin.role !== "super_admin")) {
      res.status(403).json({
        success: false,
        message: "Admin access required",
      });
      return;
    }

    const { submissionId } = req.params;

    // Get submission
    const submission = await BiometricSubmission.findById(submissionId);
    if (!submission) {
      res.status(404).json({
        success: false,
        message: "Submission not found",
      });
      return;
    }

    // Check if file exists
    try {
      await fs.access(submission.imagePath);
    } catch (error) {
      res.status(404).json({
        success: false,
        message: "Image file not found",
      });
      return;
    }

    // Set appropriate headers
    res.set({
      "Content-Type": submission.mimeType,
      "Cache-Control": "private, no-cache, no-store, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
      "X-Content-Type-Options": "nosniff",
    });

    // Stream the file
    const imageBuffer = await fs.readFile(submission.imagePath);
    res.send(imageBuffer);
  } catch (error) {
    console.error("Serve biometric image error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to serve image",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Remove retina scan enrollment (for testing/re-enrollment)
 * DELETE /api/auth/retina/remove
 */
export const removeRetinaScan = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    // Get user from database
    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    // Check if user has voted (if so, don't allow removal for audit purposes)
    if (user.hasVoted) {
      res.status(400).json({
        success: false,
        message:
          "Cannot remove retina scan after voting for audit trail purposes",
      });
      return;
    }

    // Remove biometric data
    user.biometricHash = undefined;
    user.retinaScanVerified = false;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Retina scan removed successfully",
      data: {
        removedAt: new Date().toISOString(),
        verificationStatus: {
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          retinaScanVerified: user.retinaScanVerified,
          isFullyVerified:
            user.emailVerified && user.phoneVerified && user.retinaScanVerified,
        },
      },
    });
  } catch (error) {
    console.error("Remove retina scan error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove retina scan",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Get retina scan statistics (for admin/testing purposes)
 * GET /api/auth/retina/stats
 */
export const getRetinaStats = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    // Basic statistics
    const totalUsers = await User.countDocuments();
    const enrolledUsers = await User.countDocuments({
      retinaScanVerified: true,
    });
    const fullyVerifiedUsers = await User.countDocuments({
      emailVerified: true,
      phoneVerified: true,
      retinaScanVerified: true,
    });
    const eligibleVoters = await User.countDocuments({
      isEligibleToVote: true,
    });

    res.status(200).json({
      success: true,
      data: {
        statistics: {
          totalUsers,
          enrolledUsers,
          fullyVerifiedUsers,
          eligibleVoters,
          enrollmentRate:
            totalUsers > 0
              ? ((enrolledUsers / totalUsers) * 100).toFixed(2) + "%"
              : "0%",
          verificationRate:
            totalUsers > 0
              ? ((fullyVerifiedUsers / totalUsers) * 100).toFixed(2) + "%"
              : "0%",
        },
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Get retina stats error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get retina scan statistics",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
