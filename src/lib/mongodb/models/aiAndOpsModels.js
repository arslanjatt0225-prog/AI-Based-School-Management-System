import mongoose from 'mongoose';
import { baseSchemaOptions, TENANT_SCHOOL_ID_FIELD } from './schemaOptions.js';

const { Schema } = mongoose;

const TextbookSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    className: { type: String, required: true, trim: true },
    board: { type: String, default: '', trim: true },
    fileUrl: { type: String, default: '' },
    filePublicId: { type: String, default: '' },
    chapters: { type: Schema.Types.Mixed, default: [] },
    status: { type: String, enum: ['processing', 'indexed', 'failed'], default: 'indexed' },
  },
  baseSchemaOptions('textbooks')
);

TextbookSchema.index({ schoolId: 1, className: 1, subject: 1 });

const QuestionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    textbookId: { type: String, default: '', index: true },
    subject: { type: String, required: true, trim: true },
    className: { type: String, required: true, trim: true },
    chapter: { type: String, default: '' },
    type: { type: String, enum: ['mcq', 'short', 'long', 'numerical', 'true_false'], default: 'mcq' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    bloomLevel: { type: String, default: 'Remember' },
    text: { type: String, required: true, trim: true },
    options: { type: [String], default: [] },
    answer: { type: String, default: '' },
    marks: { type: Number, default: 1, min: 0 },
    tags: { type: [String], default: [] },
  },
  baseSchemaOptions('questions')
);

QuestionSchema.index({ schoolId: 1, subject: 1, className: 1, difficulty: 1 });

const PaperBlueprintSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    name: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    className: { type: String, required: true, trim: true },
    totalMarks: { type: Number, default: 100, min: 1 },
    durationMinutes: { type: Number, default: 120, min: 10 },
    sections: { type: Schema.Types.Mixed, default: [] },
    createdBy: { type: String, default: '' },
  },
  baseSchemaOptions('paper_blueprints')
);

const StudentComplaintSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    studentId: { type: String, required: true, trim: true, index: true },
    category: { type: String, default: 'general', trim: true },
    subject: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'low' },
    status: { type: String, enum: ['open', 'in_review', 'resolved'], default: 'open', index: true },
    reportedBy: { type: String, default: '' },
    resolutionNotes: { type: String, default: '' },
  },
  baseSchemaOptions('student_complaints')
);

StudentComplaintSchema.index({ schoolId: 1, studentId: 1, createdAt: -1 });

const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    channel: { type: String, enum: ['in_app', 'whatsapp', 'sms', 'email'], default: 'in_app' },
    recipient: { type: String, default: '', trim: true },
    title: { type: String, default: '', trim: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['queued', 'sent', 'delivered', 'failed', 'read'], default: 'sent' },
    retryCount: { type: Number, default: 0, min: 0 },
    sentBy: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('notifications')
);

NotificationSchema.index({ schoolId: 1, createdAt: -1 });

const AuditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    actorId: { type: String, default: '' },
    actorName: { type: String, default: '' },
    actorRole: { type: String, default: '' },
    action: { type: String, required: true, trim: true, index: true },
    entityType: { type: String, default: '', trim: true },
    entityId: { type: String, default: '', trim: true },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
    summary: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('audit_logs')
);

AuditLogSchema.index({ schoolId: 1, createdAt: -1 });

export const Textbook = mongoose.models.Textbook || mongoose.model('Textbook', TextbookSchema);
export const Question = mongoose.models.Question || mongoose.model('Question', QuestionSchema);
export const PaperBlueprint =
  mongoose.models.PaperBlueprint || mongoose.model('PaperBlueprint', PaperBlueprintSchema);
export const StudentComplaint =
  mongoose.models.StudentComplaint || mongoose.model('StudentComplaint', StudentComplaintSchema);
export const Notification =
  mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);
