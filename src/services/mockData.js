/**
 * Production clean module — all demo/sample/mock arrays removed.
 * Only legitimate default system configuration (mockExamSettings) is preserved.
 * Export names are retained as empty structures strictly for module compatibility.
 */

const demoAttendanceRecords = [];
const demoClasses = [];
const demoStudents = [];
const demoTeachers = [];

const mockAttendanceRecords = [];
const mockAuditLogs = [];
const mockBlueprints = [];
const mockChapters = {};
const mockClasses = [];
const mockComplaints = [];
const mockExamMarksRecords = [];
const mockExaminations = [];
const mockFeeChallans = [];
const mockGeneratedPapers = [];
const mockItemAnalysis = [];
const mockOnlineExamAttempts = [];
const mockQuestions = [];
const mockSchools = [];
const mockStudentExamResults = {};
const mockStudents = [];
const mockStudyMaterials = [];
const mockTeachers = [];
const mockTeachingAssignments = [];
const mockTextbooks = [];
const mockUsers = {};
const mockWhatsAppDeliveries = [];

const mockExamSettings = {
  defaultPassingPercentage: 40,
  defaultDurationMinutes: 120,
  defaultTemplate: "Classic Board Pattern",
  showSchoolLogo: true,
  showSchoolSlogan: true,
  showWatermark: false,
  showWritingLinesForSubjective: true,
  writingLinesCountPerShortQuestion: 4,
  writingLinesCountPerLongQuestion: 12
};

export {
  demoAttendanceRecords,
  demoClasses,
  demoStudents,
  demoTeachers,
  mockAttendanceRecords,
  mockAuditLogs,
  mockBlueprints,
  mockChapters,
  mockClasses,
  mockComplaints,
  mockExamMarksRecords,
  mockExamSettings,
  mockExaminations,
  mockFeeChallans,
  mockGeneratedPapers,
  mockItemAnalysis,
  mockOnlineExamAttempts,
  mockQuestions,
  mockSchools,
  mockStudentExamResults,
  mockStudents,
  mockStudyMaterials,
  mockTeachers,
  mockTeachingAssignments,
  mockTextbooks,
  mockUsers,
  mockWhatsAppDeliveries
};
