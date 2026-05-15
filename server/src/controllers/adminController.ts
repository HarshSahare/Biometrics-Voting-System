import { Response } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Candidate from "../models/Candidate.js";
import Party from "../models/Party.js";
import Position from "../models/Position.js";
import AuditLog from "../models/AuditLog.js";
import Vote from "../models/Vote.js";
import BiometricSubmission from "../models/BiometricSubmission.js";
import retinaScanService from "../services/retinaScanService.js";
import { AuthRequest } from "../middleware/auth.js";
import emailService from "../services/emailService.js";
import fs from "fs/promises";

// Utility function to log admin actions
const logAdminAction = async (
  adminId: string,
  action: string,
  target: {
    type: "User" | "Candidate" | "Party" | "Position";
    id: string;
    details?: any;
  },
  details: { before?: any; after?: any; reason?: string },
  req: AuthRequest
) => {
  try {
    const auditLog = new AuditLog({
      adminId,
      action,
      target,
      details,
      ipAddress: req.ip || "unknown",
      userAgent: req.headers["user-agent"] || "unknown",
    });
    await auditLog.save();
  } catch (error) {
    console.error("Failed to log admin action:", error);
  }
};

/**
 * Serve biometric image for admin review
 * GET /api/admin/biometric/image/:submissionId
 */
export const getBiometricImage = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { submissionId } = req.params;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    const submission = await BiometricSubmission.findById(submissionId);
    if (!submission) {
      res
        .status(404)
        .json({ success: false, message: "Biometric submission not found" });
      return;
    }

    try {
      // Check if file exists
      console.log("Attempting to read file:", submission.imagePath);
      const imageBuffer = await fs.readFile(submission.imagePath);
      console.log("File read successfully, size:", imageBuffer.length, "bytes");

      // Set appropriate content type
      const contentType = submission.mimeType || "image/jpeg";

      res.set({
        "Content-Type": contentType,
        "Content-Length": imageBuffer.length.toString(),
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      });

      res.send(imageBuffer);
      console.log("Image sent successfully to admin");
    } catch (fileError) {
      console.error("Error reading biometric image file:", fileError);
      console.error("File path attempted:", submission.imagePath);
      res.status(404).json({
        success: false,
        message: "Biometric image file not found",
      });
    }
  } catch (error) {
    console.error("Get biometric image error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve biometric image",
    });
  }
};

// User Management
export const getUsersPendingApproval = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const pendingUsers = await User.find({
      isEligibleToVote: false,
      emailVerified: true,
      phoneVerified: true,
      isActive: true,
      role: "user",
    })
      .select(
        "-password -emailVerificationToken -phoneVerificationToken -biometricHash"
      )
      .sort({ registeredAt: -1 })
      .limit(100);

    // Enhance users with biometric submission data
    const usersWithBiometric = await Promise.all(
      pendingUsers.map(async (user, index) => {
        const biometricSubmission = await BiometricSubmission.findOne({
          userId: user._id,
        }).sort({ submittedAt: -1 });

        return {
          ...user.toObject(),
          biometricSubmission: biometricSubmission
            ? {
                _id: biometricSubmission._id,
                status: biometricSubmission.status,
                fileName: biometricSubmission.fileName,
                submittedAt: biometricSubmission.submittedAt,
                reviewedAt: biometricSubmission.reviewedAt,
              }
            : null,
        };
      })
    );

    const usersWithBiometricCount = usersWithBiometric.filter(
      (u) => u.biometricSubmission
    ).length;

    res.json({
      success: true,
      data: {
        users: usersWithBiometric,
        count: usersWithBiometric.length,
      },
    });
  } catch (error) {
    console.error("Get pending users error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve pending users",
    });
  }
};

export const approveUserForVoting = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    if (user.isEligibleToVote) {
      res.status(400).json({
        success: false,
        message: "User is already approved for voting",
      });
      return;
    }

    if (!user.emailVerified || !user.phoneVerified) {
      res.status(400).json({
        success: false,
        message:
          "User must complete email and phone verification before approval",
      });
      return;
    }

    // Check for approved biometric submission
    const approvedBiometricSubmission = await BiometricSubmission.findOne({
      userId: user._id,
      status: "approved",
    });

    if (!approvedBiometricSubmission) {
      res.status(400).json({
        success: false,
        message:
          "User must have an approved biometric submission before voting approval",
      });
      return;
    }

    const beforeState = { isEligibleToVote: user.isEligibleToVote };

    user.isEligibleToVote = true;
    await user.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "USER_APPROVED_FOR_VOTING",
      {
        type: "User",
        id: userId,
        details: {
          userEmail: user.email,
          userName: `${user.firstName} ${user.lastName}`,
        },
      },
      { before: beforeState, after: { isEligibleToVote: true }, reason },
      req
    );

    // Send approval notification email
    try {
      await emailService.sendVotingApprovalEmail(user.email, user.firstName);
    } catch (emailError) {
      console.error("Failed to send approval email:", emailError);
    }

    res.json({
      success: true,
      message: "User approved for voting successfully",
      data: {
        userId: user._id,
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
        approvedAt: new Date(),
      },
    });
  } catch (error) {
    console.error("Approve user error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to approve user for voting",
    });
  }
};

export const revokeVotingEligibility = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    if (!reason) {
      res.status(400).json({
        success: false,
        message: "Reason is required for revoking voting eligibility",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    if (!user.isEligibleToVote) {
      res.status(400).json({
        success: false,
        message: "User is not currently eligible to vote",
      });
      return;
    }

    const beforeState = { isEligibleToVote: user.isEligibleToVote };

    user.isEligibleToVote = false;
    await user.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "VOTING_ELIGIBILITY_REVOKED",
      {
        type: "User",
        id: userId,
        details: {
          userEmail: user.email,
          userName: `${user.firstName} ${user.lastName}`,
        },
      },
      { before: beforeState, after: { isEligibleToVote: false }, reason },
      req
    );

    res.json({
      success: true,
      message: "Voting eligibility revoked successfully",
      data: {
        userId: user._id,
        email: user.email,
        name: `${user.firstName} ${user.lastName}`,
        revokedAt: new Date(),
      },
    });
  } catch (error) {
    console.error("Revoke voting eligibility error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to revoke voting eligibility",
    });
  }
};

export const getAllUsers = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const users = await User.find({ role: { $ne: "super_admin" } })
      .select(
        "-password -emailVerificationToken -phoneVerificationToken -biometricHash"
      )
      .sort({ registeredAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments({ role: { $ne: "super_admin" } });

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("Get all users error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve users",
    });
  }
};

// Party Management
export const createParty = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { name, abbreviation, description, color, logoUrl } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    if (!name || !abbreviation || !description) {
      res.status(400).json({
        success: false,
        message: "Name, abbreviation, and description are required",
      });
      return;
    }

    const existingParty = await Party.findOne({
      $or: [{ name }, { abbreviation: abbreviation.toUpperCase() }],
    });

    if (existingParty) {
      res.status(409).json({
        success: false,
        message: "Party with this name or abbreviation already exists",
      });
      return;
    }

    const party = new Party({
      name,
      abbreviation: abbreviation.toUpperCase(),
      description,
      color: color || "#3B82F6",
      logoUrl,
      createdBy: req.user.userId,
    });

    await party.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "PARTY_CREATED",
      {
        type: "Party",
        id: (party._id as any).toString(),
        details: { name, abbreviation },
      },
      { after: { name, abbreviation, description, color } },
      req
    );

    res.status(201).json({
      success: true,
      message: "Party created successfully",
      data: { party },
    });
  } catch (error) {
    console.error("Create party error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create party",
    });
  }
};

export const getAllParties = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const parties = await Party.find()
      .populate("createdBy", "firstName lastName email")
      .sort({ name: 1 });

    res.json({
      success: true,
      data: { parties },
    });
  } catch (error) {
    console.error("Get parties error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve parties",
    });
  }
};

export const updateParty = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { partyId } = req.params;
    const { name, abbreviation, description, color, logoUrl, isActive } =
      req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    const party = await Party.findById(partyId);
    if (!party) {
      res.status(404).json({ success: false, message: "Party not found" });
      return;
    }

    const beforeState = {
      name: party.name,
      abbreviation: party.abbreviation,
      description: party.description,
      color: party.color,
      logoUrl: party.logoUrl,
      isActive: party.isActive,
    };

    if (name) party.name = name;
    if (abbreviation) party.abbreviation = abbreviation.toUpperCase();
    if (description) party.description = description;
    if (color) party.color = color;
    if (logoUrl !== undefined) party.logoUrl = logoUrl;
    if (typeof isActive === "boolean") party.isActive = isActive;

    await party.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "PARTY_UPDATED",
      {
        type: "Party",
        id: partyId,
        details: { name: party.name, abbreviation: party.abbreviation },
      },
      { before: beforeState, after: req.body },
      req
    );

    res.json({
      success: true,
      message: "Party updated successfully",
      data: { party },
    });
  } catch (error) {
    console.error("Update party error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update party",
    });
  }
};

// Position Management
export const createPosition = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { title, description, level, category, maxCandidates, votingOrder } =
      req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    if (!title || !description) {
      res.status(400).json({
        success: false,
        message: "Title and description are required",
      });
      return;
    }

    const existingPosition = await Position.findOne({ title });
    if (existingPosition) {
      res.status(409).json({
        success: false,
        message: "Position with this title already exists",
      });
      return;
    }

    // Auto-assign voting order if not provided
    let finalVotingOrder = votingOrder;
    if (!finalVotingOrder) {
      const maxOrder = await Position.findOne(
        { isActive: true },
        {},
        { sort: { votingOrder: -1 } }
      );
      finalVotingOrder = maxOrder ? maxOrder.votingOrder + 1 : 1;
    }

    const position = new Position({
      title,
      description,
      level: level || "local",
      category: category || "other",
      maxCandidates: maxCandidates || 10,
      votingOrder: finalVotingOrder,
      createdBy: req.user.userId,
    });

    await position.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "POSITION_CREATED",
      {
        type: "Position",
        id: (position._id as any).toString(),
        details: { title, level, category },
      },
      {
        after: {
          title,
          description,
          level,
          category,
          votingOrder: finalVotingOrder,
        },
      },
      req
    );

    res.status(201).json({
      success: true,
      message: "Position created successfully",
      data: { position },
    });
  } catch (error) {
    console.error("Create position error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create position",
    });
  }
};

export const getAllPositions = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const positions = await Position.find()
      .populate("createdBy", "firstName lastName email")
      .sort({ votingOrder: 1 });

    res.json({
      success: true,
      data: { positions },
    });
  } catch (error) {
    console.error("Get positions error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve positions",
    });
  }
};

export const updatePosition = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { positionId } = req.params;
    const {
      title,
      description,
      level,
      category,
      maxCandidates,
      votingOrder,
      isActive,
    } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    const position = await Position.findById(positionId);
    if (!position) {
      res.status(404).json({ success: false, message: "Position not found" });
      return;
    }

    const beforeState = {
      title: position.title,
      description: position.description,
      level: position.level,
      category: position.category,
      maxCandidates: position.maxCandidates,
      votingOrder: position.votingOrder,
      isActive: position.isActive,
    };

    if (title) position.title = title;
    if (description) position.description = description;
    if (level) position.level = level;
    if (category) position.category = category;
    if (maxCandidates) position.maxCandidates = maxCandidates;
    if (votingOrder) position.votingOrder = votingOrder;
    if (typeof isActive === "boolean") position.isActive = isActive;

    await position.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "POSITION_UPDATED",
      {
        type: "Position",
        id: positionId,
        details: { title: position.title, level: position.level },
      },
      { before: beforeState, after: req.body },
      req
    );

    res.json({
      success: true,
      message: "Position updated successfully",
      data: { position },
    });
  } catch (error) {
    console.error("Update position error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update position",
    });
  }
};

// Candidate Management
export const createCandidate = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { name, party, position, description, imageUrl } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    if (!name || !party || !position || !description) {
      res.status(400).json({
        success: false,
        message: "Name, party, position, and description are required",
      });
      return;
    }

    // Verify party exists
    const partyExists = await Party.findOne({ name: party, isActive: true });
    if (!partyExists) {
      res.status(400).json({
        success: false,
        message: "Specified party does not exist or is inactive",
      });
      return;
    }

    // Verify position exists
    const positionExists = await Position.findOne({
      title: position,
      isActive: true,
    });
    if (!positionExists) {
      res.status(400).json({
        success: false,
        message: "Specified position does not exist or is inactive",
      });
      return;
    }

    const candidate = new Candidate({
      name,
      party,
      position,
      description,
      imageUrl,
    });

    await candidate.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "CANDIDATE_CREATED",
      {
        type: "Candidate",
        id: (candidate._id as any).toString(),
        details: { name, party, position },
      },
      { after: { name, party, position, description } },
      req
    );

    res.status(201).json({
      success: true,
      message: "Candidate created successfully",
      data: { candidate },
    });
  } catch (error) {
    console.error("Create candidate error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create candidate",
    });
  }
};

export const updateCandidate = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { candidateId } = req.params;
    const { name, party, position, description, imageUrl, isActive } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    const candidate = await Candidate.findById(candidateId);
    if (!candidate) {
      res.status(404).json({ success: false, message: "Candidate not found" });
      return;
    }

    const beforeState = {
      name: candidate.name,
      party: candidate.party,
      position: candidate.position,
      description: candidate.description,
      imageUrl: candidate.imageUrl,
      isActive: candidate.isActive,
    };

    if (name) candidate.name = name;
    if (party) candidate.party = party;
    if (position) candidate.position = position;
    if (description) candidate.description = description;
    if (imageUrl !== undefined) candidate.imageUrl = imageUrl;
    if (typeof isActive === "boolean") candidate.isActive = isActive;

    await candidate.save();

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "CANDIDATE_UPDATED",
      {
        type: "Candidate",
        id: candidateId,
        details: { name: candidate.name, party: candidate.party },
      },
      { before: beforeState, after: req.body },
      req
    );

    res.json({
      success: true,
      message: "Candidate updated successfully",
      data: { candidate },
    });
  } catch (error) {
    console.error("Update candidate error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update candidate",
    });
  }
};

export const deleteCandidate = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { candidateId } = req.params;
    const { reason } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    if (!reason) {
      res.status(400).json({
        success: false,
        message: "Reason is required for deleting candidate",
      });
      return;
    }

    const candidate = await Candidate.findById(candidateId);
    if (!candidate) {
      res.status(404).json({ success: false, message: "Candidate not found" });
      return;
    }

    // Check if candidate has received votes
    const voteCount = await Vote.countDocuments({ candidateId });
    if (voteCount > 0) {
      res.status(400).json({
        success: false,
        message: `Cannot delete candidate who has received ${voteCount} votes. Consider marking as inactive instead.`,
      });
      return;
    }

    const beforeState = {
      name: candidate.name,
      party: candidate.party,
      position: candidate.position,
      description: candidate.description,
    };

    await Candidate.findByIdAndDelete(candidateId);

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "CANDIDATE_DELETED",
      {
        type: "Candidate",
        id: candidateId,
        details: { name: candidate.name, party: candidate.party },
      },
      { before: beforeState, reason },
      req
    );

    res.json({
      success: true,
      message: "Candidate deleted successfully",
    });
  } catch (error) {
    console.error("Delete candidate error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete candidate",
    });
  }
};

// Dashboard and Analytics
export const getDashboardStats = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const [
      totalUsers,
      verifiedUsers,
      eligibleVoters,
      usersWhoVoted,
      totalCandidates,
      totalParties,
      totalPositions,
      pendingApprovals,
      totalVotes,
    ] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({
        role: "user",
        emailVerified: true,
        phoneVerified: true,
      }),
      User.countDocuments({ role: "user", isEligibleToVote: true }),
      User.countDocuments({ role: "user", hasVoted: true }),
      Candidate.countDocuments({ isActive: true }),
      Party.countDocuments({ isActive: true }),
      Position.countDocuments({ isActive: true }),
      User.countDocuments({
        role: "user",
        isEligibleToVote: false,
        emailVerified: true,
        phoneVerified: true,
      }),
      Vote.countDocuments(),
    ]);

    const voterTurnout =
      eligibleVoters > 0 ? (usersWhoVoted / eligibleVoters) * 100 : 0;

    res.json({
      success: true,
      data: {
        users: {
          total: totalUsers,
          verified: verifiedUsers,
          eligible: eligibleVoters,
          voted: usersWhoVoted,
          pendingApproval: pendingApprovals,
        },
        election: {
          candidates: totalCandidates,
          parties: totalParties,
          positions: totalPositions,
          totalVotes,
          voterTurnout: Math.round(voterTurnout * 100) / 100,
        },
        lastUpdated: new Date(),
      },
    });
  } catch (error) {
    console.error("Get dashboard stats error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve dashboard statistics",
    });
  }
};

export const getAuditLogs = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const logs = await AuditLog.find()
      .populate("adminId", "firstName lastName email")
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await AuditLog.countDocuments();

    res.json({
      success: true,
      data: {
        logs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("Get audit logs error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve audit logs",
    });
  }
};

// Biometric Submission Management
/**
 * Get pending biometric submissions for admin review
 * GET /api/admin/biometric/pending
 */
export const getPendingBiometricSubmissions = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const submissions = await BiometricSubmission.find({ status: "pending" })
      .populate("userId", "firstName lastName email nationalId registeredAt")
      .sort({ submittedAt: 1 }) // Oldest first for fairness
      .skip(skip)
      .limit(limit);

    const total = await BiometricSubmission.countDocuments({
      status: "pending",
    });

    // Add image URLs for admin preview
    const submissionsWithImageUrls = submissions.map((submission) => {
      const user = submission.userId as any;
      return {
        ...submission.toObject(),
        imageUrl: `/api/admin/biometric/image/${submission._id}`,
        user: user
          ? {
              ...user,
              fullName: `${user.firstName} ${user.lastName}`,
            }
          : null,
      };
    });

    res.json({
      success: true,
      data: {
        submissions: submissionsWithImageUrls,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("Get pending biometric submissions error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve pending submissions",
    });
  }
};

/**
 * Get all biometric submissions with filtering
 * GET /api/admin/biometric/submissions
 */
export const getAllBiometricSubmissions = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const status = req.query.status as string;
    const skip = (page - 1) * limit;

    const filter: any = {};
    if (status && ["pending", "approved", "rejected"].includes(status)) {
      filter.status = status;
    }

    const submissions = await BiometricSubmission.find(filter)
      .populate("userId", "firstName lastName email nationalId registeredAt")
      .populate("reviewedBy", "firstName lastName email")
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await BiometricSubmission.countDocuments(filter);

    // Add image URLs for admin preview
    const submissionsWithImageUrls = submissions.map((submission) => {
      const user = submission.userId as any;
      const reviewer = submission.reviewedBy as any;
      return {
        ...submission.toObject(),
        imageUrl: `/api/admin/biometric/image/${submission._id}`,
        user: user
          ? {
              ...user,
              fullName: `${user.firstName} ${user.lastName}`,
            }
          : null,
        reviewer: reviewer
          ? {
              ...reviewer,
              fullName: `${reviewer.firstName} ${reviewer.lastName}`,
            }
          : null,
      };
    });

    res.json({
      success: true,
      data: {
        submissions: submissionsWithImageUrls,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
        statistics: {
          pending: await BiometricSubmission.countDocuments({
            status: "pending",
          }),
          approved: await BiometricSubmission.countDocuments({
            status: "approved",
          }),
          rejected: await BiometricSubmission.countDocuments({
            status: "rejected",
          }),
        },
      },
    });
  } catch (error) {
    console.error("Get all biometric submissions error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve submissions",
    });
  }
};

/**
 * Get single biometric submission details
 * GET /api/admin/biometric/submission/:submissionId
 */
export const getBiometricSubmissionDetails = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { submissionId } = req.params;

    const submission = await BiometricSubmission.findById(submissionId)
      .populate(
        "userId",
        "firstName lastName email phone nationalId registeredAt emailVerified phoneVerified isEligibleToVote hasVoted"
      )
      .populate("reviewedBy", "firstName lastName email");

    if (!submission) {
      res.status(404).json({
        success: false,
        message: "Submission not found",
      });
      return;
    }

    const submissionWithImageUrl = {
      ...submission.toObject(),
      imageUrl: `/api/admin/biometric/image/${submission._id}`,
      user: {
        ...submission.userId,
        fullName: `${(submission.userId as any).firstName} ${
          (submission.userId as any).lastName
        }`,
      },
      reviewer: submission.reviewedBy
        ? {
            ...submission.reviewedBy,
            fullName: `${(submission.reviewedBy as any).firstName} ${
              (submission.reviewedBy as any).lastName
            }`,
          }
        : null,
    };

    res.json({
      success: true,
      data: { submission: submissionWithImageUrl },
    });
  } catch (error) {
    console.error("Get biometric submission details error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve submission details",
    });
  }
};

/**
 * Approve biometric submission
 * POST /api/admin/biometric/submission/:submissionId/approve
 */
export const approveBiometricSubmission = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { submissionId } = req.params;
    const { comments } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    const submission = await BiometricSubmission.findById(
      submissionId
    ).populate("userId", "firstName lastName email");

    if (!submission) {
      res.status(404).json({ success: false, message: "Submission not found" });
      return;
    }

    if (!submission.canBeReviewed()) {
      res.status(400).json({
        success: false,
        message: "Submission cannot be reviewed (already processed)",
      });
      return;
    }

    const beforeState = {
      status: submission.status,
      reviewedBy: submission.reviewedBy,
      reviewedAt: submission.reviewedAt,
    };

    // Approve the submission
    submission.approve(req.user.userId, comments);
    await submission.save();

    // Get user and process biometric data
    const user = await User.findById(submission.userId);
    console.log("User:", user);

    if (user) {
      try {
        // Read and analyze the approved image to generate biometric hash
        const imageBuffer = await fs.readFile(submission.imagePath);
        const analysisResult = await retinaScanService.analyzeRetinaImage(
          imageBuffer
        );

        if (analysisResult.isValid) {
          user.biometricHash = analysisResult.biometricHash;
          console.log(user);
          user.retinaScanVerified = true;
          await user.save();
        }
      } catch (analysisError) {
        console.error(
          "Failed to process biometric data after approval:",
          analysisError
        );
        // Continue with approval even if analysis fails - admin has manually approved
      }

      // // Send approval notification email
      try {
        await emailService.sendBiometricApprovalEmail(
          user.email,
          user.firstName,
          "approved"
        );
      } catch (emailError) {
        console.error("Failed to send biometric approval email:", emailError);
      }
    }

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "BIOMETRIC_SUBMISSION_APPROVED",
      {
        type: "User",
        id: submission.userId.toString(),
        details: {
          submissionId: submission._id,
          userEmail: (submission.userId as any).email,
          userName: `${(submission.userId as any).firstName} ${
            (submission.userId as any).lastName
          }`,
        },
      },
      { before: beforeState, after: { status: "approved", comments } },
      req
    );

    res.json({
      success: true,
      message: "Biometric submission approved successfully",
      data: {
        submissionId: submission._id,
        userId: submission.userId,
        approvedAt: submission.reviewedAt,
        adminComments: submission.adminComments,
      },
    });
  } catch (error) {
    console.error("Approve biometric submission error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to approve biometric submission",
    });
  }
};

/**
 * Reject biometric submission
 * POST /api/admin/biometric/submission/:submissionId/reject
 */
export const rejectBiometricSubmission = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { submissionId } = req.params;
    const { reason, comments } = req.body;

    if (!req.user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required" });
      return;
    }

    if (!reason) {
      res
        .status(400)
        .json({ success: false, message: "Rejection reason is required" });
      return;
    }

    const submission = await BiometricSubmission.findById(
      submissionId
    ).populate("userId", "firstName lastName email");

    if (!submission) {
      res.status(404).json({ success: false, message: "Submission not found" });
      return;
    }

    if (!submission.canBeReviewed()) {
      res.status(400).json({
        success: false,
        message: "Submission cannot be reviewed (already processed)",
      });
      return;
    }

    const beforeState = {
      status: submission.status,
      reviewedBy: submission.reviewedBy,
      reviewedAt: submission.reviewedAt,
    };

    // Reject the submission
    submission.reject(req.user.userId, reason, comments);
    await submission.save();

    // Send rejection notification email
    const user = await User.findById(submission.userId);
    if (user) {
      try {
        await emailService.sendBiometricApprovalEmail(
          user.email,
          user.firstName,
          "rejected",
          reason,
          comments
        );
      } catch (emailError) {
        console.error("Failed to send biometric rejection email:", emailError);
      }
    }

    // Log admin action
    await logAdminAction(
      req.user.userId,
      "BIOMETRIC_SUBMISSION_REJECTED",
      {
        type: "User",
        id: submission.userId.toString(),
        details: {
          submissionId: submission._id,
          userEmail: (submission.userId as any).email,
          userName: `${(submission.userId as any).firstName} ${
            (submission.userId as any).lastName
          }`,
        },
      },
      { before: beforeState, after: { status: "rejected", reason, comments } },
      req
    );

    res.json({
      success: true,
      message: "Biometric submission rejected successfully",
      data: {
        submissionId: submission._id,
        userId: submission.userId,
        rejectedAt: submission.reviewedAt,
        rejectionReason: submission.rejectionReason,
        adminComments: submission.adminComments,
      },
    });
  } catch (error) {
    console.error("Reject biometric submission error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to reject biometric submission",
    });
  }
};
