import {
  AcademicUser,
  AttendanceRecord,
  GradeWeightConfig,
  LearningObjectiveTP,
  LmsAssignment,
  LmsQuiz,
  LmsSubmission,
  QuizAttempt,
  QuizQuestion,
  SchoolClass,
  SchoolProfile,
  StudentBiodata,
  StudentGradeRecord,
} from '../types/academic';

export interface QuizEvaluation {
  score: number;
  correctCount: number;
  totalQuestions: number;
}

export function calculateQuizScore(
  questions: QuizQuestion[],
  answers: Record<string, number>
): QuizEvaluation {
  if (questions.length === 0) {
    return { score: 0, correctCount: 0, totalQuestions: 0 };
  }

  let correctCount = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctIndex) {
      correctCount += 1;
    }
  }

  const score = Math.round((correctCount / questions.length) * 100);
  return {
    score,
    correctCount,
    totalQuestions: questions.length,
  };
}

export interface QuizPenaltyEvaluation extends QuizEvaluation {
  rawScore: number;
  violationCount: number;
  penaltyPoints: number;
}

export function calculateQuizResult(
  questions: QuizQuestion[],
  answers: Record<string, number>,
  violationCount = 0,
  penaltyPerViolation = 10
): QuizPenaltyEvaluation {
  const base = calculateQuizScore(questions, answers);
  const safeViolations = Math.max(0, Math.min(100, Math.floor(Number.isFinite(violationCount) ? violationCount : 0)));
  const safePenaltyRate = Math.max(0, Math.min(50, Math.floor(Number.isFinite(penaltyPerViolation) ? penaltyPerViolation : 10)));
  const penaltyPoints = Math.min(base.score, safeViolations * safePenaltyRate);
  const finalScore = Math.max(0, base.score - penaltyPoints);

  return {
    score: finalScore,
    rawScore: base.score,
    correctCount: base.correctCount,
    totalQuestions: base.totalQuestions,
    violationCount: safeViolations,
    penaltyPoints,
  };
}

export function isAssignmentLate(deadlineIso: string, submittedAtIso: string): boolean {
  const deadlineTime = new Date(deadlineIso).getTime();
  const submittedTime = new Date(submittedAtIso).getTime();
  if (Number.isNaN(deadlineTime) || Number.isNaN(submittedTime)) {
    return false;
  }
  return submittedTime > deadlineTime;
}

export interface TpScoreSummary {
  tpId: string;
  code: string;
  description: string;
  assignmentAvg: number | null;
  quizAvg: number | null;
  effectiveScore: number;
}

export interface ComputedSubjectGrade {
  tpSummaries: TpScoreSummary[];
  formativeAvg: number;
  quizAvg: number;
  sasScore: number;
  finalScore: number;
  predicate: 'A' | 'B' | 'C' | 'D';
  autoDescription: string;
}

export function computeTpAverages(
  tpList: LearningObjectiveTP[],
  assignments: LmsAssignment[],
  submissions: LmsSubmission[],
  quizzes: LmsQuiz[],
  quizAttempts: QuizAttempt[],
  studentId: string,
  manualTpOverrides: Record<string, number> = {}
): TpScoreSummary[] {
  return tpList.map((tp) => {
    const tpAssignments = assignments.filter((a) => a.tpId === tp.id);
    const assignmentScores: number[] = [];
    for (const a of tpAssignments) {
      const sub = submissions.find(
        (s) => s.assignmentId === a.id && s.studentId === studentId && typeof s.score === 'number'
      );
      if (sub && typeof sub.score === 'number') {
        assignmentScores.push(sub.score);
      }
    }

    const tpQuizzes = quizzes.filter((q) => q.tpId === tp.id);
    const quizScores: number[] = [];
    for (const q of tpQuizzes) {
      const attempt = quizAttempts.find((qa) => qa.quizId === q.id && qa.studentId === studentId);
      if (attempt) {
        quizScores.push(attempt.score);
      }
    }

    const assignmentAvg =
      assignmentScores.length > 0
        ? Math.round(assignmentScores.reduce((acc, v) => acc + v, 0) / assignmentScores.length)
        : null;

    const quizAvg =
      quizScores.length > 0
        ? Math.round(quizScores.reduce((acc, v) => acc + v, 0) / quizScores.length)
        : null;

    const override = manualTpOverrides[tp.id];
    let effectiveScore = 0;

    if (typeof override === 'number' && !Number.isNaN(override)) {
      effectiveScore = Math.max(0, Math.min(100, Math.round(override)));
    } else if (assignmentAvg !== null && quizAvg !== null) {
      effectiveScore = Math.round((assignmentAvg + quizAvg) / 2);
    } else if (assignmentAvg !== null) {
      effectiveScore = assignmentAvg;
    } else if (quizAvg !== null) {
      effectiveScore = quizAvg;
    }

    return {
      tpId: tp.id,
      code: tp.code,
      description: tp.description,
      assignmentAvg,
      quizAvg,
      effectiveScore,
    };
  });
}

export function calculateWeightedFinalScore(
  formativeAvg: number,
  quizAvg: number,
  sasScore: number,
  weights: GradeWeightConfig
): number {
  const totalWeight = weights.assignmentWeight + weights.quizWeight + weights.examWeight;
  if (totalWeight <= 0) {
    return 0;
  }
  const weighted =
    (formativeAvg * weights.assignmentWeight +
      quizAvg * weights.quizWeight +
      sasScore * weights.examWeight) /
    totalWeight;
  return Math.round(weighted);
}

export function getGradePredicate(score: number): 'A' | 'B' | 'C' | 'D' {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  return 'D';
}

export function generateCompetencyDescription(
  studentName: string,
  subjectName: string,
  tpSummaries: TpScoreSummary[]
): string {
  const scoredTps = tpSummaries.filter((tp) => tp.effectiveScore > 0);
  if (scoredTps.length === 0) {
    return `${studentName} belum memiliki nilai Tujuan Pembelajaran yang tercatat pada mata pelajaran ${subjectName}.`;
  }

  const sorted = [...scoredTps].sort((a, b) => b.effectiveScore - a.effectiveScore);
  const highest = sorted[0];
  const lowest = sorted[sorted.length - 1];

  const firstName = studentName.split(' ')[0];

  if (sorted.length === 1 || highest.tpId === lowest.tpId) {
    return `Menunjukkan penguasaan yang ${highest.effectiveScore >= 85 ? 'sangat baik' : 'baik'} dalam ${highest.description.toLowerCase()} pada mata pelajaran ${subjectName}.`;
  }

  const highPhrase =
    highest.effectiveScore >= 88
      ? `Menunjukkan penguasaan sangat baik dalam ${highest.description.toLowerCase()}`
      : `Menunjukkan penguasaan baik dalam ${highest.description.toLowerCase()}`;

  const lowPhrase =
    lowest.effectiveScore < 75
      ? `, namun ${firstName} masih perlu pendampingan dalam ${lowest.description.toLowerCase()}.`
      : `, serta cukup baik dalam ${lowest.description.toLowerCase()}.`;

  return `${highPhrase}${lowPhrase}`;
}

export function computeSubjectGrade(
  studentName: string,
  subjectName: string,
  tpList: LearningObjectiveTP[],
  assignments: LmsAssignment[],
  submissions: LmsSubmission[],
  quizzes: LmsQuiz[],
  quizAttempts: QuizAttempt[],
  gradeRecord: StudentGradeRecord | undefined,
  weights: GradeWeightConfig,
  studentId: string
): ComputedSubjectGrade {
  const tpSummaries = computeTpAverages(
    tpList,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    studentId,
    gradeRecord?.manualTpOverrides ?? {}
  );

  const assignmentValues = tpSummaries
    .map((t) => t.assignmentAvg)
    .filter((v): v is number => v !== null);
  const quizValues = tpSummaries
    .map((t) => t.quizAvg)
    .filter((v): v is number => v !== null);

  const fallbackTpValues = tpSummaries
    .map((t) => t.effectiveScore)
    .filter((v) => v > 0);

  const fallbackMean =
    fallbackTpValues.length > 0
      ? Math.round(fallbackTpValues.reduce((a, b) => a + b, 0) / fallbackTpValues.length)
      : 0;

  const formativeAvg =
    assignmentValues.length > 0
      ? Math.round(assignmentValues.reduce((a, b) => a + b, 0) / assignmentValues.length)
      : fallbackMean;

  const quizAvg =
    quizValues.length > 0
      ? Math.round(quizValues.reduce((a, b) => a + b, 0) / quizValues.length)
      : fallbackMean;

  const sasScore = gradeRecord?.sasScore ?? fallbackMean;
  const finalScore = calculateWeightedFinalScore(formativeAvg, quizAvg, sasScore, weights);
  const autoDescription = generateCompetencyDescription(studentName, subjectName, tpSummaries);

  return {
    tpSummaries,
    formativeAvg,
    quizAvg,
    sasScore,
    finalScore,
    predicate: getGradePredicate(finalScore),
    autoDescription,
  };
}

export interface AttendanceStats {
  H: number;
  S: number;
  I: number;
  A: number;
  total: number;
  presentRate: number;
}

export function calculateAttendanceStats(
  records: AttendanceRecord[],
  studentId?: string
): AttendanceStats {
  const filtered = studentId ? records.filter((r) => r.studentId === studentId) : records;
  const counts = { H: 0, S: 0, I: 0, A: 0 };
  for (const r of filtered) {
    counts[r.status] += 1;
  }
  const total = filtered.length;
  const presentRate = total > 0 ? Math.round((counts.H / total) * 100) : 100;
  return {
    ...counts,
    total,
    presentRate,
  };
}

export interface ClassInputDraft {
  name: string;
  gradeLevel: number;
  program: 'Tanpa Program' | 'STEM';
  homeroomTeacherId: string;
  academicYearId: string;
}

export interface NormalizedClassInput {
  name: string;
  gradeLevel: 10 | 11 | 12;
  program: 'Tanpa Program' | 'STEM';
  homeroomTeacherId: string;
  academicYearId: string;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function normalizeClassInput(
  draft: ClassInputDraft
): ValidationResult<NormalizedClassInput> {
  const cleanName = draft.name.trim().slice(0, 40);
  if (!cleanName) {
    return {
      ok: false,
      error: 'Nama kelas wajib diisi (contoh: X-1 atau XI-STEM-1).',
    };
  }

  const gradeLevel: 10 | 11 | 12 =
    draft.gradeLevel === 10 || draft.gradeLevel === 11 || draft.gradeLevel === 12
      ? draft.gradeLevel
      : 11;

  const program: 'Tanpa Program' | 'STEM' =
    draft.program === 'Tanpa Program' || draft.program === 'STEM'
      ? draft.program
      : gradeLevel === 10
        ? 'Tanpa Program'
        : 'STEM';

  return {
    ok: true,
    data: {
      name: cleanName,
      gradeLevel,
      program,
      homeroomTeacherId: draft.homeroomTeacherId.trim().slice(0, 128),
      academicYearId: draft.academicYearId.trim().slice(0, 128),
    },
  };
}

export interface SubjectInputDraft {
  code: string;
  name: string;
  teacherId: string;
  hoursPerWeek: number;
  kktp: number;
  classIds: string[];
}

export interface NormalizedSubjectInput {
  code: string;
  name: string;
  teacherId: string;
  hoursPerWeek: number;
  kktp: number;
  classIds: string[];
}

export function normalizeSubjectInput(
  draft: SubjectInputDraft
): ValidationResult<NormalizedSubjectInput> {
  const cleanCode = draft.code.trim().toUpperCase().slice(0, 24);
  const cleanName = draft.name.trim().slice(0, 120);

  if (!cleanCode || !cleanName) {
    return {
      ok: false,
      error: 'Kode dan nama mata pelajaran wajib diisi.',
    };
  }

  const rawHours = Number.isFinite(draft.hoursPerWeek) ? Math.round(draft.hoursPerWeek) : 4;
  const hoursPerWeek = Math.max(1, Math.min(20, rawHours));

  const rawKktp = Number.isFinite(draft.kktp) ? Math.round(draft.kktp) : 75;
  const kktp = Math.max(50, Math.min(100, rawKktp));

  const classIds = Array.from(
    new Set(draft.classIds.map((id) => id.trim()).filter((id) => id.length > 0))
  ).slice(0, 50);

  return {
    ok: true,
    data: {
      code: cleanCode,
      name: cleanName,
      teacherId: draft.teacherId.trim().slice(0, 128),
      hoursPerWeek,
      kktp,
      classIds,
    },
  };
}

export interface TPInputDraft {
  subjectId: string;
  code: string;
  description: string;
}

export function normalizeTPInput(draft: TPInputDraft): ValidationResult<TPInputDraft> {
  const subjectId = String(draft.subjectId ?? '').trim().slice(0, 128);
  if (!subjectId) {
    return { ok: false, error: 'Pilih mata pelajaran terlebih dahulu.' };
  }

  const code = String(draft.code ?? '').replace(/\s+/g, ' ').trim();
  if (!code) {
    return { ok: false, error: 'Kode TP wajib diisi (contoh: TP.1).' };
  }
  if (code.length > 24) {
    return { ok: false, error: 'Kode TP maksimal 24 karakter.' };
  }

  const description = String(draft.description ?? '').replace(/\s+/g, ' ').trim();
  if (!description) {
    return { ok: false, error: 'Deskripsi Tujuan Pembelajaran wajib diisi.' };
  }
  if (description.length > 400) {
    return { ok: false, error: 'Deskripsi TP maksimal 400 karakter.' };
  }

  return {
    ok: true,
    data: {
      subjectId,
      code,
      description,
    },
  };
}

export interface ParsedStudentImportRow {
  rowNumber: number;
  name: string;
  identifier: string;
  nickname?: string;
  email?: string;
  classId?: string;
  className?: string;
  gender?: 'L' | 'P';
  studentBiodata?: StudentBiodata;
}

export interface StudentImportError {
  rowNumber: number;
  message: string;
}

export interface StudentImportParseResult {
  validRows: ParsedStudentImportRow[];
  errors: StudentImportError[];
}

export function normalizeStudentBiodata(
  draft?: Partial<StudentBiodata>
): StudentBiodata | undefined {
  if (!draft) return undefined;
  const clampOpt = (val: unknown, maxLen: number): string | undefined => {
    const cleaned = String(val ?? '').trim().slice(0, maxLen);
    return cleaned.length > 0 ? cleaned : undefined;
  };

  const normalized: StudentBiodata = {
    nis: clampOpt(draft.nis, 40),
    birthPlace: clampOpt(draft.birthPlace, 80),
    birthDate: clampOpt(draft.birthDate, 40),
    religion: clampOpt(draft.religion, 40),
    familyStatus: clampOpt(draft.familyStatus, 40),
    childOrder: clampOpt(draft.childOrder, 10),
    address: clampOpt(draft.address, 300),
    phone: clampOpt(draft.phone, 30),
    previousSchool: clampOpt(draft.previousSchool, 120),
    acceptedGrade: clampOpt(draft.acceptedGrade, 20),
    acceptedDate: clampOpt(draft.acceptedDate, 40),
    fatherName: clampOpt(draft.fatherName, 120),
    motherName: clampOpt(draft.motherName, 120),
    parentAddress: clampOpt(draft.parentAddress, 300),
    parentPhone: clampOpt(draft.parentPhone, 30),
    fatherOccupation: clampOpt(draft.fatherOccupation, 80),
    motherOccupation: clampOpt(draft.motherOccupation, 80),
    guardianName: clampOpt(draft.guardianName, 120),
    guardianAddress: clampOpt(draft.guardianAddress, 300),
    guardianPhone: clampOpt(draft.guardianPhone, 30),
    guardianOccupation: clampOpt(draft.guardianOccupation, 80),
  };

  const compact: StudentBiodata = {};
  (Object.keys(normalized) as (keyof StudentBiodata)[]).forEach((key) => {
    const val = normalized[key];
    if (val !== undefined) {
      compact[key] = val;
    }
  });

  return Object.keys(compact).length > 0 ? compact : undefined;
}

export function normalizeSchoolProfileInput(
  draft: Partial<SchoolProfile>
): ValidationResult<SchoolProfile> {
  const schoolName = String(draft.schoolName ?? '').trim().slice(0, 150);
  if (!schoolName) {
    return {
      ok: false,
      error: 'Nama sekolah wajib diisi (contoh: SMAN 1 CILILIN).',
    };
  }

  const educationLevel: SchoolProfile['educationLevel'] =
    draft.educationLevel === 'SMK' || draft.educationLevel === 'MA'
      ? draft.educationLevel
      : 'SMA';

  return {
    ok: true,
    data: {
      schoolName,
      educationLevel,
      npsn: String(draft.npsn ?? '').trim().slice(0, 30),
      nisNssNds: String(draft.nisNssNds ?? '').trim().slice(0, 50),
      address: String(draft.address ?? '').trim().slice(0, 250),
      village: String(draft.village ?? '').trim().slice(0, 100),
      district: String(draft.district ?? '').trim().slice(0, 100),
      city: String(draft.city ?? '').trim().slice(0, 100),
      province: String(draft.province ?? '').trim().slice(0, 100),
      website: String(draft.website ?? '').trim().slice(0, 200),
      email: String(draft.email ?? '').trim().slice(0, 200),
      principalName: String(draft.principalName ?? '').trim().slice(0, 120),
      principalNip: String(draft.principalNip ?? '').trim().slice(0, 64),
    },
  };
}

const ID_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatIndonesianDate(value?: string): string {
  const raw = (value ?? '').trim();
  if (!raw) return '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoMatch) {
    const year = isoMatch[1];
    const monthIdx = Number(isoMatch[2]) - 1;
    const day = isoMatch[3];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${ID_MONTHS[monthIdx]} ${year}`;
    }
  }
  return raw;
}

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\uFEFF]/g;

function cleanCellValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Number.isInteger(val)
      ? val.toLocaleString('en-US', { useGrouping: false })
      : String(val);
  }
  return String(val)
    .replace(INVISIBLE_CHARS_RE, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeHeaderCell(cell: unknown): string {
  return cleanCellValue(cell)
    .toLowerCase()
    .replace(/[*():/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildClassLookupKeys(raw: string): string[] {
  const cleaned = cleanCellValue(raw)
    .toLowerCase()
    .replace(/^(kelas|kls\.?)\s+/i, '')
    .trim();
  if (!cleaned) return [];

  const spaced = cleaned
    .replace(/[-_./]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const compact = spaced.replace(/[^a-z0-9]/g, '');

  const keys = new Set<string>([cleaned, spaced, compact]);

  // Normalize leading Roman <-> Arabic grade levels (XII <-> 12, XI <-> 11, X <-> 10)
  // Order longest prefix first so XI/XII are never misread as X.
  const swapLeadingGrade = (value: string): string[] => {
    const swapped: string[] = [];
    const romanMatch = /^(xii|xi|x)(?=$|\s|\d|[a-z]*\d)/.exec(value);
    if (romanMatch) {
      const rest = value.slice(romanMatch[1].length);
      const num = romanMatch[1] === 'xii' ? '12' : romanMatch[1] === 'xi' ? '11' : '10';
      if (romanMatch[1] === 'xii' || romanMatch[1] === 'xi' || rest === '' || !/^[a-z]/.test(rest)) {
        swapped.push(`${num}${rest}`);
      }
    }
    const arabicMatch = /^(12|11|10)(?=$|\s|\d|[a-z])/.exec(value);
    if (arabicMatch) {
      const rest = value.slice(arabicMatch[1].length);
      const rom = arabicMatch[1] === '12' ? 'xii' : arabicMatch[1] === '11' ? 'xi' : 'x';
      swapped.push(`${rom}${rest}`);
    }
    return swapped;
  };

  for (const variant of swapLeadingGrade(spaced)) {
    const vSpaced = variant.replace(/\s+/g, ' ').trim();
    const vCompact = vSpaced.replace(/[^a-z0-9]/g, '');
    if (vSpaced) keys.add(vSpaced);
    if (vCompact) keys.add(vCompact);
  }

  return Array.from(keys).filter(Boolean);
}

export function matchSchoolClass(
  rawClass: string,
  existingClasses: SchoolClass[]
): SchoolClass | undefined {
  const targetKeys = buildClassLookupKeys(rawClass);
  if (targetKeys.length === 0) return undefined;

  // Prefer exact trimmed lowercase match first
  const exactLower = cleanCellValue(rawClass).toLowerCase();
  const exact = existingClasses.find((c) => cleanCellValue(c.name).toLowerCase() === exactLower);
  if (exact) return exact;

  // Then check normalized separator-insensitive & Roman/Arabic keys
  const classIndex = new Map<string, SchoolClass>();
  for (const c of existingClasses) {
    for (const key of buildClassLookupKeys(c.name)) {
      if (!classIndex.has(key)) {
        classIndex.set(key, c);
      }
    }
  }

  for (const key of targetKeys) {
    const found = classIndex.get(key);
    if (found) return found;
  }

  return undefined;
}

const HEADER_SCORE_KEYWORDS = [
  'nama lengkap',
  'nama peserta didik',
  'nama siswa',
  'nama',
  'nisn',
  'nis',
  'nomor induk',
  'nama panggilan',
  'panggilan',
  'kelas',
  'rombel',
  'jenis kelamin',
  'kelamin',
  'l p',
  'agama',
  'alamat',
  'tempat lahir',
  'tanggal lahir',
  'nama ayah',
  'nama ibu',
  'email',
];

function detectHeaderRowIndex(rows: unknown[][]): { index: number; hasKnownHeader: boolean } {
  const scanLimit = Math.min(rows.length, 15);
  let bestIdx = 0;
  let bestScore = 0;

  for (let i = 0; i < scanLimit; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;
    const normalized = row.map(normalizeHeaderCell).filter(Boolean);
    if (normalized.length === 0) continue;

    let score = 0;
    let hasNameOrNisn = false;
    for (const cell of normalized) {
      if (cell.includes('nama') || cell.includes('nisn') || cell.includes('nomor induk')) {
        hasNameOrNisn = true;
      }
      if (HEADER_SCORE_KEYWORDS.some((kw) => cell === kw || cell.includes(kw))) {
        score += 1;
      }
    }

    if (hasNameOrNisn && score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return {
    index: bestScore >= 2 ? bestIdx : 0,
    hasKnownHeader: bestScore >= 2 || (
      Array.isArray(rows[0]) &&
      rows[0].map(normalizeHeaderCell).some(
        (h) =>
          h.includes('nama') ||
          h.includes('nisn') ||
          h.includes('panggilan') ||
          h.includes('email')
      )
    ),
  };
}

const PLACEHOLDER_EMAIL_VALUES = new Set([
  '-',
  '--',
  'n/a',
  'na',
  'none',
  'kosong',
  'tidak ada',
  'belum ada',
]);

function normalizeGenderValue(raw: string): 'L' | 'P' | undefined {
  const cleaned = raw.replace(/\./g, '').trim().toUpperCase();
  if (!cleaned) return undefined;
  if (
    cleaned === 'L' ||
    cleaned === 'LK' ||
    cleaned === 'LAKI' ||
    cleaned === 'LAKI-LAKI' ||
    cleaned === 'LAKI LAKI' ||
    cleaned === 'PRIA' ||
    cleaned === 'M' ||
    cleaned === 'MALE' ||
    cleaned === 'COWOK'
  ) {
    return 'L';
  }
  if (
    cleaned === 'P' ||
    cleaned === 'PR' ||
    cleaned === 'PEREMPUAN' ||
    cleaned === 'WANITA' ||
    cleaned === 'F' ||
    cleaned === 'FEMALE' ||
    cleaned === 'CEWEK'
  ) {
    return 'P';
  }
  return undefined;
}

export function parseStudentImportRows(
  rows: unknown[][],
  existingClasses: SchoolClass[],
  existingUsers: AcademicUser[],
  defaultClassId = ''
): StudentImportParseResult {
  if (!rows || rows.length === 0) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, message: 'File Excel kosong. Gunakan format template yang disediakan.' }],
    };
  }

  const { index: headerRowIndex, hasKnownHeader } = detectHeaderRowIndex(rows);
  const headerRow = rows[headerRowIndex] ?? [];
  const normalizedHeaders = headerRow.map(normalizeHeaderCell);

  const findOptionalCol = (aliases: string[], excludes: string[] = []): number => {
    const isExcluded = (h: string) => excludes.some((ex) => h.includes(ex));
    // 1. Exact match priority
    const exactIdx = normalizedHeaders.findIndex(
      (h) => h && !isExcluded(h) && aliases.some((a) => h === a)
    );
    if (exactIdx >= 0) return exactIdx;
    // 2. Starts-with match priority
    const startsIdx = normalizedHeaders.findIndex(
      (h) => h && !isExcluded(h) && aliases.some((a) => h.startsWith(`${a} `))
    );
    if (startsIdx >= 0) return startsIdx;
    // 3. Substring match fallback
    return normalizedHeaders.findIndex(
      (h) => h && !isExcluded(h) && aliases.some((a) => h.includes(a))
    );
  };

  const findCol = (aliases: string[], fallbackIndex: number, excludes: string[] = []): number => {
    const idx = findOptionalCol(aliases, excludes);
    return idx >= 0 ? idx : fallbackIndex;
  };

  const nameIdx = findCol(
    ['nama lengkap', 'nama peserta didik', 'nama siswa', 'nama'],
    0,
    ['panggilan', 'ayah', 'ibu', 'wali', 'sekolah']
  );
  const nisnIdx = findCol(['nisn', 'identifier', 'nip', 'nik'], 1);
  const nicknameIdx = hasKnownHeader
    ? findOptionalCol(['nama panggilan', 'panggilan', 'nickname'])
    : -1;
  const emailIdx = hasKnownHeader ? findOptionalCol(['email', 'e-mail', 'surel']) : 2;
  const classIdx = findCol(['kelas', 'rombel'], 3, ['diterima', 'asal']);
  const genderIdx = findCol(['jenis kelamin l p', 'jenis kelamin', 'kelamin', 'gender', 'jk', 'l p'], 4);

  const nisIdx = hasKnownHeader
    ? findOptionalCol(['nis', 'nomor induk'], ['nisn', 'nss', 'nds'])
    : -1;
  const birthPlaceIdx = findOptionalCol(['tempat lahir']);
  const birthDateIdx = findOptionalCol(['tanggal lahir', 'tgl lahir']);
  const religionIdx = findOptionalCol(['agama']);
  const familyStatusIdx = findOptionalCol(['status dalam keluarga', 'status keluarga']);
  const childOrderIdx = findOptionalCol(['anak ke']);
  const addressIdx = findOptionalCol(['alamat peserta didik', 'alamat siswa'], ['orang tua', 'ortu', 'wali']);
  const phoneIdx = findOptionalCol(
    ['no telepon siswa', 'telepon siswa', 'no hp siswa', 'hp siswa', 'no telepon', 'telp rumah'],
    ['orang tua', 'ortu', 'wali']
  );
  const prevSchoolIdx = findOptionalCol(['sekolah asal', 'asal sekolah']);
  const acceptedGradeIdx = findOptionalCol(['diterima di kelas', 'diterima kelas']);
  const acceptedDateIdx = findOptionalCol(['tanggal diterima', 'tgl diterima']);
  const fatherNameIdx = findOptionalCol(['nama ayah']);
  const motherNameIdx = findOptionalCol(['nama ibu']);
  const parentAddressIdx = findOptionalCol(['alamat orang tua', 'alamat ortu']);
  const parentPhoneIdx = findOptionalCol(['no telepon orang tua', 'telepon orang tua', 'telp orang tua', 'telp ortu', 'hp orang tua']);
  const fatherOccIdx = findOptionalCol(['pekerjaan ayah']);
  const motherOccIdx = findOptionalCol(['pekerjaan ibu']);
  const guardianNameIdx = findOptionalCol(['nama wali siswa', 'nama wali']);
  const guardianAddressIdx = findOptionalCol(['alamat wali peserta didik', 'alamat wali']);
  const guardianPhoneIdx = findOptionalCol(['no telepon wali', 'telepon wali', 'telp wali', 'hp wali']);
  const guardianOccIdx = findOptionalCol(['pekerjaan wali']);

  const startIndex = hasKnownHeader ? headerRowIndex + 1 : 0;

  const classById = new Map<string, SchoolClass>();
  for (const c of existingClasses) {
    classById.set(c.id, c);
  }

  const existingIdentifiers = new Set(
    existingUsers.map((u) => cleanCellValue(u.identifier).toLowerCase()).filter(Boolean)
  );
  const existingEmails = new Set(
    existingUsers.map((u) => cleanCellValue(u.email).toLowerCase()).filter(Boolean)
  );
  const seenIdentifiers = new Set<string>();
  const seenEmails = new Set<string>();

  const validRows: ParsedStudentImportRow[] = [];
  const errors: StudentImportError[] = [];

  const cellText = (row: unknown[], idx: number): string => {
    if (idx < 0) return '';
    return cleanCellValue(row[idx]);
  };

  for (let i = startIndex; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    const rowNumber = i + 1;
    const isRowEmpty = row.every((cell) => cleanCellValue(cell) === '');
    if (isRowEmpty) continue;

    const rawName = cellText(row, nameIdx);
    const rawIdentifier = cellText(row, nisnIdx);
    const rawNickname = cellText(row, nicknameIdx);
    const rawEmail = cellText(row, emailIdx);
    const rawClass = cellText(row, classIdx);
    const rawGender = cellText(row, genderIdx);

    const rowIssues: string[] = [];

    const name = rawName.slice(0, 120);
    if (!name) {
      rowIssues.push('Nama lengkap wajib diisi');
    }

    const identifier = rawIdentifier.slice(0, 64);
    if (!identifier) {
      rowIssues.push('NISN wajib diisi');
    } else {
      const idKey = identifier.toLowerCase();
      if (existingIdentifiers.has(idKey)) {
        rowIssues.push(`NISN "${identifier}" sudah terdaftar`);
      } else if (seenIdentifiers.has(idKey)) {
        rowIssues.push(`NISN "${identifier}" duplikat di dalam file`);
      }
    }

    let nickname = rawNickname ? rawNickname.slice(0, 80) : undefined;
    let email: string | undefined;
    if (rawEmail) {
      if (rawEmail.includes('@')) {
        const candidateEmail = rawEmail.slice(0, 200);
        if (candidateEmail.length < 3 || !candidateEmail.includes('.')) {
          rowIssues.push(`Format email "${candidateEmail}" tidak valid`);
        } else {
          const emailKey = candidateEmail.toLowerCase();
          if (existingEmails.has(emailKey)) {
            rowIssues.push(`Email "${candidateEmail}" sudah terdaftar`);
          } else if (seenEmails.has(emailKey)) {
            rowIssues.push(`Email "${candidateEmail}" duplikat di dalam file`);
          } else {
            email = candidateEmail;
          }
        }
      } else if (!nickname && !PLACEHOLDER_EMAIL_VALUES.has(rawEmail.toLowerCase())) {
        // Legacy template support: non-email text placed in old "Email *" column is treated as nickname for students.
        nickname = rawEmail.slice(0, 80);
      }
    }

    let resolvedClassId: string | undefined;
    let resolvedClassName: string | undefined;
    if (rawClass) {
      const matchedClass = matchSchoolClass(rawClass, existingClasses);
      if (!matchedClass) {
        rowIssues.push(
          `Kelas "${rawClass}" tidak ditemukan di Data Master. Sesuaikan dengan nama kelas aktif atau kosongkan kolom Kelas agar memakai Kelas Default.`
        );
      } else {
        resolvedClassId = matchedClass.id;
        resolvedClassName = matchedClass.name;
      }
    } else if (defaultClassId) {
      const fallbackClass = classById.get(defaultClassId);
      if (fallbackClass) {
        resolvedClassId = fallbackClass.id;
        resolvedClassName = fallbackClass.name;
      }
    }

    let gender: 'L' | 'P' | undefined;
    if (rawGender) {
      gender = normalizeGenderValue(rawGender);
      if (!gender) {
        rowIssues.push(`Jenis kelamin "${rawGender}" harus L atau P`);
      }
    }

    if (rowIssues.length > 0) {
      errors.push({
        rowNumber,
        message: rowIssues.join('; '),
      });
      continue;
    }

    seenIdentifiers.add(identifier.toLowerCase());
    if (email) {
      seenEmails.add(email.toLowerCase());
    }

    const studentBiodata = normalizeStudentBiodata({
      nis: cellText(row, nisIdx),
      birthPlace: cellText(row, birthPlaceIdx),
      birthDate: cellText(row, birthDateIdx),
      religion: cellText(row, religionIdx),
      familyStatus: cellText(row, familyStatusIdx),
      childOrder: cellText(row, childOrderIdx),
      address: cellText(row, addressIdx),
      phone: cellText(row, phoneIdx),
      previousSchool: cellText(row, prevSchoolIdx),
      acceptedGrade: cellText(row, acceptedGradeIdx),
      acceptedDate: cellText(row, acceptedDateIdx),
      fatherName: cellText(row, fatherNameIdx),
      motherName: cellText(row, motherNameIdx),
      parentAddress: cellText(row, parentAddressIdx),
      parentPhone: cellText(row, parentPhoneIdx),
      fatherOccupation: cellText(row, fatherOccIdx),
      motherOccupation: cellText(row, motherOccIdx),
      guardianName: cellText(row, guardianNameIdx),
      guardianAddress: cellText(row, guardianAddressIdx),
      guardianPhone: cellText(row, guardianPhoneIdx),
      guardianOccupation: cellText(row, guardianOccIdx),
    });

    validRows.push({
      rowNumber,
      name,
      identifier,
      nickname,
      email,
      classId: resolvedClassId,
      className: resolvedClassName,
      gender,
      studentBiodata,
    });
  }

  if (validRows.length === 0 && errors.length === 0) {
    errors.push({
      rowNumber: startIndex + 1,
      message: 'Belum ada baris data siswa pada file Excel yang diunggah.',
    });
  }

  return { validRows, errors };
}

export interface ParsedStudentEmailUpdateRow {
  rowNumber: number;
  studentId: string;
  studentName: string;
  identifier: string;
  className?: string;
  currentEmail?: string;
  newEmail: string;
}

export interface StudentEmailUnmatchedRow {
  rowNumber: number;
  identifier: string;
  email: string;
  reason: string;
}

export interface StudentEmailImportResult {
  updates: ParsedStudentEmailUpdateRow[];
  unchangedCount: number;
  skippedExistingCount: number;
  unmatchedRows: StudentEmailUnmatchedRow[];
  errors: StudentImportError[];
}

function canonicalDigitsKey(raw: string): string | null {
  const cleaned = raw.trim();
  if (!/^\d+$/.test(cleaned)) return null;
  const stripped = cleaned.replace(/^0+/, '');
  return stripped || '0';
}

function detectEmailHeaderRowIndex(rows: unknown[][]): {
  index: number;
  nisnIdx: number;
  emailIdx: number;
  hasKnownHeader: boolean;
} {
  const scanLimit = Math.min(rows.length, 15);
  let bestIndex = 0;
  let bestScore = 0;
  let bestNisnIdx = -1;
  let bestEmailIdx = -1;

  for (let i = 0; i < scanLimit; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;
    const normalized = row.map(normalizeHeaderCell);

    let nisnIdx = -1;
    let emailIdx = -1;
    for (let c = 0; c < normalized.length; c += 1) {
      const h = normalized[c];
      if (!h) continue;
      if (
        nisnIdx === -1 &&
        (h === 'nisn' ||
          h.includes('nisn') ||
          h === 'identifier' ||
          h.includes('nomor induk siswa nasional'))
      ) {
        nisnIdx = c;
      }
      if (
        emailIdx === -1 &&
        (h === 'email' ||
          h.includes('email') ||
          h.includes('e mail') ||
          h.includes('surel') ||
          h.includes('belajar id') ||
          h.includes('akun belajar') ||
          h.includes('alamat email'))
      ) {
        emailIdx = c;
      }
    }

    const score = (nisnIdx >= 0 ? 1 : 0) + (emailIdx >= 0 ? 1 : 0);
    if (score > bestScore && nisnIdx !== emailIdx) {
      bestScore = score;
      bestIndex = i;
      bestNisnIdx = nisnIdx;
      bestEmailIdx = emailIdx;
    }
    if (bestScore === 2) break;
  }

  if (bestScore === 2) {
    return {
      index: bestIndex,
      nisnIdx: bestNisnIdx,
      emailIdx: bestEmailIdx,
      hasKnownHeader: true,
    };
  }

  return {
    index: 0,
    nisnIdx: 0,
    emailIdx: 1,
    hasKnownHeader: false,
  };
}

export function parseStudentEmailImportRows(
  rows: unknown[][],
  existingUsers: AcademicUser[],
  existingClasses: SchoolClass[],
  options?: { overwriteExisting?: boolean }
): StudentEmailImportResult {
  const overwriteExisting = options?.overwriteExisting ?? true;
  if (!rows || rows.length === 0) {
    return {
      updates: [],
      unchangedCount: 0,
      skippedExistingCount: 0,
      unmatchedRows: [],
      errors: [
        {
          rowNumber: 1,
          message: 'File Excel kosong atau belum berisi data.',
        },
      ],
    };
  }

  const headerInfo = detectEmailHeaderRowIndex(rows);
  const startIndex = headerInfo.hasKnownHeader ? headerInfo.index + 1 : 0;

  const classMap = new Map<string, string>();
  for (const c of existingClasses) {
    classMap.set(c.id, c.name);
  }

  const students = existingUsers.filter((u) => u.roleId === 'siswa');
  const studentByExactNisn = new Map<string, AcademicUser[]>();
  const studentByNumericNisn = new Map<string, AcademicUser[]>();

  for (const student of students) {
    const exactKey = cleanCellValue(student.identifier).toLowerCase();
    if (exactKey) {
      const list = studentByExactNisn.get(exactKey) ?? [];
      list.push(student);
      studentByExactNisn.set(exactKey, list);
    }
    const numericKey = canonicalDigitsKey(cleanCellValue(student.identifier));
    if (numericKey) {
      const list = studentByNumericNisn.get(numericKey) ?? [];
      list.push(student);
      studentByNumericNisn.set(numericKey, list);
    }
  }

  const existingEmailOwner = new Map<string, string>();
  for (const user of existingUsers) {
    const emailKey = cleanCellValue(user.email).toLowerCase();
    if (emailKey) {
      existingEmailOwner.set(emailKey, user.id);
    }
  }

  const seenNisn = new Set<string>();
  const seenEmails = new Set<string>();
  const updates: ParsedStudentEmailUpdateRow[] = [];
  const unmatchedRows: StudentEmailUnmatchedRow[] = [];
  const errors: StudentImportError[] = [];
  let unchangedCount = 0;
  let skippedExistingCount = 0;

  for (let i = startIndex; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    const rowNumber = i + 1;
    const isRowEmpty = row.every((cell) => cleanCellValue(cell) === '');
    if (isRowEmpty) continue;

    const rawNisn = cleanCellValue(row[headerInfo.nisnIdx]).slice(0, 64);
    const rawEmail = cleanCellValue(row[headerInfo.emailIdx]).slice(0, 200);

    if (!rawNisn && !rawEmail) continue;

    if (!rawNisn) {
      errors.push({ rowNumber, message: 'NISN wajib diisi.' });
      continue;
    }

    if (!rawEmail || PLACEHOLDER_EMAIL_VALUES.has(rawEmail.toLowerCase())) {
      errors.push({ rowNumber, message: `Email untuk NISN "${rawNisn}" kosong.` });
      continue;
    }

    if (rawEmail.length < 3 || !rawEmail.includes('@') || !rawEmail.includes('.')) {
      errors.push({ rowNumber, message: `Format email "${rawEmail}" tidak valid.` });
      continue;
    }

    const nisnKey = rawNisn.toLowerCase();
    const numericNisnKey = canonicalDigitsKey(rawNisn);
    const dedupeNisnKey = numericNisnKey ?? nisnKey;

    if (seenNisn.has(dedupeNisnKey)) {
      errors.push({ rowNumber, message: `NISN "${rawNisn}" duplikat di dalam file.` });
      continue;
    }

    const emailKey = rawEmail.toLowerCase();
    if (seenEmails.has(emailKey)) {
      errors.push({ rowNumber, message: `Email "${rawEmail}" duplikat di dalam file.` });
      continue;
    }

    let matchedCandidates = studentByExactNisn.get(nisnKey);
    if ((!matchedCandidates || matchedCandidates.length === 0) && numericNisnKey) {
      matchedCandidates = studentByNumericNisn.get(numericNisnKey);
    }

    if (!matchedCandidates || matchedCandidates.length === 0) {
      seenNisn.add(dedupeNisnKey);
      seenEmails.add(emailKey);
      unmatchedRows.push({
        rowNumber,
        identifier: rawNisn,
        email: rawEmail,
        reason: 'NISN tidak ditemukan pada data siswa.',
      });
      continue;
    }

    if (matchedCandidates.length > 1) {
      errors.push({
        rowNumber,
        message: `NISN "${rawNisn}" cocok dengan lebih dari 1 siswa di database.`,
      });
      continue;
    }

    const student = matchedCandidates[0];
    const ownerOfEmail = existingEmailOwner.get(emailKey);
    if (ownerOfEmail && ownerOfEmail !== student.id) {
      errors.push({
        rowNumber,
        message: `Email "${rawEmail}" sudah digunakan oleh pengguna lain.`,
      });
      continue;
    }

    seenNisn.add(dedupeNisnKey);
    seenEmails.add(emailKey);

    const currentEmail = cleanCellValue(student.email);
    if (currentEmail.toLowerCase() === emailKey) {
      unchangedCount += 1;
      continue;
    }

    if (currentEmail && !overwriteExisting) {
      skippedExistingCount += 1;
      continue;
    }

    updates.push({
      rowNumber,
      studentId: student.id,
      studentName: student.name,
      identifier: student.identifier,
      className: student.classId ? classMap.get(student.classId) : undefined,
      currentEmail: currentEmail || undefined,
      newEmail: rawEmail,
    });
  }

  if (
    updates.length === 0 &&
    unchangedCount === 0 &&
    skippedExistingCount === 0 &&
    unmatchedRows.length === 0 &&
    errors.length === 0
  ) {
    errors.push({
      rowNumber: startIndex + 1,
      message: 'Belum ada pasangan NISN & Email yang ditemukan pada file Excel.',
    });
  }

  return {
    updates,
    unchangedCount,
    skippedExistingCount,
    unmatchedRows,
    errors,
  };
}

export function sortLearningObjectives(tps: LearningObjectiveTP[]): LearningObjectiveTP[] {
  return [...tps].sort((a, b) => {
    const codeCompare = a.code.trim().localeCompare(b.code.trim(), 'id', {
      numeric: true,
      sensitivity: 'base',
    });
    if (codeCompare !== 0) return codeCompare;
    return a.description.trim().localeCompare(b.description.trim(), 'id', {
      numeric: true,
      sensitivity: 'base',
    });
  });
}

export interface ParsedStudentNicknameUpdateRow {
  rowNumber: number;
  studentId: string;
  studentName: string;
  identifier: string;
  className?: string;
  currentNickname?: string;
  newNickname: string;
}

export interface StudentNicknameUnmatchedRow {
  rowNumber: number;
  identifier: string;
  nickname: string;
  reason: string;
}

export interface StudentNicknameImportResult {
  updates: ParsedStudentNicknameUpdateRow[];
  unchangedCount: number;
  skippedExistingCount: number;
  unmatchedRows: StudentNicknameUnmatchedRow[];
  errors: StudentImportError[];
}

function detectNicknameHeaderRowIndex(rows: unknown[][]): {
  index: number;
  nisnIdx: number;
  nicknameIdx: number;
  hasKnownHeader: boolean;
} {
  const scanLimit = Math.min(rows.length, 15);
  let bestIndex = 0;
  let bestScore = 0;
  let bestNisnIdx = -1;
  let bestNicknameIdx = -1;

  for (let i = 0; i < scanLimit; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length === 0) continue;
    const normalized = row.map(normalizeHeaderCell);

    let nisnIdx = -1;
    let nicknameIdx = -1;
    for (let c = 0; c < normalized.length; c += 1) {
      const h = normalized[c];
      if (!h) continue;
      if (
        nisnIdx === -1 &&
        (h === 'nisn' ||
          h.includes('nisn') ||
          h === 'identifier' ||
          h.includes('nomor induk siswa nasional'))
      ) {
        nisnIdx = c;
      }
      if (
        nicknameIdx === -1 &&
        (h === 'nama panggilan' ||
          h === 'panggilan' ||
          h.includes('panggilan') ||
          h === 'nickname' ||
          h.includes('nickname') ||
          h === 'sapaan' ||
          h.includes('nama sapaan'))
      ) {
        nicknameIdx = c;
      }
    }

    const score = (nisnIdx >= 0 ? 1 : 0) + (nicknameIdx >= 0 ? 1 : 0);
    if (score > bestScore && nisnIdx !== nicknameIdx) {
      bestScore = score;
      bestIndex = i;
      bestNisnIdx = nisnIdx;
      bestNicknameIdx = nicknameIdx;
    }
    if (bestScore === 2) break;
  }

  if (bestScore === 2) {
    return {
      index: bestIndex,
      nisnIdx: bestNisnIdx,
      nicknameIdx: bestNicknameIdx,
      hasKnownHeader: true,
    };
  }

  return {
    index: 0,
    nisnIdx: 0,
    nicknameIdx: 1,
    hasKnownHeader: false,
  };
}

export function parseStudentNicknameImportRows(
  rows: unknown[][],
  existingUsers: AcademicUser[],
  existingClasses: SchoolClass[],
  options?: { overwriteExisting?: boolean }
): StudentNicknameImportResult {
  const overwriteExisting = options?.overwriteExisting ?? true;
  if (!rows || rows.length === 0) {
    return {
      updates: [],
      unchangedCount: 0,
      skippedExistingCount: 0,
      unmatchedRows: [],
      errors: [
        {
          rowNumber: 1,
          message: 'File Excel kosong atau belum berisi data.',
        },
      ],
    };
  }

  const headerInfo = detectNicknameHeaderRowIndex(rows);
  const startIndex = headerInfo.hasKnownHeader ? headerInfo.index + 1 : 0;

  const classMap = new Map<string, string>();
  for (const c of existingClasses) {
    classMap.set(c.id, c.name);
  }

  const students = existingUsers.filter((u) => u.roleId === 'siswa');
  const studentByExactNisn = new Map<string, AcademicUser[]>();
  const studentByNumericNisn = new Map<string, AcademicUser[]>();

  for (const student of students) {
    const exactKey = cleanCellValue(student.identifier).toLowerCase();
    if (exactKey) {
      const list = studentByExactNisn.get(exactKey) ?? [];
      list.push(student);
      studentByExactNisn.set(exactKey, list);
    }
    const numericKey = canonicalDigitsKey(cleanCellValue(student.identifier));
    if (numericKey) {
      const list = studentByNumericNisn.get(numericKey) ?? [];
      list.push(student);
      studentByNumericNisn.set(numericKey, list);
    }
  }

  const seenNisn = new Set<string>();
  const updates: ParsedStudentNicknameUpdateRow[] = [];
  const unmatchedRows: StudentNicknameUnmatchedRow[] = [];
  const errors: StudentImportError[] = [];
  let unchangedCount = 0;
  let skippedExistingCount = 0;

  for (let i = startIndex; i < rows.length; i += 1) {
    const row = rows[i] ?? [];
    const rowNumber = i + 1;
    const isRowEmpty = row.every((cell) => cleanCellValue(cell) === '');
    if (isRowEmpty) continue;

    const rawNisn = cleanCellValue(row[headerInfo.nisnIdx]).slice(0, 64);
    const rawNickname = cleanCellValue(row[headerInfo.nicknameIdx]).slice(0, 80);

    if (!rawNisn && !rawNickname) continue;

    if (!rawNisn) {
      errors.push({ rowNumber, message: 'NISN wajib diisi.' });
      continue;
    }

    if (!rawNickname || PLACEHOLDER_EMAIL_VALUES.has(rawNickname.toLowerCase())) {
      errors.push({ rowNumber, message: `Nama panggilan untuk NISN "${rawNisn}" kosong.` });
      continue;
    }

    const nisnKey = rawNisn.toLowerCase();
    const numericNisnKey = canonicalDigitsKey(rawNisn);
    const dedupeNisnKey = numericNisnKey ?? nisnKey;

    if (seenNisn.has(dedupeNisnKey)) {
      errors.push({ rowNumber, message: `NISN "${rawNisn}" duplikat di dalam file.` });
      continue;
    }

    let matchedCandidates = studentByExactNisn.get(nisnKey);
    if ((!matchedCandidates || matchedCandidates.length === 0) && numericNisnKey) {
      matchedCandidates = studentByNumericNisn.get(numericNisnKey);
    }

    if (!matchedCandidates || matchedCandidates.length === 0) {
      seenNisn.add(dedupeNisnKey);
      unmatchedRows.push({
        rowNumber,
        identifier: rawNisn,
        nickname: rawNickname,
        reason: 'NISN tidak ditemukan pada data siswa.',
      });
      continue;
    }

    if (matchedCandidates.length > 1) {
      errors.push({
        rowNumber,
        message: `NISN "${rawNisn}" cocok dengan lebih dari 1 siswa di database.`,
      });
      continue;
    }

    const student = matchedCandidates[0];
    seenNisn.add(dedupeNisnKey);

    const currentNickname = cleanCellValue(student.nickname);
    if (currentNickname.toLowerCase() === rawNickname.toLowerCase()) {
      unchangedCount += 1;
      continue;
    }

    if (currentNickname && !overwriteExisting) {
      skippedExistingCount += 1;
      continue;
    }

    updates.push({
      rowNumber,
      studentId: student.id,
      studentName: student.name,
      identifier: student.identifier,
      className: student.classId ? classMap.get(student.classId) : undefined,
      currentNickname: currentNickname || undefined,
      newNickname: rawNickname,
    });
  }

  if (
    updates.length === 0 &&
    unchangedCount === 0 &&
    skippedExistingCount === 0 &&
    unmatchedRows.length === 0 &&
    errors.length === 0
  ) {
    errors.push({
      rowNumber: startIndex + 1,
      message: 'Belum ada pasangan NISN & Nama Panggilan yang ditemukan pada file Excel.',
    });
  }

  return {
    updates,
    unchangedCount,
    skippedExistingCount,
    unmatchedRows,
    errors,
  };
}

export function sortClassesNaturally<T extends { gradeLevel: number; name: string }>(
  items: T[]
): T[] {
  return items.slice().sort((a, b) => {
    if (a.gradeLevel !== b.gradeLevel) return a.gradeLevel - b.gradeLevel;
    return a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' });
  });
}

export function normalizeTargetClassIds(
  selectedIds: string[],
  availableClassIds: string[],
  fallbackClassId?: string
): string[] {
  const validSet = new Set(availableClassIds);
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const id of selectedIds) {
    if (!id || !validSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    cleaned.push(id);
  }
  if (cleaned.length === 0 && fallbackClassId && validSet.has(fallbackClassId)) {
    return [fallbackClassId];
  }
  return cleaned;
}


