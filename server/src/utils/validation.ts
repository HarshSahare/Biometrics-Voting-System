import { z } from 'zod';

// User registration schema
export const registerSchema = z.object({
  firstName: z.string()
    .min(2, 'First name must be at least 2 characters')
    .max(50, 'First name must be less than 50 characters')
    .trim(),
  lastName: z.string()
    .min(2, 'Last name must be at least 2 characters')
    .max(50, 'Last name must be less than 50 characters')
    .trim(),
  email: z.string()
    .email('Invalid email address')
    .toLowerCase()
    .trim(),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must be less than 100 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      'Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character'),
  phone: z.string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format (use E.164 format)')
    .trim(),
  dateOfBirth: z.string()
    .transform((str) => new Date(str))
    .refine((date) => !isNaN(date.getTime()), 'Invalid date format')
    .refine((date) => {
      const today = new Date();
      const age = today.getFullYear() - date.getFullYear();
      return age >= 18;
    }, 'Must be at least 18 years old'),
  nationalId: z.string()
    .min(5, 'National ID must be at least 5 characters')
    .max(20, 'National ID must be less than 20 characters')
    .trim()
});

// Login schema
export const loginSchema = z.object({
  email: z.string()
    .email('Invalid email address')
    .toLowerCase()
    .trim(),
  password: z.string()
    .min(1, 'Password is required')
});

// Email verification schema
export const verifyEmailSchema = z.object({
  token: z.string()
    .min(1, 'Verification token is required')
});

// Phone verification request schema
export const requestPhoneVerificationSchema = z.object({
  phone: z.string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format')
    .trim()
});

// Phone verification schema
export const verifyPhoneSchema = z.object({
  code: z.string()
    .length(6, 'Verification code must be 6 digits')
    .regex(/^\d{6}$/, 'Verification code must contain only digits')
});

// Vote schema
export const voteSchema = z.object({
  candidateId: z.string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid candidate ID'),
  position: z.string()
    .min(1, 'Position is required')
    .trim()
});

// Candidate schema (for admin)
export const candidateSchema = z.object({
  name: z.string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters')
    .trim(),
  party: z.string()
    .min(1, 'Party is required')
    .max(100, 'Party name must be less than 100 characters')
    .trim(),
  position: z.string()
    .min(1, 'Position is required')
    .max(50, 'Position must be less than 50 characters')
    .trim(),
  description: z.string()
    .min(10, 'Description must be at least 10 characters')
    .max(1000, 'Description must be less than 1000 characters'),
  imageUrl: z.string()
    .url('Invalid image URL')
    .optional()
});

// Retina scan enrollment schema
export const retinaEnrollmentSchema = z.object({
  // Image data validation will be handled by multer middleware
});

// Retina scan verification schema
export const retinaVerificationSchema = z.object({
  // Image data validation will be handled by multer middleware
});

// Biometric data schema (for stored hashes)
export const biometricSchema = z.object({
  biometricHash: z.string()
    .min(64, 'Invalid biometric hash length')
    .max(64, 'Invalid biometric hash length')
    .regex(/^[a-fA-F0-9]{64}$/, 'Invalid biometric hash format'),
  verificationType: z.literal('retina_scan')
});

// File upload validation schema
export const imageFileSchema = z.object({
  mimetype: z.string()
    .refine((type) => ['image/jpeg', 'image/jpg', 'image/png'].includes(type), 
      'Only JPEG and PNG images are allowed'),
  size: z.number()
    .max(5 * 1024 * 1024, 'Image size must be less than 5MB')
    .min(1024, 'Image size must be at least 1KB')
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type RequestPhoneVerificationInput = z.infer<typeof requestPhoneVerificationSchema>;
export type VerifyPhoneInput = z.infer<typeof verifyPhoneSchema>;
export type VoteInput = z.infer<typeof voteSchema>;
export type CandidateInput = z.infer<typeof candidateSchema>;
export type BiometricInput = z.infer<typeof biometricSchema>;
export type RetinaEnrollmentInput = z.infer<typeof retinaEnrollmentSchema>;
export type RetinaVerificationInput = z.infer<typeof retinaVerificationSchema>;
export type ImageFileInput = z.infer<typeof imageFileSchema>;
