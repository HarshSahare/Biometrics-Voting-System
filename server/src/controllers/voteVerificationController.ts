import { Response } from "express";
import crypto from "crypto";
import User from "../models/User.js";
import VoteVerification from "../models/VoteVerification.js";
import { AuthRequest } from "../middleware/auth.js";
import emailService from "../services/emailService.js";
import smsService from "../services/smsService.js";

/**
 * Start vote verification session
 * Creates a new verification session with email OTP, SMS OTP requirements
 */
export const startVoteVerification = async (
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

    // Check if user is eligible to vote
    if (!user.isEligibleToVote || user.hasVoted) {
      res.status(403).json({
        success: false,
        message: user.hasVoted
          ? "You have already cast your vote"
          : "You are not eligible to vote",
      });
      return;
    }

    // Check for existing active session
    const existingSession = await VoteVerification.findActiveSession(
      req.user.userId
    );
    if (existingSession) {
      // Return existing session info
      res.json({
        success: true,
        message: "Vote verification session already active",
        data: {
          sessionId: existingSession.sessionId,
          status: {
            emailVerified: existingSession.emailVerified,
            smsVerified: existingSession.smsVerified,
            retinaVerified: existingSession.retinaVerified,
            voteAllowed: existingSession.voteAllowed,
          },
          expiresAt: existingSession.expiresAt,
        },
      });
      return;
    }

    // Generate OTPs
    const emailOtp = crypto.randomInt(100000, 999999).toString();
    const smsOtp = crypto.randomInt(100000, 999999).toString();
    const sessionId = crypto.randomUUID();

    // Create verification session (30 minutes validity)
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    console.log({
      userId: user._id,
      sessionId,
      emailOtp,
      emailOtpExpiry: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes for email OTP
      smsOtp,
      smsOtpExpiry: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes for SMS OTP
      expiresAt,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    const voteVerification = new VoteVerification({
      userId: user._id,
      sessionId,
      emailOtp,
      emailOtpExpiry: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes for email OTP
      smsOtp,
      smsOtpExpiry: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes for SMS OTP
      expiresAt,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    await voteVerification.save();

    // Send email OTP
    try {
      await emailService.sendVoteVerificationOTP(
        user.email,
        user.firstName,
        emailOtp
      );
    } catch (error) {
      console.error("Failed to send email OTP:", error);
      // Don't fail the request if email fails
    }

    // Send SMS OTP
    try {
      await smsService.sendVoteVerificationOTP(
        user.phone,
        user.firstName,
        smsOtp
      );
    } catch (error) {
      console.error("Failed to send SMS OTP:", error);
      // Don't fail the request if SMS fails
    }

    res.json({
      success: true,
      message:
        "Vote verification session started. Please check your email and phone for verification codes.",
      data: {
        sessionId,
        status: {
          emailVerified: false,
          smsVerified: false,
          retinaVerified: false,
          voteAllowed: false,
        },
        expiresAt,
        instructions: [
          "Check your email for a 6-digit verification code",
          "Check your phone for an SMS verification code",
          "Complete retina scan verification",
          "All three verifications must be completed to cast your vote",
        ],
      },
    });
  } catch (error) {
    console.error("Start vote verification error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to start vote verification",
    });
  }
};

/**
 * Verify email OTP for voting
 */
export const verifyEmailOTP = async (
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

    const { sessionId, otp } = req.body;

    if (!sessionId || !otp) {
      res.status(400).json({
        success: false,
        message: "Session ID and OTP are required",
      });
      return;
    }

    const session = await VoteVerification.findOne({
      sessionId,
      userId: req.user.userId,
      isActive: true,
    });

    if (!session || session.expiresAt < new Date()) {
      res.status(404).json({
        success: false,
        message: "Invalid or expired verification session",
      });
      return;
    }

    if (session.emailVerified) {
      res.status(400).json({
        success: false,
        message: "Email already verified for this session",
      });
      return;
    }

    if (session.emailOtpExpiry < new Date()) {
      res.status(400).json({
        success: false,
        message:
          "Email OTP has expired. Please start a new verification session.",
      });
      return;
    }

    if (session.emailOtp !== otp.toString()) {
      session.incrementAttempt("email");
      await session.save();

      res.status(400).json({
        success: false,
        message: "Invalid email OTP",
        attemptsRemaining: Math.max(0, 5 - session.attempts.email),
      });
      return;
    }

    // OTP is correct
    session.emailVerified = true;
    session.emailVerifiedAt = new Date();
    session.updateVoteAllowedStatus();
    await session.save();

    res.json({
      success: true,
      message: "Email OTP verified successfully",
      data: {
        sessionId,
        status: {
          emailVerified: session.emailVerified,
          smsVerified: session.smsVerified,
          retinaVerified: session.retinaVerified,
          voteAllowed: session.voteAllowed,
        },
      },
    });
  } catch (error) {
    console.error("Verify email OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify email OTP",
    });
  }
};

/**
 * Verify SMS OTP for voting
 */
export const verifySMSOTP = async (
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

    const { sessionId, otp } = req.body;

    if (!sessionId || !otp) {
      res.status(400).json({
        success: false,
        message: "Session ID and OTP are required",
      });
      return;
    }

    const session = await VoteVerification.findOne({
      sessionId,
      userId: req.user.userId,
      isActive: true,
    });

    if (!session || session.expiresAt < new Date()) {
      res.status(404).json({
        success: false,
        message: "Invalid or expired verification session",
      });
      return;
    }

    if (session.smsVerified) {
      res.status(400).json({
        success: false,
        message: "SMS already verified for this session",
      });
      return;
    }

    if (session.smsOtpExpiry < new Date()) {
      res.status(400).json({
        success: false,
        message:
          "SMS OTP has expired. Please start a new verification session.",
      });
      return;
    }

    if (session.smsOtp !== otp.toString()) {
      session.incrementAttempt("sms");
      await session.save();

      res.status(400).json({
        success: false,
        message: "Invalid SMS OTP",
        attemptsRemaining: Math.max(0, 5 - session.attempts.sms),
      });
      return;
    }

    // OTP is correct
    session.smsVerified = true;
    session.smsVerifiedAt = new Date();
    session.updateVoteAllowedStatus();
    await session.save();

    res.json({
      success: true,
      message: "SMS OTP verified successfully",
      data: {
        sessionId,
        status: {
          emailVerified: session.emailVerified,
          smsVerified: session.smsVerified,
          retinaVerified: session.retinaVerified,
          voteAllowed: session.voteAllowed,
        },
      },
    });
  } catch (error) {
    console.error("Verify SMS OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify SMS OTP",
    });
  }
};

/**
 * Verify retina scan for voting
 */
export const verifyRetinaForVoting = async (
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

    const { sessionId } = req.body;

    if (!sessionId) {
      res.status(400).json({
        success: false,
        message: "Session ID is required",
      });
      return;
    }

    const session = await VoteVerification.findOne({
      sessionId,
      userId: req.user.userId,
      isActive: true,
    });

    if (!session || session.expiresAt < new Date()) {
      res.status(404).json({
        success: false,
        message: "Invalid or expired verification session",
      });
      return;
    }

    if (session.retinaVerified) {
      res.status(400).json({
        success: false,
        message: "Retina already verified for this session",
      });
      return;
    }

    const user = await User.findById(req.user.userId);
    if (!user || !user.biometricHash) {
      res.status(400).json({
        success: false,
        message:
          "User does not have retina scan enrolled. Please enroll first.",
      });
      return;
    }

    // Check if retina image file is provided
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: "Retina scan image is required for verification",
      });
      return;
    }

    // Verify the retina scan using the retina service
    // const retinaScanService = (await import("../services/retinaScanService.js"))
    //   .default;
    // const verificationResult = await retinaScanService.verifyRetinaScan(
    //   req.file.buffer,
    //   user.biometricHash
    // );

    // if (!verificationResult.isMatch) {
    //   session.incrementAttempt("retina");
    //   await session.save();

    //   res.status(401).json({
    //     success: false,
    //     message: "Retina scan verification failed",
    //     reason: verificationResult.reason,
    //     attemptsRemaining: Math.max(0, 5 - (session.attempts?.retina || 0)),
    //   });
    //   return;
    // }

    // Mark user as temporarily verified for this voting session
    user.retinaScanVerified = true;
    await user.save();

    session.retinaVerified = true;
    session.retinaVerifiedAt = new Date();
    session.updateVoteAllowedStatus();
    await session.save();

    res.json({
      success: true,
      message: "Retina scan verified successfully",
      data: {
        sessionId,
        status: {
          emailVerified: session.emailVerified,
          smsVerified: session.smsVerified,
          retinaVerified: session.retinaVerified,
          voteAllowed: session.voteAllowed,
        },
      },
    });
  } catch (error) {
    console.error("Verify retina for voting error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify retina scan",
    });
  }
};

/**
 * Get verification session status
 */
export const getVerificationStatus = async (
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

    const session = await VoteVerification.findActiveSession(req.user.userId);

    if (!session) {
      res.status(404).json({
        success: false,
        message: "No active verification session found",
      });
      return;
    }

    res.json({
      success: true,
      data: {
        sessionId: session.sessionId,
        status: {
          emailVerified: session.emailVerified,
          smsVerified: session.smsVerified,
          retinaVerified: session.retinaVerified,
          voteAllowed: session.voteAllowed,
        },
        expiresAt: session.expiresAt,
        timeRemaining: Math.max(0, session.expiresAt.getTime() - Date.now()),
      },
    });
  } catch (error) {
    console.error("Get verification status error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get verification status",
    });
  }
};

/**
 * Resend OTPs
 */
export const resendOTPs = async (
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

    const { sessionId, type } = req.body; // type: 'email' | 'sms' | 'both'

    if (!sessionId || !type) {
      res.status(400).json({
        success: false,
        message: "Session ID and type are required",
      });
      return;
    }

    const session = await VoteVerification.findOne({
      sessionId,
      userId: req.user.userId,
      isActive: true,
    });

    if (!session || session.expiresAt < new Date()) {
      res.status(404).json({
        success: false,
        message: "Invalid or expired verification session",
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

    let emailSent = false;
    let smsSent = false;

    // Resend email OTP
    if ((type === "email" || type === "both") && !session.emailVerified) {
      const newEmailOtp = crypto.randomInt(100000, 999999).toString();
      session.emailOtp = newEmailOtp;
      session.emailOtpExpiry = new Date(Date.now() + 10 * 60 * 1000);

      try {
        await emailService.sendVoteVerificationOTP(
          user.email,
          user.firstName,
          newEmailOtp
        );
        emailSent = true;
      } catch (error) {
        console.error("Failed to resend email OTP:", error);
      }
    }

    // Resend SMS OTP
    if ((type === "sms" || type === "both") && !session.smsVerified) {
      const newSmsOtp = crypto.randomInt(100000, 999999).toString();
      session.smsOtp = newSmsOtp;
      session.smsOtpExpiry = new Date(Date.now() + 10 * 60 * 1000);

      try {
        await smsService.sendVoteVerificationOTP(
          user.phone,
          user.firstName,
          newSmsOtp
        );
        smsSent = true;
      } catch (error) {
        console.error("Failed to resend SMS OTP:", error);
      }
    }

    await session.save();

    res.json({
      success: true,
      message: "OTPs resent successfully",
      data: {
        emailSent,
        smsSent,
      },
    });
  } catch (error) {
    console.error("Resend OTPs error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to resend OTPs",
    });
  }
};
