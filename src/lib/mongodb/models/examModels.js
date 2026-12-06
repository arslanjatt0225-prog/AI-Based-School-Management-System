import mongoose from 'mongoose';
import { baseSchemaOptions, TENANT_SCHOOL_ID_FIELD } from './schemaOptions.js';

const { Schema } = mongoose;

const ExaminationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    name: { type: String, required: true, trim: true },
    term: { type: String, default: 'Mid Term', trim: true },
    academicYear: { type: String, default: '2026-2027', trim: true },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'ongoing', 'completed', 'published'],
      default: 'scheduled',
      index: true,
    },
    classes: { type: [String], default: [] },
    schedules: { type: Schema.Types.Mixed, default: [] },
    description: { type: String, default: '' },
  },
  baseSchemaOptions('examinations')
);

ExaminationSchema.index({ schoolId: 1, status: 1, startDate: -1 });

const StudyMaterialSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    title: { type: String, required: true, trim: true },
    subject: { type: String, default: '', trim: true, index: true },
    className: { type: String, default: '', trim: true, index: true },
    chapter: { type: String, default: '' },
    type: { type: String, default: 'pdf', trim: true },
    fileUrl: { type: String, default: '' },
    filePublicId: { type: String, default: '' },
    fileSizeBytes: { type: Number, default: 0 },
    contentSummary: { type: String, default: '' },
    uploadedBy: { type: String, default: '' },
    tags: { type: [String], default: [] },
  },
  baseSchemaOptions('study_materials')
);

const GeneratedPaperSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    examId: { type: String, default: '', index: true },
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    className: { type: String, required: true, trim: true },
    totalMarks: { type: Number, default: 100, min: 1 },
    duration: { type: String, default: '3 Hours' },
    difficulty: { type: String, default: 'balanced' },
    status: { type: String, enum: ['draft', 'approved', 'published', 'archived'], default: 'draft' },
    sections: { type: Schema.Types.Mixed, default: [] },
    instructions: { type: [String], default: [] },
    createdBy: { type: String, default: '' },
  },
  baseSchemaOptions('generated_papers')
);

GeneratedPaperSchema.index({ schoolId: 1, className: 1, subject: 1 });

const OnlineExamAttemptSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    paperId: { type: String, required: true, trim: true, index: true },
    examId: { type: String, default: '', index: true },
    studentId: { type: String, required: true, trim: true, index: true },
    studentName: { type: String, default: '' },
    answers: { type: Schema.Types.Mixed, default: {} },
    score: { type: Number, default: 0, min: 0 },
    totalMarks: { type: Number, default: 0, min: 0 },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    status: { type: String, enum: ['in_progress', 'submitted', 'graded'], default: 'submitted' },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date, default: Date.now },
  },
  baseSchemaOptions('online_exam_attempts')
);

OnlineExamAttemptSchema.index({ schoolId: 1, studentId: 1, paperId: 1 });

const ExamMarkSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    examId: { type: String, required: true, trim: true, index: true },
    studentId: { type: String, required: true, trim: true, index: true },
    studentName: { type: String, default: '' },
    className: { type: String, default: '' },
    subject: { type: String, required: true, trim: true },
    obtainedMarks: { type: Number, required: true, min: 0 },
    totalMarks: { type: Number, required: true, min: 1 },
    grade: { type: String, default: '' },
    remarks: { type: String, default: '' },
    enteredBy: { type: String, default: '' },
  },
  baseSchemaOptions('marks_records')
);

ExamMarkSchema.index({ schoolId: 1, examId: 1, studentId: 1, subject: 1 }, { unique: true });

const ExamSettingSchema = new Schema(
  {
    schoolId: { ...TENANT_SCHOOL_ID_FIELD, unique: true },
    passingPercentage: { type: Number, default: 40, min: 0, max: 100 },
    gradingScale: { type: Schema.Types.Mixed, default: [] },
    paperHeaderNote: { type: String, default: '' },
    showSchoolLogoOnPapers: { type: Boolean, default: true },
    watermarkText: { type: String, default: '' },
    allowOnlineExamReview: { type: Boolean, default: true },
    settings: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('exam_settings')
);

export const Examination =
  mongoose.models.Examination || mongoose.model('Examination', ExaminationSchema);
export const StudyMaterial =
  mongoose.models.StudyMaterial || mongoose.model('StudyMaterial', StudyMaterialSchema);
export const GeneratedPaper =
  mongoose.models.GeneratedPaper || mongoose.model('GeneratedPaper', GeneratedPaperSchema);
export const OnlineExamAttempt =
  mongoose.models.OnlineExamAttempt || mongoose.model('OnlineExamAttempt', OnlineExamAttemptSchema);
export const ExamMark = mongoose.models.ExamMark || mongoose.model('ExamMark', ExamMarkSchema);
export const ExamSetting =
  mongoose.models.ExamSetting || mongoose.model('ExamSetting', ExamSettingSchema);
