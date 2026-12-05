export type RoleType =
  | 'super-admin'
  | 'school-admin'
  | 'teacher'
  | 'accountant'
  | 'receptionist'
  | 'student';

export type SchoolStatus = 'active' | 'pending' | 'suspended' | 'inactive' | 'deleted';

export type SubscriptionStatus =
  | 'active'
  | 'trial'
  | 'expiring_soon'
  | 'expired'
  | 'suspended'
  | 'cancelled';

export type ExpiredAccessPolicy = 'read_only' | 'grace_period' | 'blocked';

export type SchoolModuleKey =
  | 'students'
  | 'faculty'
  | 'classes'
  | 'admissions'
  | 'attendance'
  | 'fees'
  | 'examinations'
  | 'ai_paper_generator'
  | 'online_exams'
  | 'report_cards'
  | 'whatsapp_messaging'
  | 'analytics';

export interface SubscriptionPlan {
  id: string;
  name: string;
  code: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  maxStudents: number;
  maxTeachers: number;
  maxBranches: number;
  storageLimitMb: number;
  trialDays: number;
  enabledModules: SchoolModuleKey[];
  customRestrictions?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SchoolSubscription {
  id: string;
  schoolId: string;
  planId: string;
  planName: string;
  billingCycle: 'monthly' | 'annual' | 'custom' | 'trial';
  status: SubscriptionStatus;
  startDate: string;
  expiryDate: string;
  isTrial: boolean;
  discountPercent: number;
  complimentaryDays: number;
  amountPaid: number;
  expiredAccessPolicy: ExpiredAccessPolicy;
  gracePeriodDays: number;
  autoRenew: boolean;
  notes?: string;
  updatedAt: string;
}

export type SubscriptionHistoryAction =
  | 'assigned'
  | 'extended'
  | 'upgraded'
  | 'downgraded'
  | 'trial_enabled'
  | 'activated'
  | 'paused'
  | 'renewed'
  | 'cancelled'
  | 'discount_applied'
  | 'policy_updated'
  | 'dates_modified';

export interface SubscriptionHistoryEntry {
  id: string;
  schoolId: string;
  subscriptionId: string;
  action: SubscriptionHistoryAction;
  previousPlan?: string;
  newPlan?: string;
  previousExpiry?: string;
  newExpiry?: string;
  amountRecorded?: number;
  discountPercent?: number;
  complimentaryDays?: number;
  actorName: string;
  actorRole: string;
  notes: string;
  timestamp: string;
}

export interface SaasPlatformSettings {
  defaultExpiredAccessPolicy: ExpiredAccessPolicy;
  defaultGracePeriodDays: number;
  expiryWarningDays: number;
  allowSelfRegistrationTrial: boolean;
  defaultTrialDays: number;
}

export interface School {
  id: string;
  name: string;
  code: string;
  board: 'Federal Board (FBISE)' | 'Punjab Board' | 'Cambridge (CAIE)' | 'Sindh Board' | 'KPK Board';
  district: string;
  campusName: string;
  contactEmail: string;
  contactPhone: string;
  logoUrl?: string;
  studentsCount: number;
  teachersCount: number;
  classesCount: number;
  branchesCount?: number;
  storageUsedMb?: number;
  papersGenerated: number;
  status: SchoolStatus;
  subscriptionPlan: string;
  joinedDate: string;
  principalName: string;
  adminName?: string;
  adminEmail?: string;
  address: string;
  suspensionReason?: string;
  deletedAt?: string;
  deletedBy?: string;
  // Dynamic Branding & Settings
  slogan?: string;
  description?: string;
  website?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  whatsappGroupName?: string;
  whatsappGroupLink?: string;
  academicSession?: string;
  sessionStartDate?: string;
  sessionEndDate?: string;
  defaultAttendanceRules?: string;
  defaultFeeSettings?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  schoolId?: string;
  schoolName?: string;
  schoolLogo?: string;
  campusName?: string;
  avatarUrl?: string;
  designation?: string;
}

export interface StudentDocument {
  id: string;
  title: string;
  type: string;
  date: string;
  status: 'verified' | 'pending';
  fileSize?: string;
}

export interface Student {
  id: string;
  schoolId: string;
  rollNo: string;
  admissionNo: string;
  name: string;
  photoUrl?: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  bForm: string;
  religion?: string;
  bloodGroup?: string;
  admissionDate: string;
  academicSession: string;
  class: string;
  section: string;
  campus?: string;
  status: 'Active' | 'Inactive' | 'Left' | 'Suspended' | 'Alumni';
  previousSchool?: string;
  previousClass?: string;
  previousPerformance?: string;

  // Father / Guardian
  fatherName: string;
  fatherCnic: string;
  fatherOccupation: string;
  fatherPhone: string;
  fatherWhatsapp: string;
  fatherEmail?: string;
  guardianName?: string;
  contact?: string;

  // Mother
  motherName?: string;
  motherPhone?: string;
  motherOccupation?: string;

  // Address
  permanentAddress: string;
  currentAddress: string;
  city: string;
  emergencyContact: string;

  // Fees
  admissionFee: number;
  monthlyTuitionFee: number;
  otherCharges?: number;
  feeConcessionPercent?: number;
  feeStatus: 'paid' | 'partial' | 'due';
  outstandingBalance: number;

  // Summary
  attendanceRate: number;
  academicGrade: string;
  academicStanding?: string;
  examHistory?: StudentExamResult[];

  // Documents
  documents?: StudentDocument[];

  // Demo indicator
  isDemo?: boolean;
}

export interface Teacher {
  id: string;
  schoolId: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  qualification?: string;
  specialization?: string;
  designation?: string;
  roleTitle?: string;
  department?: string;
  campus?: string;
  experienceYears?: number;
  joiningDate?: string;
  salary?: number;
  subjects: string[];
  assignedClasses: string[];
  status: 'active' | 'inactive' | 'on_leave' | 'resigned';
  papersCreated: number;
  avatarUrl?: string;
  isDemo?: boolean;
}

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  gradeLevel: string;
  section: string;
  academicSession: string;
  classInchargeId: string;
  classInchargeName: string;
  classInchargePhone: string;
  subjects: string[];
  assignedTeacherIds?: string[];
  whatsappGroupLink?: string;
  description?: string;
  roomNumber?: string;
  studentCount: number;
  capacity?: number;
  isDemo?: boolean;
}

export interface TeachingAssignment {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName: string;
  teacherPhone: string;
  subjectId: string;
  subjectName: string;
  classId: string;
  className: string;
  section: string;
  academicSession: string;
  status: 'active' | 'inactive';
  weeklyPeriods?: number;
}

export interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  description?: string;
  duration?: number;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';

export interface AttendanceEntry {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  class: string;
  section: string;
  date: string;
  status: AttendanceStatus;
  markedAt?: string;
  checkInTime?: string;
  delayMinutes?: number;
  lateReason?: string;
  absentReason?: 'Sick' | 'Family issue' | 'Transportation issue' | 'No information received' | 'Other';
  absentRemarks?: string;
  leaveCategory?: 'Medical leave' | 'Family emergency' | 'Official school leave' | 'Personal' | 'Other';
  leaveReason?: string;
  leaveStartDate?: string;
  leaveEndDate?: string;
  leaveApprovalStatus?: 'Approved' | 'Pending' | 'Rejected';
  leaveApprovedBy?: string;
  remarks?: string;
  recordedBy?: string;
  isDemo?: boolean;
}

export interface StudentComplaint {
  id: string;
  schoolId: string;
  studentId: string;
  category: 'Academic' | 'Behavioral' | 'Uniform' | 'Attendance' | 'Late Arrival' | 'Disciplinary';
  title: string;
  description: string;
  date: string;
  reportedBy: string;
  status: 'Investigating' | 'Resolved' | 'Action Taken' | 'Dismissed';
  resolution?: string;
  disciplineAction?: string;
}

export interface StudentExamSubjectResult {
  subject: string;
  totalMarks: number;
  obtainedMarks: number;
  grade: string;
  remarks?: string;
}

export interface StudentExamResult {
  id: string;
  studentId: string;
  examName: string;
  session: string;
  date: string;
  subjects: StudentExamSubjectResult[];
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string;
  position?: string;
}

export interface Textbook {
  id: string;
  title: string;
  subject: string;
  grade: string;
  board: string;
  publisher: string;
  totalPages: number;
  totalChapters: number;
  indexedPassages: number;
  status: 'indexed' | 'processing' | 'needs_ocr_review';
  ocrAccuracy: number;
  language: 'English' | 'Urdu' | 'Bilingual';
  updatedAt: string;
}

export interface TextbookChapter {
  id: string;
  textbookId: string;
  chapterNumber: number;
  title: string;
  pageStart: number;
  pageEnd: number;
  learningOutcomes: string[];
  sectionsCount: number;
  passagesCount: number;
}

export interface QuestionItem {
  id: string;
  textbookId: string;
  chapterId: string;
  chapterTitle: string;
  pageRef: number;
  sourcePassageSnippet: string;
  type: 'mcq' | 'short' | 'long';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  bloomLevel: 'Remembering' | 'Understanding' | 'Applying' | 'Analyzing' | 'Evaluating' | 'Creating';
  marks: number;
  questionText: string;
  questionTextUrdu?: string;
  options?: string[];
  correctOptionIndex?: number;
  expectedAnswer?: string;
  markingScheme?: string[];
  validationStatus: 'verified' | 'flagged' | 'draft';
  similarityFlag?: boolean;
  similarToQuestionId?: string;
  discriminationIndex?: number;
  difficultyIndex?: number;
}

export interface PaperBlueprint {
  id: string;
  title: string;
  examType: 'First Term' | 'Mid-Term' | 'Final Examination' | 'Monthly Test';
  grade: string;
  subject: string;
  totalMarks: number;
  durationMinutes: number;
  boardPattern: 'Federal Board Pattern' | 'Cambridge Pattern' | 'Standard School Pattern';
  chapterWeightage: { chapterTitle: string; weightagePercent: number; marks: number }[];
  difficultyRatio: { easy: number; medium: number; hard: number };
  questionTypeBreakdown: { mcqMarks: number; shortMarks: number; longMarks: number };
  excludePreviousExamPapers: boolean;
  status: 'draft' | 'validated' | 'assembled';
  lastEdited: string;
}

export interface ItemAnalysisData {
  questionId: string;
  questionNumber: number;
  questionType: 'MCQ' | 'Short' | 'Long';
  topic: string;
  maxMarks: number;
  avgScore: number;
  difficultyPValue: number;
  discriminationIndexD: number;
  verdict: 'Excellent Discriminator' | 'Ideal Item' | 'Too Easy' | 'Too Hard' | 'Needs Revision';
  recommendation: string;
}

export interface FeeChallan {
  id: string;
  challanNumber: string;
  studentId?: string;
  studentName: string;
  rollNo: string;
  class: string;
  section: string;
  amount: number;
  dueDate: string;
  status: 'paid' | 'unpaid' | 'overdue';
  month: string;
  fatherPhone: string;
  paymentDate?: string;
  paymentMethod?: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  ipAddress: string;
  status: 'success' | 'warning' | 'alert';
  schoolId?: string;
  schoolName?: string;
  targetType?: string;
  targetId?: string;
  details?: string;
}

export interface WhatsAppNotification {
  id: string;
  recipientName: string;
  recipientPhone: string;
  type: 'Attendance Alert' | 'Fee Challan' | 'Exam Date Sheet' | 'Report Card';
  preview: string;
  status: 'Delivered' | 'Queued' | 'Failed';
  timestamp: string;
}

export type ExamType =
  | 'Monthly Test'
  | 'Weekly Test'
  | 'Midterm Examination'
  | 'Final Examination'
  | 'Annual Examination'
  | 'Mock Examination'
  | 'Practice Test'
  | 'Custom Examination';

export type ExamMode = 'Offline' | 'Online' | 'Hybrid';

export type PaperStatus =
  | 'Not Generated'
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Published'
  | 'Completed';

export interface ExaminationScheduleItem {
  id: string;
  examinationId: string;
  classId: string;
  className: string;
  section: string;
  subjectId: string;
  subjectName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  teacherId: string;
  teacherName: string;
  invigilatorName?: string;
  roomNumber?: string;
  mode: 'Offline' | 'Online';
  paperId?: string;
  paperStatus: PaperStatus;
}

export interface Examination {
  id: string;
  schoolId: string;
  name: string;
  type: ExamType;
  academicSession: string;
  description: string;
  startDate: string;
  endDate: string;
  status: 'Scheduled' | 'Ongoing' | 'Completed' | 'Draft';
  classes: string[];
  mode: ExamMode;
  schedules: ExaminationScheduleItem[];
  createdAt: string;
}

export interface StudyMaterial {
  id: string;
  schoolId: string;
  academicSession: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  bookTitle: string;
  authorPublisher?: string;
  fileName: string;
  fileType: 'PDF Textbook' | 'Chapter Notes' | 'Study Guide' | 'Question Bank PDF';
  fileSize: string;
  uploadDate: string;
  uploadedBy: string;
  processingStatus: 'Uploaded' | 'Processing' | 'Completed' | 'Needs Review' | 'Failed';
  chapterExtractionStatus: 'Completed' | 'In Progress' | 'Pending' | 'Failed';
  ocrAccuracy: number;
  language: 'English' | 'Urdu' | 'Bilingual';
  chapters: TextbookChapter[];
  processingErrors?: string[];
}

export interface PaperSection {
  id: string;
  name: string; // e.g. "SECTION A — MULTIPLE CHOICE QUESTIONS"
  type: 'mcq' | 'short' | 'long' | 'mixed';
  instructions: string;
  totalQuestions: number;
  attemptQuestions?: number;
  marksPerQuestion: number;
  totalMarks: number;
}

export interface GeneratedQuestion {
  id: string;
  paperId?: string;
  sectionId: string;
  sectionName: string;
  questionNumber: number;
  type: 'mcq' | 'short' | 'long' | 'fill_in_the_blanks' | 'true_false';
  questionText: string;
  questionTextUrdu?: string;
  options?: string[];
  correctOptionIndex?: number;
  expectedAnswer: string;
  markingScheme: string[];
  marks: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  chapterTitle: string;
  sourceTextbook: string;
  sourcePage: number;
  learningOutcome: string;
}

export type PDFTemplateType =
  | 'Classic Board Pattern'
  | 'Modern School Pattern'
  | 'Minimal Print Pattern';

export interface GeneratedQuestionPaper {
  id: string;
  schoolId: string;
  examinationId?: string;
  examinationName: string;
  academicSession: string;
  classId: string;
  className: string;
  section: string;
  subjectName: string;
  paperTitle: string;
  examDate: string;
  startTime: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  difficultyDistribution: { easy: number; medium: number; hard: number };
  sections: PaperSection[];
  questions: GeneratedQuestion[];
  selectedChapters: string[];
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Published';
  approvedBy?: string;
  approvedAt?: string;
  language: 'English' | 'Urdu' | 'Bilingual';
  template: PDFTemplateType;
  version: number;
  createdAt: string;
}

export interface OnlineExamAttempt {
  id: string;
  schoolId: string;
  examinationId: string;
  scheduleId: string;
  paperId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  className: string;
  section: string;
  status: 'Not Started' | 'In Progress' | 'Submitted' | 'Time Expired';
  startedAt?: string;
  submittedAt?: string;
  answers: Record<string, string | number>;
  objectiveScore: number;
  subjectiveScore?: number;
  totalScore: number;
  totalMarks: number;
  autoGraded: boolean;
}

export interface ExamMarksRecord {
  id: string;
  schoolId: string;
  examinationId: string;
  scheduleId: string;
  subjectName: string;
  className: string;
  section: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  totalMarks: number;
  obtainedMarks: number;
  isAbsent: boolean;
  percentage: number;
  grade: string;
  isPassed: boolean;
  remarks?: string;
  updatedAt: string;
}

export interface ExamSettings {
  defaultPassingPercentage: number;
  defaultDurationMinutes: number;
  defaultTemplate: PDFTemplateType;
  showSchoolLogo: boolean;
  showSchoolSlogan: boolean;
  showWatermark: boolean;
  showWritingLinesForSubjective: boolean;
  writingLinesCountPerShortQuestion: number;
  writingLinesCountPerLongQuestion: number;
}

