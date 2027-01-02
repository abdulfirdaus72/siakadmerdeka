export type RoleId = 'admin' | 'kepsek' | 'guru' | 'walikelas' | 'siswa' | 'ortu';
export type AccountRole = RoleId | 'pending';
export type AccountStatus = 'active' | 'pending' | 'blocked';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: AccountRole;
  status: AccountStatus;
  linkedUserId?: string;
  linkedChildId?: string;
  note?: string;
}

export interface AccessSettings {
  allowedDomains: string[];
  requireDomainMatch: boolean;
}

export interface RoleDefinition {
  id: RoleId;
  name: string;
  shortLabel: string;
  description: string;
}

export interface StudentBiodata {
  nis?: string;
  birthPlace?: string;
  birthDate?: string;
  religion?: string;
  familyStatus?: string;
  childOrder?: string;
  address?: string;
  phone?: string;
  previousSchool?: string;
  acceptedGrade?: string;
  acceptedDate?: string;
  fatherName?: string;
  motherName?: string;
  parentAddress?: string;
  parentPhone?: string;
  fatherOccupation?: string;
  motherOccupation?: string;
  guardianName?: string;
  guardianAddress?: string;
  guardianPhone?: string;
  guardianOccupation?: string;
}

export interface SchoolProfile {
  schoolName: string;
  educationLevel: 'SMA' | 'SMK' | 'MA';
  npsn: string;
  nisNssNds: string;
  address: string;
  village: string;
  district: string;
  city: string;
  province: string;
  website: string;
  email: string;
  principalName: string;
  principalNip: string;
}

export interface AcademicUser {
  id: string;
  roleId: RoleId;
  name: string;
  identifier: string; // NIP, NISN, or NIK
  email?: string;
  nickname?: string; // Nama panggilan (khusus biodata siswa)
  classId?: string; // For siswa or walikelas
  subjectIds?: string[]; // For guru
  childId?: string; // For ortu
  gender?: 'L' | 'P';
  studentBiodata?: StudentBiodata;
}

export interface AcademicYear {
  id: string;
  yearLabel: string; // e.g., "2026/2027"
  semester: 'Ganjil' | 'Genap';
  phase: 'E' | 'F';
  isActive: boolean;
}

export interface SchoolClass {
  id: string;
  name: string; // e.g., "X-1", "XI-STEM-1"
  gradeLevel: 10 | 11 | 12;
  program: 'Tanpa Program' | 'STEM';
  homeroomTeacherId: string;
  academicYearId: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  teacherId: string;
  classIds: string[];
  hoursPerWeek: number;
  kktp: number; // Kriteria Ketercapaian Tujuan Pembelajaran (e.g., 75)
}

export interface LmsMaterial {
  id: string;
  subjectId: string;
  classId: string;
  teacherId: string;
  tpId: string;
  title: string;
  summary: string;
  resourceType: 'Teks' | 'Tautan' | 'Dokumen PDF' | 'Video';
  resourceUrl?: string;
  attachmentName?: string;
  publishedAt: string;
}

export interface LmsAssignment {
  id: string;
  subjectId: string;
  classId: string;
  teacherId: string;
  tpId: string;
  title: string;
  instructions: string;
  deadline: string; // ISO string
  maxScore: number;
  interactiveUrl?: string; // Optional same-origin /assets/... or https:// simulation URL
  interactiveTitle?: string; // Friendly display name of embedded simulation
  singleAttempt?: boolean; // true = students can submit once only
  createdAt: string;
}

export type SubmissionStatus = 'Belum Dikumpulkan' | 'Terkumpul' | 'Terlambat' | 'Dinilai';

export interface LmsSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  submittedAt: string;
  answerText: string;
  attachmentName?: string;
  attachmentUrl?: string;
  status: Exclude<SubmissionStatus, 'Belum Dikumpulkan'>;
  score?: number;
  feedback?: string;
}

export interface QuizEssayPart {
  id: string;
  label: string;
  prompt: string;
  maxPoints: number;
  placeholder?: string;
  rubricKeywords?: string[];
}

export interface EssayPartScore {
  partId: string;
  label: string;
  score: number;
  maxPoints: number;
  feedback: string;
}

export interface EssayAutoGradeResult {
  totalScore: number;
  maxScore: number;
  parts: EssayPartScore[];
  isComplete: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  type?: 'mcq' | 'essay';
  points?: number;
  iktp?: string;
  explanation?: string;
  essayParts?: QuizEssayPart[];
  rubricKey?: 'sk1_q9';
}

export interface LmsQuiz {
  id: string;
  subjectId: string;
  classId: string;
  tpId: string;
  title: string;
  durationMinutes: number;
  questions: QuizQuestion[];
  isPublished: boolean;
  isOpen?: boolean; // true = siswa bisa mulai (Mulai), false/undefined = dijeda guru (Pause)
  penaltyPerViolation?: number; // pengurangan poin per pelanggaran fokus (default 10)
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  answers: Record<string, number>;
  essayAnswers?: Record<string, string>; // key: `${questionId}:${partId}`
  essayGrading?: Record<string, EssayAutoGradeResult>; // key: questionId
  mcqScore?: number;
  mcqMaxScore?: number;
  mcqTotalQuestions?: number;
  essayScore?: number;
  essayMaxScore?: number;
  score: number; // skor akhir setelah pengurangan pelanggaran
  rawScore?: number; // skor awal sebelum pengurangan
  correctCount: number;
  totalQuestions: number;
  violationCount?: number;
  penaltyPoints?: number;
  violationLog?: string[];
  submittedAt: string;
}

export type AttendanceStatus = 'H' | 'S' | 'I' | 'A';

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  classId: string;
  subjectId?: string;
  studentId: string;
  status: AttendanceStatus;
  note?: string;
  recordedBy: string;
}

export interface ParentNotification {
  id: string;
  parentId: string;
  studentId: string;
  attendanceId: string;
  date: string;
  status: Exclude<AttendanceStatus, 'H'>;
  subjectName: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

export interface LearningObjectiveTP {
  id: string;
  subjectId: string;
  code: string; // e.g., "TP.1"
  description: string;
}

export interface GradeWeightConfig {
  assignmentWeight: number; // % Formatif / Tugas LMS
  quizWeight: number; // % Kuis / Sumatif Lingkup Materi
  examWeight: number; // % Sumatif Akhir Semester (SAS)
}

export interface StudentGradeRecord {
  id: string;
  studentId: string;
  subjectId: string;
  classId: string;
  sasScore: number; // Sumatif Akhir Semester (editable by guru)
  manualTpOverrides: Record<string, number>; // optional overrides per TP
  customDescription?: string; // Guru-edited capaian kompetensi
  isFinalized: boolean;
}

export interface P5Assessment {
  id: string;
  studentId: string;
  classId: string;
  projectTitle: string;
  dimension:
    | 'Beriman, Bertakwa kepada Tuhan YME & Berakhlak Mulia'
    | 'Bernalar Kritis'
    | 'Gotong Royong'
    | 'Mandiri'
    | 'Kreatif'
    | 'Berkebinekaan Global';
  rating: 'BB' | 'MB' | 'BSH' | 'SB'; // Belum Berkembang, Mulai Berkembang, Berkembang Sesuai Harapan, Sangat Berkembang
  note: string;
}

export interface ExtracurricularRecord {
  id: string;
  studentId: string;
  classId: string;
  activityName: string;
  predicate: 'Sangat Baik' | 'Baik' | 'Cukup';
  description: string;
}

export interface ReportCardNote {
  studentId: string;
  classId: string;
  homeroomNote: string;
  decision: 'Naik ke Kelas XII' | 'Lulus' | 'Proses Verifikasi';
  verifiedByHomeroom: boolean;
  verifiedAt?: string;
}
