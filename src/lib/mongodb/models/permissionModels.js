import mongoose from 'mongoose';
import { baseSchemaOptions } from './schemaOptions.js';

const { Schema } = mongoose;

const SchoolFeatureEntitlementSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, unique: true, trim: true, index: true },
    enabledModules: { type: [String], default: [] },
    disabledModules: { type: [String], default: [] },
    moduleConfigs: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: String, default: '', trim: true },
    updatedByName: { type: String, default: '', trim: true },
  },
  baseSchemaOptions('school_feature_entitlements')
);

const RolePermissionTemplateSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: {
      type: String,
      enum: ['school-admin', 'principal', 'teacher', 'parent'],
      required: true,
      index: true,
    },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    permissions: { type: Schema.Types.Mixed, default: {} },
    isDefault: { type: Boolean, default: false, index: true },
    updatedBy: { type: String, default: '', trim: true },
  },
  baseSchemaOptions('role_permission_templates')
);

RolePermissionTemplateSchema.index({ schoolId: 1, role: 1, isDefault: 1 });

const UserPermissionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, trim: true, index: true },
    userId: { type: String, required: true, trim: true, index: true },
    role: { type: String, required: true, trim: true },
    templateId: { type: String, default: '', trim: true },
    permissions: { type: Schema.Types.Mixed, default: {} },
    customOverrides: { type: Schema.Types.Mixed, default: {} },
    restricted: { type: Boolean, default: false, index: true },
    updatedBy: { type: String, default: '', trim: true },
    updatedByName: { type: String, default: '', trim: true },
  },
  baseSchemaOptions('user_permissions')
);

UserPermissionSchema.index({ schoolId: 1, userId: 1 }, { unique: true });

const PermissionAuditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, trim: true, index: true },
    schoolName: { type: String, default: '', trim: true },
    actorId: { type: String, required: true, trim: true },
    actorName: { type: String, required: true, trim: true },
    actorRole: { type: String, required: true, trim: true },
    targetUserId: { type: String, default: '', trim: true, index: true },
    targetUserName: { type: String, default: '', trim: true },
    targetRole: { type: String, default: '', trim: true },
    changedModule: { type: String, required: true, trim: true, index: true },
    actionType: { type: String, required: true, trim: true },
    previousPermission: { type: Schema.Types.Mixed, default: null },
    newPermission: { type: Schema.Types.Mixed, default: null },
    summary: { type: String, default: '', trim: true, maxlength: 400 },
  },
  baseSchemaOptions('permission_audit_logs')
);

PermissionAuditLogSchema.index({ schoolId: 1, createdAt: -1 });

export const SchoolFeatureEntitlement =
  mongoose.models.SchoolFeatureEntitlement ||
  mongoose.model('SchoolFeatureEntitlement', SchoolFeatureEntitlementSchema);

export const RolePermissionTemplate =
  mongoose.models.RolePermissionTemplate ||
  mongoose.model('RolePermissionTemplate', RolePermissionTemplateSchema);

export const UserPermission =
  mongoose.models.UserPermission ||
  mongoose.model('UserPermission', UserPermissionSchema);

export const PermissionAuditLog =
  mongoose.models.PermissionAuditLog ||
  mongoose.model('PermissionAuditLog', PermissionAuditLogSchema);
