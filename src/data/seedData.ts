import {
  AcademicUser,
  AcademicYear,
  AttendanceRecord,
  ExtracurricularRecord,
  GradeWeightConfig,
  LearningObjectiveTP,
  LmsAssignment,
  LmsMaterial,
  LmsQuiz,
  LmsSubmission,
  P5Assessment,
  ParentNotification,
  QuizAttempt,
  ReportCardNote,
  RoleDefinition,
  SchoolClass,
  StudentGradeRecord,
  Subject,
} from '../types/academic';

export const ROLES: RoleDefinition[] = [
  {
    id: 'admin',
    name: 'Admin / Operator Sekolah',
    shortLabel: 'Admin',
    description: 'Master data tahun ajaran, kelas, mapel, pengguna & bobot nilai',
  },
  {
    id: 'kepsek',
    name: 'Kepala Sekolah',
    shortLabel: 'Kepsek',
    description: 'Dashboard eksekutif kehadiran, progres e-Rapor & statistik nilai',
  },
  {
    id: 'guru',
    name: 'Guru Mata Pelajaran',
    shortLabel: 'Guru Mapel',
    description: 'Kelola materi/tugas/kuis LMS, presensi mapel & sinkronisasi e-Rapor',
  },
  {
    id: 'walikelas',
    name: 'Wali Kelas',
    shortLabel: 'Wali Kelas',
    description: 'Rekap presensi kelas, nilai P5, ekstrakurikuler & cetak Rapor PDF',
  },
  {
    id: 'siswa',
    name: 'Siswa',
    shortLabel: 'Siswa',
    description: 'Akses materi, kumpul tugas, kerjakan kuis, cek absen & lihat rapor',
  },
  {
    id: 'ortu',
    name: 'Orang Tua / Wali Murid',
    shortLabel: 'Orang Tua',
    description: 'Pantau kehadiran real-time, notifikasi absen, tugas & rapor anak',
  },
];

export const INITIAL_ACADEMIC_YEARS: AcademicYear[] = [];
export const INITIAL_USERS: AcademicUser[] = [];
export const INITIAL_CLASSES: SchoolClass[] = [];
export const INITIAL_SUBJECTS: Subject[] = [];
export const INITIAL_TPS: LearningObjectiveTP[] = [];
export const INITIAL_MATERIALS: LmsMaterial[] = [];
export const INITIAL_ASSIGNMENTS: LmsAssignment[] = [];
export const INITIAL_SUBMISSIONS: LmsSubmission[] = [];
export const INITIAL_QUIZZES: LmsQuiz[] = [];
export const INITIAL_QUIZ_ATTEMPTS: QuizAttempt[] = [];
export const INITIAL_ATTENDANCES: AttendanceRecord[] = [];
export const INITIAL_NOTIFICATIONS: ParentNotification[] = [];

export const INITIAL_WEIGHTS: GradeWeightConfig = {
  assignmentWeight: 35,
  quizWeight: 35,
  examWeight: 30,
};

export const INITIAL_GRADES: StudentGradeRecord[] = [];
export const INITIAL_P5_ASSESSMENTS: P5Assessment[] = [];
export const INITIAL_EXTRACURRICULARS: ExtracurricularRecord[] = [];
export const INITIAL_REPORT_NOTES: ReportCardNote[] = [];
