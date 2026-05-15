import mongoose, { Document, Schema } from 'mongoose';

export interface IVote extends Document {
  voterId: string; // Hashed user ID for anonymity
  candidateId: mongoose.Types.ObjectId;
  position: string;
  encryptedVote: string; // Encrypted vote data for additional security
  verificationMethod: 'email_phone' | 'email_phone_biometric'; // How the voter was verified
  ipAddress?: string; // For audit purposes
  userAgent?: string; // For audit purposes
  timestamp: Date;
}

const voteSchema = new Schema<IVote>({
  voterId: {
    type: String,
    required: true,
    // This should be a hash of the actual user ID for anonymity
    index: true
  },
  candidateId: {
    type: Schema.Types.ObjectId,
    ref: 'Candidate',
    required: true
  },
  position: {
    type: String,
    required: true,
    trim: true
  },
  encryptedVote: {
    type: String,
    required: true
    // This will contain encrypted voting data
  },
  verificationMethod: {
    type: String,
    enum: ['email_phone', 'email_phone_biometric'],
    required: true,
    default: 'email_phone'
  },
  ipAddress: {
    type: String,
    trim: true
  },
  userAgent: {
    type: String,
    trim: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    required: true
  }
}, {
  timestamps: true
});

// Indexes for efficient queries and preventing duplicate votes
voteSchema.index({ voterId: 1, position: 1 }, { unique: true }); // Prevent duplicate votes per position
voteSchema.index({ candidateId: 1 });
voteSchema.index({ timestamp: -1 });
voteSchema.index({ verificationMethod: 1 });

export default mongoose.model<IVote>('Vote', voteSchema);
