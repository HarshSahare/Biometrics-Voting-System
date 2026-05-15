import { Request, Response } from "express";
// import { v4 as uuidv4 } from 'uuid'; // Using crypto.randomUUID instead
import crypto from "crypto";
import User from "../models/User.js";
import BiometricSubmission from "../models/BiometricSubmission.js";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  verifyPhoneSchema,
} from "../utils/validation.js";
import {
  generateToken,
  generateVerificationToken,
  verifyVerificationToken,
} from "../utils/jwt.js";
import emailService from "../services/emailService.js";
import smsService from "../services/smsService.js";
import { AuthRequest } from "../middleware/auth.js";

// Store verification codes temporarily (in production, use Redis)
const phoneVerificationCodes = new Map<
  string,
  { code: string; expires: Date; phone: string }
>();

// Clean up expired codes periodically
setInterval(() => {
  const now = new Date();
  for (const [key, value] of phoneVerificationCodes.entries()) {
    if (value.expires < now) {
      phoneVerificationCodes.delete(key);
    }
  }
}, 5 * 60 * 1000); // Clean up every 5 minutes

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    // Validate request data
    const validatedData = registerSchema.parse(req.body);

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        { email: validatedData.email },
        { phone: validatedData.phone },
        { nationalId: validatedData.nationalId },
      ],
    });

    if (existingUser) {
      res.status(409).json({
        success: false,
        message:
          "User already exists with this email, phone number, or national ID",
      });
      return;
    }

    // Generate email verification token
    const emailVerificationToken = generateVerificationToken();
    console.log(
      `Generated token for ${validatedData.email} : http://localhost:3000/verify-email?token=${emailVerificationToken}`
    );
    const emailVerificationExpires = new Date();
    emailVerificationExpires.setMinutes(
      emailVerificationExpires.getMinutes() +
        parseInt(process.env.VERIFICATION_TOKEN_EXPIRY_MINUTES || "15")
    );

    // Create new user
    const user = new User({
      ...validatedData,
      emailVerificationToken,
      emailVerificationExpires,
    });

    await user.save();

    // Send verification email
    try {
      await emailService.sendVerificationEmail(
        user.email,
        emailVerificationToken,
        user.firstName
      );
    } catch (emailError) {
      console.error("Failed to send verification email:", emailError);
      // Don't fail registration if email fails, but log it
    }

    res.status(201).json({
      success: true,
      message:
        "Registration successful. Please check your email for verification instructions.",
      data: {
        userId: user._id,
        email: user.email,
        phone: user.phone,
        verificationStatus: {
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          isEligibleToVote: user.isEligibleToVote,
        },
      },
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (error instanceof Error && "errors" in error) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Internal server error during registration",
    });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    // Validate request data
    const { email, password } = loginSchema.parse(req.body);

    // Find user by email
    const user = await User.findOne({ email, isActive: true });
    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
      return;
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
      return;
    }

    // Generate JWT token
    const token = generateToken(user);

    res.json({
      success: true,
      message: "Login successful",
      data: {
        token,
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          verificationStatus: {
            emailVerified: user.emailVerified,
            phoneVerified: user.phoneVerified,
            retinaScanVerified: user.retinaScanVerified,
            isFullyVerified: user.emailVerified && user.phoneVerified,
            isEligibleToVote: user.isEligibleToVote,
            hasVoted: user.hasVoted,
          },
        },
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    if (error instanceof Error && "errors" in error) {
      res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error,
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Internal server error during login",
    });
  }
};

export const verifyEmail = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { token } = verifyEmailSchema.parse(req.body);

    // Verify token format
    if (!verifyVerificationToken(token)) {
      res.status(400).json({
        success: false,
        message: "Invalid or expired verification token",
      });
      return;
    }

    // Find user with this verification token
    const user = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      res.status(400).json({
        success: false,
        message: "Invalid or expired verification token",
      });
      return;
    }

    // Mark email as verified
    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    // Send welcome email
    try {
      await emailService.sendWelcomeEmail(user.email, user.firstName);
    } catch (emailError) {
      console.error("Failed to send welcome email:", emailError);
    }

    res.json({
      success: true,
      message: "Email verified successfully",
      data: {
        verificationStatus: {
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          isFullyVerified: user.emailVerified && user.phoneVerified,
        },
      },
    });
  } catch (error) {
    console.error("Email verification error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during email verification",
    });
  }
};

export const requestPhoneVerification = async (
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

    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    if (user.phoneVerified) {
      res.status(400).json({
        success: false,
        message: "Phone number is already verified",
      });
      return;
    }

    // Generate and store verification code
    const code = await smsService.sendVerificationCode(
      user.phone,
      user.firstName
    );
    const verificationKey = `${user._id}_${user.phone}`;
    const expiryTime = new Date();
    expiryTime.setMinutes(expiryTime.getMinutes() + 15);

    phoneVerificationCodes.set(verificationKey, {
      code,
      expires: expiryTime,
      phone: user.phone,
    });

    res.json({
      success: true,
      message: "Verification code sent to your phone number",
      data: {
        phone: user.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2"), // Mask middle digits
        expiresIn: "15 minutes",
      },
    });
  } catch (error) {
    console.error("Phone verification request error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to send verification code",
    });
  }
};

export const verifyPhone = async (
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
    console.log(req.body);
    const { code } = verifyPhoneSchema.parse(req.body);

    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    if (user.phoneVerified) {
      res.status(400).json({
        success: false,
        message: "Phone number is already verified",
      });
      return;
    }

    // Check verification code
    const verificationKey = `${user._id}_${user.phone}`;
    const storedVerification = phoneVerificationCodes.get(verificationKey);

    if (!storedVerification) {
      res.status(400).json({
        success: false,
        message: "No verification code found. Please request a new code.",
      });
      return;
    }

    if (storedVerification.expires < new Date()) {
      phoneVerificationCodes.delete(verificationKey);
      res.status(400).json({
        success: false,
        message: "Verification code has expired. Please request a new code.",
      });
      return;
    }

    if (storedVerification.code !== code) {
      res.status(400).json({
        success: false,
        message: "Invalid verification code",
      });
      return;
    }

    // Mark phone as verified
    user.phoneVerified = true;
    await user.save();

    // Clean up verification code
    phoneVerificationCodes.delete(verificationKey);

    // Send welcome SMS
    try {
      await smsService.sendWelcomeSMS(user.phone, user.firstName);
    } catch (smsError) {
      console.error("Failed to send welcome SMS:", smsError);
    }

    res.json({
      success: true,
      message: "Phone number verified successfully",
      data: {
        verificationStatus: {
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          isFullyVerified: user.emailVerified && user.phoneVerified,
          isEligibleToVote: user.isEligibleToVote,
        },
      },
    });
  } catch (error) {
    console.error("Phone verification error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during phone verification",
    });
  }
};

export const getUserProfile = async (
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

    const user = await User.findById(req.user.userId).select("-password");
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    const biometricSubmission = await BiometricSubmission.findOne({
      userId: user._id,
    }).sort({ submittedAt: -1 });

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          dateOfBirth: user.dateOfBirth,
          nationalId: user.nationalId,
          registeredAt: user.registeredAt,
          verificationStatus: {
            emailVerified: user.emailVerified,
            phoneVerified: user.phoneVerified,
            retinaScanVerified: user.retinaScanVerified,
            isFullyVerified: user.emailVerified && user.phoneVerified,
            isEligibleToVote: user.isEligibleToVote,
            hasVoted: user.hasVoted,
            votedAt: user.votedAt,
          },
          biometricStatus: {
            hasSubmission: !!biometricSubmission,
            submissionStatus: biometricSubmission?.status || null,
            submittedAt: biometricSubmission?.submittedAt || null,
            reviewedAt: biometricSubmission?.reviewedAt || null,
            canSubmit:
              user.emailVerified &&
              user.phoneVerified &&
              !user.retinaScanVerified,
            isApproved: biometricSubmission?.status === "approved",
            canVote: user.isEligibleToVote && user.retinaScanVerified,
          },
        },
      },
    });
  } catch (error) {
    console.error("Get user profile error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
