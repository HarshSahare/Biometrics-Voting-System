import mongoose, { Document, Schema } from 'mongoose';

export interface IParty extends Document {
  name: string;
  abbreviation: string;
  description: string;
  color: string; // Hex color code for UI
  logoUrl?: string;
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId; // Admin who created it
  createdAt: Date;
  updatedAt: Date;
}

const partySchema = new Schema<IParty>({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 2,
    maxlength: 100
  },
  abbreviation: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    minlength: 2,
    maxlength: 10
  },
  description: {
    type: String,
    required: true,
    maxlength: 1000
  },
  color: {
    type: String,
    required: true,
    match: /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, // Hex color validation
    default: '#3B82F6' // Default blue
  },
  logoUrl: {
    type: String,
    trim: true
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
partySchema.index({ name: 1 });
partySchema.index({ abbreviation: 1 });
partySchema.index({ isActive: 1 });

export default mongoose.model<IParty>('Party', partySchema);
