import mongoose from 'mongoose';
import { baseSchemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

export const USER_ROLES = [
  'super-admin',
  'school-admin',
  'principal',
  'teacher',
  'parent',
  'accountant',
  'receptionist',
  'student',
];

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null, select: false },
    role: { type: String, enum: USER_ROLES, required: true, index: true },
    designation: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    avatarUrl: { type: String, default: '' },
    avatarPublicId: { type: String, default: '' },
    linkedEntityId: { type: String, default: '' },
    linkedStudentIds: { type: [String], default: [] },
    permissionTemplateId: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date, default: null },
  },
  baseSchemaOptions('users')
);

UserSchema.index({ schoolId: 1, role: 1, isActive: 1 });

const SessionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    userId: { type: String, required: true, trim: true, index: true },
    schoolId: { type: String, required: true, trim: true, index: true },
    role: { type: String, enum: USER_ROLES, required: true },
    authMode: { type: String, enum: ['password', 'jwt', 'preview'], default: 'jwt' },
    userAgent: { type: String, default: '' },
    ipAddress: { type: String, default: '' },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    revokedAt: { type: Date, default: null },
  },
  baseSchemaOptions('sessions')
);

const PasswordResetTokenSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    userId: { type: String, required: true, trim: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    usedAt: { type: Date, default: null },
  },
  baseSchemaOptions('password_reset_tokens')
);

export const User = mongoose.models.User || mongoose.model('User', UserSchema);
export const Session = mongoose.models.Session || mongoose.model('Session', SessionSchema);
export const PasswordResetToken =
  mongoose.models.PasswordResetToken ||
  mongoose.model('PasswordResetToken', PasswordResetTokenSchema);
