# SchoolPro — Backend Integration Readiness Checklist

This document specifies the exact contract between the stabilized **SchoolPro** frontend (`src/`) and the upcoming backend API (`apps/api` or `/api/*`), ensuring drop-in integration without modifying frontend routes, components, or multi-tenant data isolation boundaries.

---

## 1. Frontend Modules, Services & Validation Contracts Ready for Binding

- **State Context (`src/context/SchoolDataContext.tsx`)**:
  Currently manages tenant-scoped entities (`schools`, `students`, `teachers`, `classes`, `teachingAssignments`, `attendanceRecords`, `feeChallans`, `examinations`, `studyMaterials`, `generatedPapers`, `onlineExamAttempts`, `marksRecords`, `examSettings`) and exposes `registerSchool`, `updateSchoolTheme`, `updateSchoolProfile`, CRUD handlers, and toast feedback. Replace `localStorage` initialization and synchronous state mutations with REST/tRPC API hooks backed by the database.
- **TypeScript Domain Models (`src/types/index.ts`)**:
  Shared contracts for `School`, `UserProfile`, `Student`, `Teacher`, `SchoolClass`, `TeachingAssignment`, `AttendanceEntry`, `StudentComplaint`, `FeeChallan`, `AuditLogItem`, `WhatsAppNotification`, `Examination`, `ExaminationScheduleItem`, `StudyMaterial`, `TextbookChapter`, `QuestionItem`, `PaperBlueprint`, `GeneratedQuestionPaper`, `GeneratedQuestion`, `OnlineExamAttempt`, `ExamMarksRecord`, and `ExamSettings`.
- **Validation Rules (`packages/validations/index.ts`)**:
  `validateQuestion(...)` and `validateBlueprint(...)` should be shared/enforced identically on backend controllers (`POST /api/questions`, `POST /api/blueprints`, `PATCH /api/papers/:id`).
- **AI Paper Generation Service (`src/services/aiPaperGenerator.ts`)**:
  `generateAIPaper(config: AIPaperGenerationConfig, school: School)` currently orchestrates prompt parameters and fallback generation client-side. In production, move `@google/genai` invocation to `POST /api/ai/generate-paper` using server-side `GEMINI_API_KEY` (never exposed in `VITE_*`).
- **PDF & Print Pipelines (`src/services/pdfGenerator.ts` & `@media print` in `src/index.css`)**:
  Supports `generateQuestionPaperPDF(...)` (jsPDF A4 output with school logo, slogan, watermark, sections, writing lines, and optional answer key) alongside multi-page print CSS for Report Cards and 3-Copy Bank Challans.

---

## 2. Authentication, Onboarding & Session Endpoints

The authentication UI (`src/components/shared/TenantLoginScreen.tsx`) implements all 5 commercial flows and awaits backend binding:

| Flow | Method & Endpoint | Request Payload | Expected Response / Side Effects |
| --- | --- | --- | --- |
| **Sign In** | `POST /api/auth/login` | `{ email, password, rememberMe, schoolId? }` | Sets `HttpOnly` secure refresh/access cookies (or JWT + refresh token); returns `{ user: UserProfile, school: School }`; returns `401` on bad credentials, `403` if school status is `suspended` or email unverified. |
| **School Registration (Signup)** | `POST /api/auth/register-school` | `{ schoolName, campusName, board, district, phone, adminName, email, password, acceptTerms }` | Creates `School` tenant (unique `schoolId` & generated `code`) + initial `school-admin` user inside a transaction; dispatches 6-digit verification code email; returns `{ school, user, verificationRequired: true }`. |
| **Verify Email** | `POST /api/auth/verify-email` | `{ email, code }` | Validates 6-digit OTP & expiry, marks `emailVerified = true`, issues authenticated session. |
| **Resend Verification Code** | `POST /api/auth/resend-verification` | `{ email }` | Rate-limited (30s cooldown on UI) OTP regeneration & email dispatch. |
| **Forgot Password** | `POST /api/auth/forgot-password` | `{ email }` | Dispatches time-limited reset token/link without leaking account existence in error copy. |
| **Reset Password** | `POST /api/auth/reset-password` | `{ email?, token, newPassword }` | Validates token & password strength rules (min 8 chars, mixed case + digit/symbol), hashes password (`argon2` / `bcrypt`), revokes prior sessions. |
| **Current Session / Logout** | `GET /api/auth/me` / `POST /api/auth/logout` | — | Hydrates `currentUser`, `activeSchool`, and `activeTheme`; `logout` clears cookies and writes audit log entry. |

---

## 3. Core Multi-Tenant REST API Endpoints Checklist

Every endpoint below (except `super-admin` cross-tenant routes) **must** extract `schoolId` from the verified session/JWT claim and enforce `WHERE school_id = :schoolId`:

- **Tenants & Branding (`Super Admin` / `School Admin`)**:
  - `GET /api/schools` (Super Admin only), `POST /api/schools` (Super Admin provision)
  - `GET /api/schools/:schoolId`, `PATCH /api/schools/:schoolId` (profile, slogan, board, session, default rules)
  - `PATCH /api/schools/:schoolId/theme` (`primaryColor`, `secondaryColor`, `accentColor`, `logoUrl`)
  - `PATCH /api/schools/:schoolId/status` (`active | pending | suspended`, Super Admin only)
- **Students & Admissions**:
  - `GET /api/students?class=&section=&status=&search=`
  - `POST /api/students` (single admission) & `POST /api/students/import` (bulk Excel/CSV roster import)
  - `GET /api/students/:id`, `PATCH /api/students/:id`, `DELETE /api/students/:id`
  - `GET /api/students/:id/complaints`, `POST /api/students/:id/complaints`, `PATCH /api/complaints/:id`
- **Faculty & Classes**:
  - `GET/POST/PATCH/DELETE /api/teachers`
  - `GET/POST/PATCH/DELETE /api/classes`
  - `GET/POST/DELETE /api/teaching-assignments`
- **Attendance**:
  - `GET /api/attendance?date=&class=&section=`
  - `POST /api/attendance/bulk` (mark all present / daily register save)
  - `PATCH /api/attendance/:id` (conditional fields: `absentReason`, `absentRemarks`, `delayMinutes`, `lateReason`, `leaveCategory`, `leaveApprovalStatus`, `leaveApprovedBy`)
- **Fees & Accounting**:
  - `GET /api/fees/challans`, `POST /api/fees/challans/batch-generate`
  - `PATCH /api/fees/challans/:id/mark-paid` (`paymentDate`, `paymentMethod`)
  - `GET /api/fees/structure`, `PUT /api/fees/structure`
- **Examinations, Study Material & AI Generation**:
  - `GET/POST/PATCH/DELETE /api/examinations` & `/api/examinations/:id/schedules`
  - `GET/POST/PATCH/DELETE /api/study-materials` (linked to textbook OCR & chapter extraction worker)
  - `POST /api/ai/generate-paper` (accepts `AIPaperGenerationConfig`, queries extracted textbook chapters/passages for `selectedMaterial.id`, invokes `@google/genai`, validates question structure, returns `GeneratedQuestionPaper`)
  - `GET/POST/PATCH/DELETE /api/papers`
  - `POST /api/papers/:id/approve` & `POST /api/papers/:id/publish`
  - `GET /api/online-exams/attempts`, `POST /api/online-exams/:paperId/submit` (server-side objective auto-grading & timer enforcement)
  - `GET/POST /api/marks` (bulk marks entry + grade/percentage calculation)
  - `GET/PUT /api/exam-settings`
- **Messaging & Audit Logs**:
  - `GET /api/notifications/whatsapp`, `POST /api/notifications/whatsapp/send`, `POST /api/notifications/whatsapp/retry`
  - `GET /api/audit-logs` (append-only server audit stream written by middleware on mutations)

---

## 4. Database Schema & Mandatory Tenant Isolation

- **Foreign Key Rule**: Every tenant-owned table (`users`, `students`, `teachers`, `classes`, `teaching_assignments`, `attendance_entries`, `student_complaints`, `fee_challans`, `examinations`, `examination_schedule_items`, `study_materials`, `textbook_chapters`, `questions`, `paper_blueprints`, `generated_question_papers`, `online_exam_attempts`, `exam_marks_records`, `exam_settings`, `whatsapp_notifications`, `audit_logs`) **must** define `school_id` (`NOT NULL`, indexed, foreign key to `schools.id`).
- **Composite Uniqueness**: Enforce uniqueness scoped per tenant rather than globally where applicable (e.g., `(school_id, roll_no, academic_session)`, `(school_id, admission_no)`, `(school_id, challan_number)`, `(school_id, employee_id)`).
- **Row-Level / Middleware Guard**: Reject any request where the target resource's `school_id` differs from `req.user.schoolId` (except `super-admin` global governance queries).

---

## 5. Role-Based Access Control (RBAC) Enforcement Matrix

| Role | Scope | Permitted Operations | Strictly Blocked |
| --- | --- | --- | --- |
| `super-admin` | Platform-wide | School provisioning, plan/status updates, platform analytics, read-only school theme preview, global audit inspection | Altering individual student grades or submitting student exam attempts |
| `school-admin` | Single `schoolId` | Full student/faculty/class CRUD, theme branding, exams, approvals, marks, fees, attendance, reports, WhatsApp queue | Accessing or mutating another `schoolId` |
| `teacher` | Single `schoolId` + assigned classes/subjects | Textbook upload, AI question/paper generation (`Draft` / `Pending Approval`), assigned class attendance & marks entry | Fee challans, school billing/theme config, deleting schools |
| `accountant` | Single `schoolId` | Fee challans, batch generation, payment marking, defaulter reminders, fee structure | Exams, question bank, academic grading |
| `receptionist` | Single `schoolId` | Admissions (`StudentAdmissionForm`), student directory edits, Excel import, attendance viewing | Marks editing, exam approvals, fee deletion |
| `student` | Single `schoolId` + `user.studentId` ONLY | View personal dashboard, personal attendance, personal published results/report cards, attempt assigned `Online` exams, view personal fee status | **Zero access** to admin tabs, other students' records, teacher banks, or `SchoolSettings` |

---

## 6. File Upload, AI Processing & PDF Pipeline Contracts

1. **Student Profile Photos & School Logos**:
   - Frontend enforces `< 50 KB` / image MIME checks (`image/jpeg`, `image/png`, `image/webp`, `image/svg+xml`).
   - Backend should accept multipart `FormData` (`POST /api/uploads/image`), sanitize filenames/SVG payloads, store in object storage (GCS / S3), and return a signed or CDN URL instead of base64 data URLs in DB rows.
2. **Textbook & Study Material Ingestion (C1)**:
   - `POST /api/study-materials/upload` (`multipart/form-data`, PDF up to 50 MB).
   - Queue background OCR/chapter-extraction worker (`processingStatus`: `Uploaded -> Processing -> Completed | Needs Review | Failed`), persisting `TextbookChapter[]` with `pageStart`, `pageEnd`, and `learningOutcomes[]` for grounded question generation.
3. **Server-Side AI Question Paper Generation (C2–C3)**:
   - Route `POST /api/ai/generate-paper` calls `@google/genai` with structured JSON schema output (`responseMimeType: "application/json"`), grounded strictly in the selected `StudyMaterial` chapters/passages and school `board` rules.
   - Persist draft directly into `generated_question_papers` with `version: 1`, `status: 'Draft'`, and source citations (`sourceTextbook`, `sourcePage`, `chapterTitle`).
4. **Official A4 PDF Generation**:
   - Keep `generateQuestionPaperPDF` (`src/services/pdfGenerator.ts`) available for instant browser A4 downloads (`Classic Board Pattern`, `Modern School Pattern`, `Minimal Print Pattern`), and optionally mirror server-side PDF rendering (`Puppeteer` / `@react-pdf`) for WhatsApp PDF attachments (`Send WhatsApp Report`, `Send Fee Challan`).
