import mongoose, { Document, Schema, Model } from 'mongoose';

interface IVoteVerification extends Document {
  userId: mongoose.Types.ObjectId;
  sessionId: string;
  
  // Email verification
  emailOtp: string;
  emailOtpExpiry: Date;
  emailVerified: boolean;
  emailVerifiedAt?: Date;
  
  // SMS verification
  smsOtp: string;
  smsOtpExpiry: Date;
  smsVerified: boolean;
  smsVerifiedAt?: Date;
  
  // Biometric verification
  retinaVerified: boolean;
  retinaVerifiedAt?: Date;
  
  // Session management
  isActive: boolean;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  
  // Vote tracking
  voteAllowed: boolean;
  voteCast: boolean;
  voteCastAt?: Date;
  
  // Security
  ipAddress: string;
  userAgent?: string;
  attempts: {
    email: number;
    sms: number;
    retina: number;
  };
  
  // Instance methods
  isAllVerified(): boolean;
  updateVoteAllowedStatus(): void;
  incrementAttempt(type: 'email' | 'sms' | 'retina'): void;
}

const voteVerificationSchema = new Schema<IVoteVerification>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Email verification
  emailOtp: {
    type: String,
    required: true
  },
  emailOtpExpiry: {
    type: Date,
    required: true,
    index: true
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  emailVerifiedAt: {
    type: Date
  },
  
  // SMS verification
  smsOtp: {
    type: String,
    required: true
  },
  smsOtpExpiry: {
    type: Date,
    required: true,
    index: true
  },
  smsVerified: {
    type: Boolean,
    default: false
  },
  smsVerifiedAt: {
    type: Date
  },
  
  // Biometric verification
  retinaVerified: {
    type: Boolean,
    default: false
  },
  retinaVerifiedAt: {
    type: Date
  },
  
  // Session management
  isActive: {
    type: Boolean,
    default: true
  },
  expiresAt: {
    type: Date,
    required: true,
    index: true
  },
  
  // Vote tracking
  voteAllowed: {
    type: Boolean,
    default: false
  },
  voteCast: {
    type: Boolean,
    default: false
  },
  voteCastAt: {
    type: Date
  },
  
  // Security
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: {
    type: String
  },
  attempts: {
    email: {
      type: Number,
      default: 0
    },
    sms: {
      type: Number,
      default: 0
    },
    retina: {
      type: Number,
      default: 0
    }
  }
}, {
  timestamps: true
});

// Indexes for performance
voteVerificationSchema.index({ userId: 1, isActive: 1 });
voteVerificationSchema.index({ sessionId: 1 });
voteVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Methods
voteVerificationSchema.methods.isAllVerified = function(): boolean {
  return this.emailVerified && this.smsVerified && this.retinaVerified;
};

voteVerificationSchema.methods.updateVoteAllowedStatus = function(): void {
  this.voteAllowed = this.isAllVerified() && this.isActive && new Date() < this.expiresAt;
};

voteVerificationSchema.methods.incrementAttempt = function(type: 'email' | 'sms' | 'retina'): void {
  this.attempts[type] += 1;
  
  // Deactivate session after too many failed attempts
  const maxAttempts = 5;
  if (this.attempts[type] >= maxAttempts) {
    this.isActive = false;
  }
};

// Static methods interface
interface IVoteVerificationModel extends Model<IVoteVerification> {
  cleanupExpired(): Promise<any>;
  findActiveSession(userId: string): Promise<IVoteVerification | null>;
}

// Static methods
voteVerificationSchema.statics.cleanupExpired = async function() {
  return this.deleteMany({ 
    $or: [
      { expiresAt: { $lt: new Date() } },
      { isActive: false, createdAt: { $lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } // 24 hours old inactive sessions
    ]
  });
};

voteVerificationSchema.statics.findActiveSession = function(userId: string) {
  return this.findOne({
    userId,
    isActive: true,
    expiresAt: { $gt: new Date() }
  });
};

export default mongoose.model<IVoteVerification, IVoteVerificationModel>('VoteVerification', voteVerificationSchema);
export { IVoteVerification };
