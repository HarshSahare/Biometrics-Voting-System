import mongoose, { Document, Schema } from 'mongoose';

export interface ICandidate extends Document {
  name: string;
  party: string;
  position: string; // e.g., "President", "Mayor", "Governor"
  description: string;
  imageUrl?: string;
  isActive: boolean;
  votesReceived: number;
  createdAt: Date;
  updatedAt: Date;
}

const candidateSchema = new Schema<ICandidate>({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 100
  },
  party: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  position: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50
  },
  description: {
    type: String,
    required: true,
    maxlength: 1000
  },
  imageUrl: {
    type: String,
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  votesReceived: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

// Index for efficient queries
candidateSchema.index({ position: 1, isActive: 1 });
candidateSchema.index({ votesReceived: -1 });

export default mongoose.model<ICandidate>('Candidate', candidateSchema);
