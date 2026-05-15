import mongoose, { Document, Schema } from 'mongoose';

export interface IAuditLog extends Document {
  adminId: mongoose.Types.ObjectId;
  action: string; // e.g., 'USER_APPROVED', 'CANDIDATE_ADDED', 'PARTY_CREATED'
  target: {
    type: 'User' | 'Candidate' | 'Party' | 'Position';
    id: mongoose.Types.ObjectId;
    details?: any; // Additional context
  };
  details: {
    before?: any; // Previous state
    after?: any; // New state
    reason?: string; // Admin's reason for action
  };
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
}

const auditLogSchema = new Schema<IAuditLog>({
  adminId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  action: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  target: {
    type: {
      type: String,
      required: true,
      enum: ['User', 'Candidate', 'Party', 'Position']
    },
    id: {
      type: Schema.Types.ObjectId,
      required: true
    },
    details: Schema.Types.Mixed
  },
  details: {
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    reason: {
      type: String,
      maxlength: 500
    }
  },
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    required: true
  }
}, {
  timestamps: false // Using custom timestamp field
});

// Index for efficient queries
auditLogSchema.index({ adminId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ 'target.type': 1, 'target.id': 1, timestamp: -1 });
auditLogSchema.index({ timestamp: -1 });

export default mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
