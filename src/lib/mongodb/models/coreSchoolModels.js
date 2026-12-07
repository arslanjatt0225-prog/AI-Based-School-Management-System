import mongoose from 'mongoose';
import { baseSchemaOptions, TENANT_SCHOOL_ID_FIELD } from './schemaOptions.js';

const { Schema } = mongoose;

const StudentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    rollNo: { type: String, required: true, trim: true },
    admissionNo: { type: String, default: '', trim: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    gender: { type: String, enum: ['Male', 'Female', 'Other', ''], default: '' },
    dateOfBirth: { type: String, default: '' },
    bloodGroup: { type: String, default: '' },
    class: { type: String, required: true, trim: true, index: true },
    section: { type: String, default: 'A', trim: true },
    classId: { type: String, default: '', index: true },
    fatherName: { type: String, default: '', trim: true },
    guardianName: { type: String, default: '', trim: true },
    guardianPhone: { type: String, default: '', trim: true },
    guardianEmail: { type: String, default: '', trim: true, lowercase: true },
    whatsappNumber: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    photoUrl: { type: String, default: '' },
    photoPublicId: { type: String, default: '' },
    admissionDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['active', 'inactive', 'on_leave', 'left', 'suspended', 'alumni'],
      default: 'active',
      index: true,
    },
    feeStatus: {
      type: String,
      enum: ['paid', 'pending', 'partial', 'overdue', 'exempt'],
      default: 'pending',
      index: true,
    },
    monthlyFee: { type: Number, default: 0, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    attendanceRate: { type: Number, default: 100, min: 0, max: 100 },
    medicalNotes: { type: String, default: '' },
    emergencyContact: { type: String, default: '' },
    documents: {
      type: [
        {
          title: String,
          url: String,
          publicId: String,
          mimeType: String,
          uploadedAt: String,
        },
      ],
      default: [],
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('students')
);

StudentSchema.index({ schoolId: 1, rollNo: 1 }, { unique: true });
StudentSchema.index({ schoolId: 1, class: 1, section: 1, status: 1 });
StudentSchema.index({ name: 'text', rollNo: 'text', fatherName: 'text', guardianPhone: 'text' });

const TeacherSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    employeeCode: { type: String, default: '', trim: true },
    employeeId: { type: String, default: '', trim: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    fatherOrHusbandName: { type: String, default: '', trim: true, maxlength: 140 },
    email: { type: String, default: '', trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    cnic: { type: String, default: '', trim: true },
    qualification: { type: String, default: '', trim: true },
    experienceYears: { type: Number, default: 0, min: 0 },
    department: { type: String, default: '', trim: true },
    designation: { type: String, default: 'Teacher', trim: true },
    staffCategory: { type: String, enum: ['teaching', 'non-teaching'], default: 'teaching' },
    subjects: { type: [String], default: [] },
    assignedClasses: { type: [String], default: [] },
    joiningDate: { type: String, default: '' },
    salary: { type: Number, default: 0, min: 0 },
    address: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true, maxlength: 600 },
    photoUrl: { type: String, default: '' },
    photoPublicId: { type: String, default: '' },
    status: {
      type: String,
      enum: ['active', 'inactive', 'on_leave', 'resigned', 'suspended', 'Active', 'Inactive'],
      default: 'Active',
      index: true,
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('teachers')
);

TeacherSchema.index({ schoolId: 1, status: 1 });
TeacherSchema.index({ schoolId: 1, email: 1 });
TeacherSchema.index({ schoolId: 1, employeeId: 1 });

const SchoolClassSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    name: { type: String, required: true, trim: true },
    gradeLevel: { type: String, default: '', trim: true },
    section: { type: String, default: 'A', trim: true },
    sections: { type: [String], default: ['A'] },
    roomNo: { type: String, default: '', trim: true },
    capacity: { type: Number, default: 40, min: 1 },
    inchargeTeacherId: { type: String, default: '', index: true },
    inchargeName: { type: String, default: '' },
    subjects: { type: [String], default: [] },
    monthlyTuition: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'inactive', 'archived'], default: 'active' },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  baseSchemaOptions('classes')
);

SchoolClassSchema.index({ schoolId: 1, name: 1, section: 1 });

const SubjectSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    name: { type: String, required: true, trim: true },
    code: { type: String, default: '', trim: true, uppercase: true },
    className: { type: String, default: '', trim: true },
    department: { type: String, default: '', trim: true },
    credits: { type: Number, default: 3, min: 0 },
    teacherId: { type: String, default: '' },
    teacherName: { type: String, default: '' },
    isElective: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    description: { type: String, default: '' },
  },
  baseSchemaOptions('subjects')
);

SubjectSchema.index({ schoolId: 1, className: 1, name: 1 });

const TeachingAssignmentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    teacherId: { type: String, required: true, trim: true, index: true },
    teacherName: { type: String, default: '' },
    classId: { type: String, default: '', trim: true, index: true },
    className: { type: String, required: true, trim: true },
    section: { type: String, default: 'A', trim: true },
    subject: { type: String, required: true, trim: true },
    periodsPerWeek: { type: Number, default: 5, min: 0 },
    academicYear: { type: String, default: '2026-2027' },
  },
  baseSchemaOptions('teaching_assignments')
);

TeachingAssignmentSchema.index({ schoolId: 1, teacherId: 1, className: 1, subject: 1 });

const AttendanceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    studentId: { type: String, required: true, trim: true, index: true },
    studentName: { type: String, default: '' },
    rollNo: { type: String, default: '' },
    className: { type: String, default: '', index: true },
    section: { type: String, default: 'A' },
    date: { type: String, required: true, trim: true, index: true },
    status: { type: String, enum: ['present', 'absent', 'late', 'leave', 'excused'], required: true },
    remarks: { type: String, default: '' },
    markedBy: { type: String, default: '' },
  },
  baseSchemaOptions('attendance')
);

AttendanceSchema.index({ schoolId: 1, studentId: 1, date: 1 }, { unique: true });
AttendanceSchema.index({ schoolId: 1, date: 1, className: 1 });

const FeeChallanSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    challanNo: { type: String, default: '', trim: true },
    studentId: { type: String, required: true, trim: true, index: true },
    studentName: { type: String, default: '' },
    rollNo: { type: String, default: '' },
    className: { type: String, default: '' },
    month: { type: String, required: true, trim: true },
    dueDate: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    lateFine: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['paid', 'pending', 'partial', 'overdue', 'waived'],
      default: 'pending',
      index: true,
    },
    paidDate: { type: String, default: '' },
    paymentMethod: { type: String, default: '' },
    notes: { type: String, default: '' },
    breakdown: { type: Schema.Types.Mixed, default: [] },
  },
  baseSchemaOptions('fee_challans')
);

FeeChallanSchema.index({ schoolId: 1, studentId: 1, month: 1 });
FeeChallanSchema.index({ schoolId: 1, status: 1, dueDate: 1 });

const PaymentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    challanId: { type: String, required: true, trim: true, index: true },
    studentId: { type: String, required: true, trim: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, default: 'cash', trim: true },
    referenceNo: { type: String, default: '', trim: true },
    receivedBy: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
  },
  baseSchemaOptions('payments')
);

PaymentSchema.index({ schoolId: 1, paidAt: -1 });

export const Student = mongoose.models.Student || mongoose.model('Student', StudentSchema);
export const Teacher = mongoose.models.Teacher || mongoose.model('Teacher', TeacherSchema);
export const SchoolClass =
  mongoose.models.SchoolClass || mongoose.model('SchoolClass', SchoolClassSchema);
export const Subject = mongoose.models.Subject || mongoose.model('Subject', SubjectSchema);
export const TeachingAssignment =
  mongoose.models.TeachingAssignment ||
  mongoose.model('TeachingAssignment', TeachingAssignmentSchema);
export const Attendance =
  mongoose.models.Attendance || mongoose.model('Attendance', AttendanceSchema);
export const FeeChallan =
  mongoose.models.FeeChallan || mongoose.model('FeeChallan', FeeChallanSchema);
export const Payment = mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
