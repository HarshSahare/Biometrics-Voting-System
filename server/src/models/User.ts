import mongoose, { Document, Schema } from "mongoose";
import bcrypt from "bcryptjs";

export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  dateOfBirth: Date;
  nationalId: string; // Government ID for voting eligibility
  role: "user" | "admin" | "super_admin"; // User role for access control

  // Verification statuses
  emailVerified: boolean;
  phoneVerified: boolean;
  retinaScanVerified: boolean; // Future biometric verification

  // Verification tokens
  emailVerificationToken?: string;
  phoneVerificationToken?: string;
  emailVerificationExpires?: Date;
  phoneVerificationExpires?: Date;

  // Biometric data (for future retina scan)
  biometricHash?: string; // Hashed biometric data

  // Voting status
  hasVoted: boolean;
  votedAt?: Date;

  // Account status
  isActive: boolean;
  isEligibleToVote: boolean;
  registeredAt: Date;

  // Methods
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      match: /^\+?[1-9]\d{1,14}$/, // E.164 format
    },
    dateOfBirth: {
      type: Date,
      required: true,
    },
    nationalId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ["user", "admin", "super_admin"],
      default: "user",
    },

    // Verification statuses
    emailVerified: {
      type: Boolean,
      default: false,
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    retinaScanVerified: {
      type: Boolean,
      default: false,
    },

    // Verification tokens
    emailVerificationToken: String,
    phoneVerificationToken: String,
    emailVerificationExpires: Date,
    phoneVerificationExpires: Date,

    // Biometric data (encrypted/hashed)
    biometricHash: String,

    // Voting status
    hasVoted: {
      type: Boolean,
      default: false,
    },
    votedAt: Date,

    // Account status
    isActive: {
      type: Boolean,
      default: true,
    },
    isEligibleToVote: {
      type: Boolean,
      default: false, // Set to true after manual verification by admin
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient queries
userSchema.index({ email: 1 });
userSchema.index({ phone: 1 });
userSchema.index({ nationalId: 1 });
userSchema.index({ hasVoted: 1 });

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  const rounds = parseInt(process.env.BCRYPT_ROUNDS || "12");
  this.password = await bcrypt.hash(this.password, rounds);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// Virtual for full name
userSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual to check if user is fully verified (for current phase)
userSchema.virtual("isFullyVerified").get(function () {
  return this.emailVerified && this.phoneVerified;
});

// Virtual to check if user is ready for biometric verification
userSchema.virtual("isReadyForBiometric").get(function () {
  return this.emailVerified && this.phoneVerified && this.isEligibleToVote;
});

export default mongoose.model<IUser>("User", userSchema);
