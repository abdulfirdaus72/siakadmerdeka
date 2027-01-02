import type { LmsQuiz, QuizAttempt, QuizQuestion } from '../types/academic';

export interface SupabaseQuizRow {
  id: string;
  subject_id: string;
  class_id: string;
  tp_id: string;
  title: string;
  duration_minutes: number;
  questions: unknown;
  is_published: boolean;
  is_open: boolean;
  penalty_per_violation: number;
  quiz_created_at: string;
  owner_uid: string;
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseQuizAttemptRow {
  id: string;
  quiz_id: string;
  student_id: string;
  answers: unknown;
  score: number | string;
  raw_score?: number | string | null;
  correct_count: number;
  total_questions: number;
  violation_count?: number | null;
  penalty_points?: number | string | null;
  violation_log?: unknown;
  submitted_at: string;
  owner_uid: string;
  created_at?: string;
  updated_at?: string;
}

function clampStr(value: unknown, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

const META_ESSAY_ANSWERS = '__essayAnswers';
const META_ESSAY_GRADING = '__essayGrading';
const META_MCQ_SCORE = '__mcqScore';
const META_MCQ_MAX_SCORE = '__mcqMaxScore';
const META_MCQ_TOTAL = '__mcqTotalQuestions';
const META_ESSAY_SCORE = '__essayScore';
const META_ESSAY_MAX_SCORE = '__essayMaxScore';

export function sanitizeQuizAnswers(answers: unknown): Record<string, number> {
  const safe: Record<string, number> = {};
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return safe;
  Object.entries(answers as Record<string, unknown>)
    .slice(0, 120)
    .forEach(([key, val]) => {
      if (key.startsWith('__')) return;
      const cleanKey = clampStr(key, 128);
      const num = Number(val);
      if (cleanKey && Number.isFinite(num)) {
        safe[cleanKey] = Math.max(0, Math.floor(num));
      }
    });
  return safe;
}

export function sanitizeEssayAnswers(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const safe: Record<string, string> = {};
  Object.entries(raw as Record<string, unknown>)
    .slice(0, 50)
    .forEach(([key, val]) => {
      const cleanKey = clampStr(key, 128);
      if (cleanKey && typeof val === 'string') {
        safe[cleanKey] = val.slice(0, 2000);
      }
    });
  return Object.keys(safe).length > 0 ? safe : undefined;
}

export function sanitizeViolationLog(log: unknown): string[] | undefined {
  if (!Array.isArray(log) || log.length === 0) return undefined;
  const cleaned = log.map((item) => clampStr(item, 160)).filter(Boolean).slice(0, 20);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function mapSupabaseQuizRow(row: SupabaseQuizRow): LmsQuiz {
  return {
    id: clampStr(row.id, 128),
    subjectId: clampStr(row.subject_id, 128),
    classId: clampStr(row.class_id, 128),
    tpId: clampStr(row.tp_id, 128),
    title: clampStr(row.title, 200),
    durationMinutes: Math.round(clampNum(row.duration_minutes, 1, 180, 15)),
    questions: Array.isArray(row.questions) ? (row.questions as QuizQuestion[]) : [],
    isPublished: Boolean(row.is_published),
    isOpen: row.is_open === true,
    penaltyPerViolation: Math.round(clampNum(row.penalty_per_violation, 0, 50, 10)),
    createdAt: clampStr(row.quiz_created_at || row.created_at || new Date().toISOString(), 64),
  };
}

export function buildSupabaseQuizInsert(
  quiz: Omit<LmsQuiz, 'id' | 'createdAt'> & { createdAt?: string },
  id: string,
  ownerUid: string
): SupabaseQuizRow {
  const nowIso = new Date().toISOString();
  return {
    id: clampStr(id, 128),
    subject_id: clampStr(quiz.subjectId, 128),
    class_id: clampStr(quiz.classId, 128),
    tp_id: clampStr(quiz.tpId, 128),
    title: clampStr(quiz.title, 200),
    duration_minutes: Math.round(clampNum(quiz.durationMinutes, 1, 180, 15)),
    questions: quiz.questions.slice(0, 100),
    is_published: Boolean(quiz.isPublished),
    is_open: Boolean(quiz.isOpen),
    penalty_per_violation: Math.round(clampNum(quiz.penaltyPerViolation ?? 10, 0, 50, 10)),
    quiz_created_at: clampStr(quiz.createdAt || nowIso, 64),
    owner_uid: clampStr(ownerUid, 128),
    created_at: nowIso,
    updated_at: nowIso,
  };
}

export function buildSupabaseQuizUpdate(patch: {
  title: string;
  tpId: string;
  durationMinutes: number;
  isPublished: boolean;
  isOpen?: boolean;
  penaltyPerViolation?: number;
  questions: QuizQuestion[];
}): Partial<SupabaseQuizRow> {
  const payload: Partial<SupabaseQuizRow> = {
    title: clampStr(patch.title, 200),
    tp_id: clampStr(patch.tpId, 128),
    duration_minutes: Math.round(clampNum(patch.durationMinutes || 15, 1, 180, 15)),
    is_published: Boolean(patch.isPublished),
    questions: patch.questions.slice(0, 100),
    updated_at: new Date().toISOString(),
  };
  if (patch.isOpen !== undefined) {
    payload.is_open = Boolean(patch.isOpen);
  }
  if (patch.penaltyPerViolation !== undefined) {
    payload.penalty_per_violation = Math.round(clampNum(patch.penaltyPerViolation, 0, 50, 10));
  }
  return payload;
}

export function mapSupabaseAttemptRow(row: SupabaseQuizAttemptRow): QuizAttempt {
  const totalQuestions = Math.floor(clampNum(row.total_questions, 1, 100, 1));
  const correctCount = Math.floor(clampNum(row.correct_count, 0, totalQuestions, 0));
  const score = clampNum(row.score, 0, 100, 0);
  const rawScore =
    row.raw_score !== null && row.raw_score !== undefined
      ? clampNum(row.raw_score, 0, 100, score)
      : undefined;
  const violationCount = Math.floor(clampNum(row.violation_count ?? 0, 0, 100, 0));
  const penaltyPoints = clampNum(row.penalty_points ?? 0, 0, 100, 0);

  const rawAnswersObj =
    row.answers && typeof row.answers === 'object' && !Array.isArray(row.answers)
      ? (row.answers as Record<string, unknown>)
      : {};
  const essayAnswers = sanitizeEssayAnswers(rawAnswersObj[META_ESSAY_ANSWERS]);
  const essayGrading =
    rawAnswersObj[META_ESSAY_GRADING] &&
    typeof rawAnswersObj[META_ESSAY_GRADING] === 'object' &&
    !Array.isArray(rawAnswersObj[META_ESSAY_GRADING])
      ? (rawAnswersObj[META_ESSAY_GRADING] as QuizAttempt['essayGrading'])
      : undefined;
  const optNum = (key: string) => {
    const n = Number(rawAnswersObj[key]);
    return rawAnswersObj[key] !== undefined && Number.isFinite(n) ? Math.max(0, n) : undefined;
  };

  return {
    id: clampStr(row.id, 128),
    quizId: clampStr(row.quiz_id, 128),
    studentId: clampStr(row.student_id, 128),
    answers: sanitizeQuizAnswers(row.answers),
    essayAnswers,
    essayGrading,
    mcqScore: optNum(META_MCQ_SCORE),
    mcqMaxScore: optNum(META_MCQ_MAX_SCORE),
    mcqTotalQuestions: optNum(META_MCQ_TOTAL),
    essayScore: optNum(META_ESSAY_SCORE),
    essayMaxScore: optNum(META_ESSAY_MAX_SCORE),
    score,
    rawScore,
    correctCount,
    totalQuestions,
    violationCount,
    penaltyPoints,
    violationLog: sanitizeViolationLog(row.violation_log),
    submittedAt: clampStr(row.submitted_at || row.created_at || '', 64),
  };
}

export function buildSupabaseAttemptInsert(
  attempt: QuizAttempt,
  ownerUid: string
): SupabaseQuizAttemptRow {
  const nowIso = new Date().toISOString();
  const totalQuestions = Math.floor(clampNum(attempt.totalQuestions, 1, 100, 1));
  const correctCount = Math.floor(clampNum(attempt.correctCount, 0, totalQuestions, 0));
  const rawScore = clampNum(attempt.rawScore ?? attempt.score, 0, 100, 0);
  const penaltyPoints = clampNum(attempt.penaltyPoints ?? 0, 0, rawScore, 0);
  // Guarantee final score never drops below 0
  const score = Math.max(0, Math.min(100, rawScore - penaltyPoints));
  const violationCount = Math.floor(clampNum(attempt.violationCount ?? 0, 0, 100, 0));
  const violationLog = sanitizeViolationLog(attempt.violationLog);

  const packedAnswers: Record<string, unknown> = {
    ...sanitizeQuizAnswers(attempt.answers),
  };
  const safeEssay = sanitizeEssayAnswers(attempt.essayAnswers);
  if (safeEssay) {
    packedAnswers[META_ESSAY_ANSWERS] = safeEssay;
  }
  if (attempt.essayGrading && Object.keys(attempt.essayGrading).length > 0) {
    packedAnswers[META_ESSAY_GRADING] = attempt.essayGrading;
  }
  if (typeof attempt.mcqScore === 'number' && Number.isFinite(attempt.mcqScore)) {
    packedAnswers[META_MCQ_SCORE] = Math.max(0, Math.round(attempt.mcqScore));
  }
  if (typeof attempt.mcqMaxScore === 'number' && Number.isFinite(attempt.mcqMaxScore)) {
    packedAnswers[META_MCQ_MAX_SCORE] = Math.max(0, Math.round(attempt.mcqMaxScore));
  }
  if (typeof attempt.mcqTotalQuestions === 'number' && Number.isFinite(attempt.mcqTotalQuestions)) {
    packedAnswers[META_MCQ_TOTAL] = Math.max(0, Math.round(attempt.mcqTotalQuestions));
  }
  if (typeof attempt.essayScore === 'number' && Number.isFinite(attempt.essayScore)) {
    packedAnswers[META_ESSAY_SCORE] = Math.max(0, Math.round(attempt.essayScore));
  }
  if (typeof attempt.essayMaxScore === 'number' && Number.isFinite(attempt.essayMaxScore)) {
    packedAnswers[META_ESSAY_MAX_SCORE] = Math.max(0, Math.round(attempt.essayMaxScore));
  }

  return {
    id: clampStr(attempt.id, 128),
    quiz_id: clampStr(attempt.quizId, 128),
    student_id: clampStr(attempt.studentId, 128),
    answers: packedAnswers,
    score,
    raw_score: rawScore,
    correct_count: correctCount,
    total_questions: totalQuestions,
    violation_count: violationCount,
    penalty_points: penaltyPoints,
    violation_log: violationLog ?? null,
    submitted_at: clampStr(attempt.submittedAt || nowIso, 64),
    owner_uid: clampStr(ownerUid, 128),
    created_at: nowIso,
    updated_at: nowIso,
  };
}

export function formatSupabaseQuizError(
  error: unknown,
  action: 'memuat' | 'menyimpan' | 'memperbarui' | 'menghapus' | 'mereset' | 'mengirim'
): string {
  const obj = error && typeof error === 'object' ? (error as { code?: string; message?: string }) : {};
  const code = String(obj.code ?? '');
  const message = String(obj.message ?? (error instanceof Error ? error.message : ''));

  if (code === '23505') {
    return 'Anda sudah mengerjakan kuis ini. Hubungi guru untuk mereset nilai jika perlu mengulang.';
  }
  if (code === '42P01' || code === 'PGRST205') {
    return 'Tabel kuis di Supabase belum dibuat. Jalankan isi file supabase/schema.sql di SQL Editor Supabase terlebih dahulu.';
  }
  if (code === '42501' || /row-level security/i.test(message)) {
    return `Akses ditolak saat ${action} kuis di Supabase. Pastikan akun Anda sudah aktif dan Firebase Auth sudah diaktifkan di Third-Party Auth Supabase.${message ? ` [${message}]` : ''}`;
  }
  if (/jwt|invalid token|not authorized|no suitable key|jwk/i.test(message)) {
    return 'Verifikasi login Google/Firebase di Supabase gagal. Pastikan Provider Firebase (Project ID: gen-lang-client-0912988546) sudah ditambahkan di Authentication → Third-Party Auth Supabase.';
  }
  return `Gagal ${action} data kuis di Supabase${code ? ` (${code})` : ''}: ${message || 'terjadi gangguan koneksi.'}`;
}
