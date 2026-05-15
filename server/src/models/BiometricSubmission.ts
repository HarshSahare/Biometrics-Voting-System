import mongoose, { Document, Schema } from 'mongoose';

export interface IBiometricSubmission extends Document {
  userId: mongoose.Types.ObjectId;
  imagePath: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  
  // Submission status
  status: 'pending' | 'approved' | 'rejected';
  
  // Admin review info
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  adminComments?: string;
  rejectionReason?: string;
  
  // Image analysis results
  qualityScore?: number;
  confidence?: number;
  analysisErrors?: string[];
  
  // Timestamps
  submittedAt: Date;
  
  // Metadata
  ipAddress?: string;
  userAgent?: string;
  
  // Methods
  canBeReviewed(): boolean;
  approve(adminId: string, comments?: string): void;
  reject(adminId: string, reason: string, comments?: string): void;
}

const biometricSubmissionSchema = new Schema<IBiometricSubmission>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  imagePath: {
    type: String,
    required: true
  },
  fileName: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  mimeType: {
    type: String,
    required: true,
    enum: ['image/jpeg', 'image/jpg', 'image/png']
  },
  fileSize: {
    type: Number,
    required: true,
    min: 1,
    max: 5 * 1024 * 1024 // 5MB max
  },
  
  // Status tracking
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true
  },
  
  // Admin review
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  adminComments: String,
  rejectionReason: String,
  
  // Analysis data
  qualityScore: {
    type: Number,
    min: 0,
    max: 1
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1
  },
  analysisErrors: [String],
  
  // Timestamps
  submittedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  
  // Metadata
  ipAddress: String,
  userAgent: String
}, {
  timestamps: true
});

// Indexes for efficient queries
biometricSubmissionSchema.index({ userId: 1, status: 1 });
biometricSubmissionSchema.index({ status: 1, submittedAt: -1 });
biometricSubmissionSchema.index({ reviewedBy: 1, reviewedAt: -1 });

// Ensure only one pending submission per user
biometricSubmissionSchema.index(
  { userId: 1, status: 1 },
  { 
    unique: true,
    partialFilterExpression: { status: 'pending' }
  }
);

// Virtual for user details
biometricSubmissionSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true
});

// Virtual for reviewer details
biometricSubmissionSchema.virtual('reviewer', {
  ref: 'User',
  localField: 'reviewedBy',
  foreignField: '_id',
  justOne: true
});

// Method to check if submission can be reviewed
biometricSubmissionSchema.methods.canBeReviewed = function(): boolean {
  return this.status === 'pending';
};

// Method to approve submission
biometricSubmissionSchema.methods.approve = function(adminId: string, comments?: string) {
  this.status = 'approved';
  this.reviewedBy = new mongoose.Types.ObjectId(adminId);
  this.reviewedAt = new Date();
  if (comments) this.adminComments = comments;
};

// Method to reject submission
biometricSubmissionSchema.methods.reject = function(adminId: string, reason: string, comments?: string) {
  this.status = 'rejected';
  this.reviewedBy = new mongoose.Types.ObjectId(adminId);
  this.reviewedAt = new Date();
  this.rejectionReason = reason;
  if (comments) this.adminComments = comments;
};

export default mongoose.model<IBiometricSubmission>('BiometricSubmission', biometricSubmissionSchema);
