import { Response } from "express";
import crypto from "crypto";
import User from "../models/User.js";
import Candidate from "../models/Candidate.js";
import Vote from "../models/Vote.js";
import VoteVerification from "../models/VoteVerification.js";
import BiometricSubmission from "../models/BiometricSubmission.js";
import { voteSchema } from "../utils/validation.js";
import { AuthRequest } from "../middleware/auth.js";
import smsService from "../services/smsService.js";

// Utility function to hash voter ID for anonymity
const hashVoterId = (
  userId: string,
  salt: string = "voting-system-salt"
): string => {
  return crypto
    .createHash("sha256")
    .update(userId + salt)
    .digest("hex");
};

// Utility function to encrypt vote data
const encryptVote = (
  voteData: string,
  key: string = process.env.VOTE_ENCRYPTION_KEY || "default-key"
): string => {
  // Convert key to 32 bytes for AES-256
  const encryptionKey = crypto.createHash("sha256").update(key).digest();

  // Initialization vector (IV) - random 16 bytes
  const iv = crypto.randomBytes(16);

  // Create cipher using AES-256-CBC
  const cipher = crypto.createCipheriv("aes-256-cbc", encryptionKey, iv);

  // Encrypt the data
  let encrypted = cipher.update(voteData, "utf8", "hex");
  encrypted += cipher.final("hex");

  // Return IV + encrypted data (to allow decryption later)
  return iv.toString("hex") + ":" + encrypted;
};

export const getCandidates = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    // Get all active candidates
    const candidates = await Candidate.find({ isActive: true })
      .select("-votesReceived") // Don't show vote counts during voting
      .sort({ position: 1, name: 1 });

    // Group candidates by position
    const candidatesByPosition = candidates.reduce((acc, candidate) => {
      if (!acc[candidate.position]) {
        acc[candidate.position] = [];
      }
      acc[candidate.position].push({
        id: candidate._id,
        name: candidate.name,
        party: candidate.party,
        position: candidate.position,
        description: candidate.description,
        imageUrl: candidate.imageUrl,
      });
      return acc;
    }, {} as Record<string, any[]>);

    res.json({
      success: true,
      data: {
        candidates: candidatesByPosition,
        positions: Object.keys(candidatesByPosition).sort(),
      },
    });
  } catch (error) {
    console.error("Get candidates error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve candidates",
    });
  }
};

export const castVote = async (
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

    // Validate request data
    const { candidateId, position } = req.body;

    if (!candidateId || !position) {
      res.status(400).json({
        success: false,
        message: "Candidate ID and position are required",
      });
      return;
    }

    // Parse and validate vote data
    const validatedData = voteSchema.parse({ candidateId, position });

    // Get user details
    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    // Check if user is eligible to vote
    if (!user.isEligibleToVote) {
      res.status(403).json({
        success: false,
        message:
          "You are not eligible to vote. Please wait for admin approval.",
      });
      return;
    }

    // Check if user has an approved biometric submission
    const approvedBiometric = await BiometricSubmission.findOne({
      userId: req.user.userId,
      status: "approved",
    });

    if (!approvedBiometric) {
      res.status(403).json({
        success: false,
        message:
          "Biometric verification required. Please upload and get approval for your biometric image before voting.",
        nextSteps: [
          "Upload a clear biometric image (eye/retina scan)",
          "Wait for admin approval of your biometric submission",
          "Return to vote once your biometric is approved",
        ],
      });
      return;
    }

    // Verify candidate exists and is active
    const candidate = await Candidate.findOne({
      _id: candidateId,
      isActive: true,
      position: position,
    });

    if (!candidate) {
      res.status(404).json({
        success: false,
        message: "Candidate not found or not active",
      });
      return;
    }

    // Check if user has already voted for this position
    const hashedVoterId = hashVoterId((user._id as any).toString());
    const existingVote = await Vote.findOne({
      voterId: hashedVoterId,
      position: position,
    });

    if (existingVote) {
      res.status(409).json({
        success: false,
        message: `You have already voted for the ${position} position`,
      });
      return;
    }

    // Prepare vote data for encryption
    const voteData = JSON.stringify({
      candidateId: candidateId,
      candidateName: candidate.name,
      position: position,
      timestamp: new Date().toISOString(),
      verificationMethod: user.retinaScanVerified
        ? "email_phone_biometric"
        : "email_phone",
    });

    // Encrypt the vote
    const encryptedVote = encryptVote(voteData);

    // Create the vote record
    const vote = new Vote({
      voterId: hashedVoterId,
      candidateId: candidateId,
      position: position,
      encryptedVote: encryptedVote,
      verificationMethod: user.retinaScanVerified
        ? "email_phone_biometric"
        : "email_phone",
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"],
    });

    // Save the vote (no transactions for development - standalone MongoDB)
    try {
      const savedVote = await vote.save();

      // Increment candidate vote count
      const updatedCandidate = await Candidate.findByIdAndUpdate(
        candidateId,
        { $inc: { votesReceived: 1 } },
        { new: true }
      );

      // Mark user as having voted and reset biometric verification (requires verification each vote)
      const updatedUser = await User.findByIdAndUpdate(
        user._id,
        {
          hasVoted: true,
          votedAt: new Date(),
          retinaScanVerified: false,
        },
        { new: true }
      );

      // Send confirmation SMS
      try {
        await smsService.sendVoteConfirmation(user.phone, user.firstName);
      } catch (smsError) {
        console.error("Failed to send vote confirmation SMS:", smsError);
        // Don't fail the vote if SMS fails
      }

      res.json({
        success: true,
        message: "Vote cast successfully",
        data: {
          voteConfirmation: {
            position: position,
            candidateName: candidate.name,
            timestamp: vote.timestamp,
            voteId: (vote._id as any).toString().substring(0, 8) + "...", // Partial ID for confirmation
          },
        },
      });
    } catch (saveError) {
      console.error("Vote save error:", saveError);
      throw saveError;
    }
  } catch (error) {
    console.error("Cast vote error:", error);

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
      message: "Failed to cast vote",
    });
  }
};

export const getVotingStatus = async (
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

    // Get all available positions
    const positions = await Candidate.distinct("position", { isActive: true });

    // Check which positions the user has voted for
    const hashedVoterId = hashVoterId((user._id as any).toString());
    const userVotes = await Vote.find({ voterId: hashedVoterId }).select(
      "position timestamp"
    );

    const votedPositions = userVotes.map((vote) => ({
      position: vote.position,
      votedAt: vote.timestamp,
    }));

    const remainingPositions = positions.filter(
      (position) => !votedPositions.some((vote) => vote.position === position)
    );

    res.json({
      success: true,
      data: {
        votingStatus: {
          hasVoted: user.hasVoted,
          votedAt: user.votedAt,
          isEligibleToVote: user.isEligibleToVote,
          verificationStatus: {
            emailVerified: user.emailVerified,
            phoneVerified: user.phoneVerified,
            retinaScanVerified: user.retinaScanVerified,
            isFullyVerified: user.emailVerified && user.phoneVerified,
          },
        },
        positions: {
          total: positions.length,
          voted: votedPositions,
          remaining: remainingPositions,
        },
      },
    });
  } catch (error) {
    console.error("Get voting status error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get voting status",
    });
  }
};

export const getElectionResults = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    // Note: In a real election, results would only be available after voting closes
    // This is for demonstration purposes

    const results = await Candidate.find({ isActive: true })
      .select("name party position votesReceived")
      .sort({ position: 1, votesReceived: -1 });

    // Group results by position
    const resultsByPosition = results.reduce((acc, candidate) => {
      if (!acc[candidate.position]) {
        acc[candidate.position] = [];
      }
      acc[candidate.position].push({
        candidateId: candidate._id,
        name: candidate.name,
        party: candidate.party,
        votes: candidate.votesReceived,
      });
      return acc;
    }, {} as Record<string, any[]>);

    // Calculate total votes
    const totalVotes = await Vote.countDocuments();
    const totalEligibleVoters = await User.countDocuments({
      isEligibleToVote: true,
    });
    const voterTurnout =
      totalEligibleVoters > 0 ? (totalVotes / totalEligibleVoters) * 100 : 0;

    res.json({
      success: true,
      data: {
        results: resultsByPosition,
        statistics: {
          totalVotes,
          totalEligibleVoters,
          voterTurnout: Math.round(voterTurnout * 100) / 100,
          positions: Object.keys(resultsByPosition).length,
        },
        lastUpdated: new Date(),
      },
    });
  } catch (error) {
    console.error("Get election results error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get election results",
    });
  }
};

// Biometric verification status for voting - checks for approved submissions
export const verifyBiometricForVoting = async (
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

    // Check for approved biometric submission
    const approvedSubmission = await BiometricSubmission.findOne({
      userId: req.user.userId,
      status: "approved",
    });

    // Check for pending submission
    const pendingSubmission = await BiometricSubmission.findOne({
      userId: req.user.userId,
      status: "pending",
    });

    // Check for rejected submission
    const rejectedSubmission = await BiometricSubmission.findOne({
      userId: req.user.userId,
      status: "rejected",
    }).sort({ submittedAt: -1 }); // Get most recent rejection

    const biometricRequired = true; // Always require biometric for voting in this system
    const hasApprovedBiometric = !!approvedSubmission;
    const canVote = user.isEligibleToVote && hasApprovedBiometric;

    let status = "not_submitted";
    let message = "Please upload a biometric image for verification.";
    let nextSteps: string[] = [];

    if (approvedSubmission) {
      status = "approved";
      message = "Biometric verification approved. You can proceed to vote.";
      nextSteps = ["Proceed to cast your vote"];
    } else if (pendingSubmission) {
      status = "pending";
      message =
        "Your biometric submission is being reviewed by administrators.";
      nextSteps = ["Wait for admin review of your biometric submission"];
    } else if (rejectedSubmission) {
      status = "rejected";
      message = `Your biometric submission was rejected: ${
        rejectedSubmission.rejectionReason || "Quality issues detected"
      }. Please resubmit.`;
      nextSteps = [
        "Review the rejection reason",
        "Upload a new, higher quality biometric image",
        "Ensure proper lighting and focus",
      ];
    } else {
      nextSteps = [
        "Upload a clear biometric image (eye/retina scan)",
        "Wait for admin approval",
        "Complete voting eligibility requirements",
      ];
    }

    res.json({
      success: true,
      message: "Biometric verification status retrieved",
      data: {
        biometricStatus: {
          required: biometricRequired,
          status: status,
          hasApprovedSubmission: hasApprovedBiometric,
          hasPendingSubmission: !!pendingSubmission,
          hasRejectedSubmission: !!rejectedSubmission,
          canProceedToVoting: canVote,
          isEligibleToVote: user.isEligibleToVote,
        },
        submissionDetails: {
          approved: approvedSubmission
            ? {
                submittedAt: approvedSubmission.submittedAt,
                reviewedAt: approvedSubmission.reviewedAt,
                adminComments: approvedSubmission.adminComments,
              }
            : null,
          pending: pendingSubmission
            ? {
                submittedAt: pendingSubmission.submittedAt,
                fileName: pendingSubmission.originalName,
              }
            : null,
          rejected: rejectedSubmission
            ? {
                submittedAt: rejectedSubmission.submittedAt,
                reviewedAt: rejectedSubmission.reviewedAt,
                reason: rejectedSubmission.rejectionReason,
                adminComments: rejectedSubmission.adminComments,
              }
            : null,
        },
        instructions: {
          message: message,
          nextSteps: nextSteps,
          endpoints: {
            upload: "/api/auth/retina/upload",
            status: "/api/auth/retina/status",
            verify: "/api/auth/retina/verify",
          },
        },
      },
    });
  } catch (error) {
    console.error("Biometric verification error:", error);
    res.status(500).json({
      success: false,
      message: "Biometric verification service error",
    });
  }
};
