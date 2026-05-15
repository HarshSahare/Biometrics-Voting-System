import mongoose, { Document, Schema } from 'mongoose';

export interface IPosition extends Document {
  title: string;
  description: string;
  level: 'federal' | 'state' | 'local'; // Government level
  category: 'executive' | 'legislative' | 'judicial' | 'other';
  maxCandidates?: number; // Optional limit on candidates per position
  votingOrder: number; // Order in which positions appear to voters
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId; // Admin who created it
  createdAt: Date;
  updatedAt: Date;
}

const positionSchema = new Schema<IPosition>({
  title: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 2,
    maxlength: 100
  },
  description: {
    type: String,
    required: true,
    maxlength: 1000
  },
  level: {
    type: String,
    required: true,
    enum: ['federal', 'state', 'local'],
    default: 'local'
  },
  category: {
    type: String,
    required: true,
    enum: ['executive', 'legislative', 'judicial', 'other'],
    default: 'other'
  },
  maxCandidates: {
    type: Number,
    min: 1,
    max: 50,
    default: 10
  },
  votingOrder: {
    type: Number,
    required: true,
    min: 1,
    default: 1
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
positionSchema.index({ title: 1 });
positionSchema.index({ level: 1 });
positionSchema.index({ category: 1 });
positionSchema.index({ votingOrder: 1 });
positionSchema.index({ isActive: 1 });

// Ensure unique voting order for active positions
positionSchema.index({ votingOrder: 1, isActive: 1 }, { unique: true });

export default mongoose.model<IPosition>('Position', positionSchema);
