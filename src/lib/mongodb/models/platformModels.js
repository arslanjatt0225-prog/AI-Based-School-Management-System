import mongoose from 'mongoose';
import { baseSchemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const SubscriptionPlanSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    tier: { type: String, enum: ['starter', 'standard', 'pro', 'enterprise', 'custom'], default: 'standard' },
    monthlyPrice: { type: Number, required: true, min: 0, default: 0 },
    yearlyPrice: { type: Number, required: true, min: 0, default: 0 },
    currency: { type: String, default: 'PKR', trim: true },
    maxStudents: { type: Number, required: true, min: 1, default: 500 },
    maxTeachers: { type: Number, required: true, min: 1, default: 50 },
    maxCampuses: { type: Number, min: 1, default: 1 },
    maxStorageMb: { type: Number, min: 100, default: 2048 },
    enabledModules: { type: [String], default: [] },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    isPopular: { type: Boolean, default: false },
    description: { type: String, default: '', trim: true },
  },
  baseSchemaOptions('subscription_plans')
);

const SchoolSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    appShortName: { type: String, default: '', uppercase: true, trim: true, maxlength: 12 },
    campusName: { type: String, default: 'Main Campus', trim: true },
    slug: { type: String, trim: true, lowercase: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    country: { type: String, default: 'Pakistan', trim: true },
    website: { type: String, default: '', trim: true },
    principalName: { type: String, default: '', trim: true },
    principalEmail: { type: String, default: '', trim: true, lowercase: true },
    principalPhone: { type: String, default: '', trim: true },
    logoUrl: { type: String, default: '' },
    logoShape: { type: String, enum: ['square', 'circle'], default: 'square' },
    logoMeta: { type: Schema.Types.Mixed, default: null },
    logoVersion: { type: String, default: '' },
    mobileAppLogoUrl: { type: String, default: '' },
    mobileAppLogoShape: { type: String, enum: ['square', 'circle'], default: 'square' },
    mobileAppLogoMeta: { type: Schema.Types.Mixed, default: null },
    mobileAppLogoVersion: { type: String, default: '' },
    brandingVersion: { type: String, default: '' },
    logoPublicId: { type: String, default: '' },
    primaryColor: { type: String, default: '#4F46E5', match: /^#[0-9a-fA-F]{6}$/ },
    secondaryColor: { type: String, default: '#141A3B', match: /^#[0-9a-fA-F]{6}$/ },
    accentColor: { type: String, default: '#7C3AED', match: /^#[0-9a-fA-F]{6}$/ },
    themePreset: { type: String, default: 'indigo' },
    planId: { type: String, default: 'plan-pro', index: true },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended', 'pending', 'deleted'],
      default: 'active',
      index: true,
    },
    subscriptionStatus: {
      type: String,
      enum: ['trial', 'active', 'grace', 'expired', 'suspended', 'cancelled'],
      default: 'active',
      index: true,
    },
    subscriptionEndDate: { type: String, default: '' },
    academicYear: { type: String, default: '2026-2027', trim: true },
    currency: { type: String, default: 'PKR', trim: true },
    timezone: { type: String, default: 'Asia/Karachi', trim: true },
    settings: { type: Schema.Types.Mixed, default: {} },
    deletedAt: { type: Date, default: null },
  },
  baseSchemaOptions('schools')
);

SchoolSchema.index({ status: 1, createdAt: -1 });
SchoolSchema.index({ name: 'text', code: 'text', city: 'text' });

const SubscriptionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, unique: true, trim: true, index: true },
    planId: { type: String, required: true, trim: true, index: true },
    status: {
      type: String,
      enum: ['trial', 'active', 'grace', 'expired', 'suspended', 'cancelled'],
      default: 'active',
      index: true,
    },
    billingCycle: { type: String, enum: ['monthly', 'quarterly', 'yearly', 'lifetime'], default: 'yearly' },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true, index: true },
    gracePeriodDays: { type: Number, default: 7, min: 0 },
    autoRenew: { type: Boolean, default: true },
    amount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'PKR' },
    paymentMethod: { type: String, default: 'bank_transfer' },
    lastPaymentDate: { type: String, default: '' },
    notes: { type: String, default: '' },
    customLimits: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('subscriptions')
);

const SubscriptionHistorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, trim: true, index: true },
    subscriptionId: { type: String, default: '', trim: true },
    planId: { type: String, default: '', trim: true },
    action: { type: String, required: true, trim: true },
    previousStatus: { type: String, default: '' },
    newStatus: { type: String, default: '' },
    previousEndDate: { type: String, default: '' },
    newEndDate: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    actorId: { type: String, default: '' },
    actorName: { type: String, default: '' },
    reason: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('subscription_history')
);

SubscriptionHistorySchema.index({ schoolId: 1, createdAt: -1 });

const PlatformSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: Schema.Types.Mixed, required: true },
    updatedBy: { type: String, default: '' },
  },
  baseSchemaOptions('platform_settings')
);

export const SubscriptionPlan =
  mongoose.models.SubscriptionPlan || mongoose.model('SubscriptionPlan', SubscriptionPlanSchema);
export const School = mongoose.models.School || mongoose.model('School', SchoolSchema);
export const Subscription =
  mongoose.models.Subscription || mongoose.model('Subscription', SubscriptionSchema);
export const SubscriptionHistory =
  mongoose.models.SubscriptionHistory ||
  mongoose.model('SubscriptionHistory', SubscriptionHistorySchema);
export const PlatformSetting =
  mongoose.models.PlatformSetting || mongoose.model('PlatformSetting', PlatformSettingSchema);
