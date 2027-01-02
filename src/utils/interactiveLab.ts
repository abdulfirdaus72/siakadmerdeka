import {
  AcademicUser,
  LearningObjectiveTP,
  LmsAssignment,
  LmsQuiz,
  LmsSubmission,
  QuizAttempt,
  SchoolClass,
} from '../types/academic';
import { computeTpAverages, sortClassesNaturally, TpScoreSummary } from './academicLogic';

export const LAB_SK1_VIRTUAL_PATH = '/assets/aistudio/lab-komputer-virtual-sk1-v2_8311e3df.html';
export const LAB_SK1_VIRTUAL_TITLE = 'Lab Komputer Virtual SK.1';

export const LAB_MESSAGE_READY = 'siakad-lab-ready';
export const LAB_MESSAGE_INIT = 'siakad-lab-init';
export const LAB_MESSAGE_RESULT = 'siakad-lab-result';
export const LAB_MESSAGE_SAVED = 'siakad-lab-saved';
export const LAB_MESSAGE_SAVE_ERROR = 'siakad-lab-save-error';

export interface LabStudentRosterEntry {
  id: string;
  name: string;
  nisn: string;
  classId: string;
  className: string;
}

export interface LabClassRosterOption {
  id: string;
  name: string;
  students: LabStudentRosterEntry[];
}

export interface LabInitPayload {
  type: typeof LAB_MESSAGE_INIT;
  mode: 'siakad';
  assignmentId: string;
  assignmentTitle: string;
  lockedToStudent: boolean;
  alreadySubmitted: boolean;
  existingScore: number | null;
  existingSummary: string;
  selectedClassId: string;
  selectedStudentId: string;
  classes: LabClassRosterOption[];
}

export interface ValidatedLabResult {
  studentId: string;
  classId: string;
  nama: string;
  kelas: string;
  nisn: string;
  eksplorasi: number;
  skorKlasifikasi: number;
  skorKasus: number;
  totalSkor: number;
  statusIktp: string;
  iktpTercapai: string;
  hintDipakai: number;
  salah: number;
  durasi: string;
  catatan: string;
}

export interface ParsedLabSummary {
  totalSkor: number | null;
  eksplorasi: number | null;
  skorKlasifikasi: number | null;
  skorKasus: number | null;
  statusIktp: string;
  iktpTercapai: string;
  hintDipakai: number | null;
  salah: number | null;
  durasi: string;
  catatan: string;
}

/**
 * Only allow same-origin `/assets/...` HTML assets (without traversal) or `https://` URLs.
 */
export function isSafeInteractiveUrl(raw?: string): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;

  if (trimmed.startsWith('/assets/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..') || trimmed.includes('\\')) {
      return false;
    }
    return /^\/assets\/[a-zA-Z0-9._\-/]+$/.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Match classes from X 09 through X 12 across common naming variations
 * (e.g., "X 09", "X-09", "X 9", "X-9", "X-10", "X 11", "X 12", "10-09", "Kelas X 12").
 */
export function isLabX09ToX12Class(className: string): boolean {
  const cleaned = className
    .trim()
    .toUpperCase()
    .replace(/^(KELAS|KLS\.?)\s+/, '')
    .replace(/[._/]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  const match = /^(?:X|10)[\s-]*(0?9|10|11|12)$/.exec(cleaned);
  return Boolean(match);
}

function extractLabClassNumber(className: string): number {
  const match = /(0?9|10|11|12)\s*$/.exec(className.trim());
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

/**
 * Returns classes between X 09 and X 12 sorted naturally.
 */
export function filterClassesX09ToX12(classes: SchoolClass[]): SchoolClass[] {
  const matched = classes.filter((c) => isLabX09ToX12Class(c.name));
  return sortClassesNaturally(matched).sort(
    (a, b) => extractLabClassNumber(a.name) - extractLabClassNumber(b.name)
  );
}

/**
 * Builds the class + student roster payload sent into the embedded Lab SK.1 iframe.
 * - For regular students (`!allowFullRoster`), strictly includes only the active student's own record.
 * - For staff/admin preview, includes classes X 09–X 12 from the database (or falls back to
 *   the active student's class if the school uses different naming), with each student's NISN
 *   included in the data payload (hidden from student UI inside the simulation).
 */
export function buildLabInitPayload(params: {
  assignmentId: string;
  assignmentTitle: string;
  classes: SchoolClass[];
  users: AcademicUser[];
  activeUser: AcademicUser;
  allowFullRoster: boolean;
  existingSubmission?: LmsSubmission;
}): LabInitPayload {
  const {
    assignmentId,
    assignmentTitle,
    classes,
    users,
    activeUser,
    allowFullRoster,
    existingSubmission,
  } = params;

  const targetClasses = filterClassesX09ToX12(classes);
  const students = users.filter((u) => u.roleId === 'siswa');

  let classOptions: LabClassRosterOption[] = [];

  if (allowFullRoster) {
    const candidateClasses =
      targetClasses.length > 0 ? targetClasses : sortClassesNaturally(classes);

    classOptions = candidateClasses.map((cls) => ({
      id: cls.id,
      name: cls.name,
      students: students
        .filter((stu) => stu.classId === cls.id)
        .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }))
        .map((stu) => ({
          id: stu.id,
          name: stu.name,
          nisn: stu.identifier,
          classId: cls.id,
          className: cls.name,
        })),
    }));

    // Ensure the active previewed student is always present even if their class isn't in X 09..X 12.
    if (
      activeUser.roleId === 'siswa' &&
      activeUser.classId &&
      !classOptions.some((c) => c.id === activeUser.classId)
    ) {
      const ownClass = classes.find((c) => c.id === activeUser.classId);
      if (ownClass) {
        classOptions.unshift({
          id: ownClass.id,
          name: ownClass.name,
          students: students
            .filter((stu) => stu.classId === ownClass.id)
            .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }))
            .map((stu) => ({
              id: stu.id,
              name: stu.name,
              nisn: stu.identifier,
              classId: ownClass.id,
              className: ownClass.name,
            })),
        });
      }
    }
  } else {
    const ownClass = classes.find((c) => c.id === activeUser.classId);
    const ownClassName = ownClass?.name ?? 'Kelas Saya';
    const ownClassId = ownClass?.id ?? activeUser.classId ?? '';
    classOptions = [
      {
        id: ownClassId,
        name: ownClassName,
        students: [
          {
            id: activeUser.id,
            name: activeUser.name,
            nisn: activeUser.identifier,
            classId: ownClassId,
            className: ownClassName,
          },
        ],
      },
    ];
  }

  const selectedClassId =
    (activeUser.classId && classOptions.some((c) => c.id === activeUser.classId)
      ? activeUser.classId
      : classOptions[0]?.id) ?? '';

  const selectedStudentId =
    (activeUser.roleId === 'siswa' && activeUser.id
      ? activeUser.id
      : classOptions.find((c) => c.id === selectedClassId)?.students[0]?.id) ?? '';

  return {
    type: LAB_MESSAGE_INIT,
    mode: 'siakad',
    assignmentId,
    assignmentTitle,
    lockedToStudent: !allowFullRoster,
    alreadySubmitted: Boolean(existingSubmission),
    existingScore: typeof existingSubmission?.score === 'number' ? existingSubmission.score : null,
    existingSummary: existingSubmission?.answerText ?? '',
    selectedClassId,
    selectedStudentId,
    classes: classOptions,
  };
}

/**
 * Deterministic submission document ID so Firestore enforces 1 attempt per student per assignment.
 */
export function buildDeterministicSubmissionId(assignmentId: string, studentId: string): string {
  const safeAsg = assignmentId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeStu = studentId.replace(/[^a-zA-Z0-9_-]/g, '');
  const combined = `subm-${safeAsg}-${safeStu}`;
  if (combined.length <= 128) return combined;
  return `subm-${safeAsg.slice(0, 60)}-${safeStu.slice(0, 61)}`.slice(0, 128);
}

function clampScoreInt(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function clampCountInt(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(999, Math.round(n)));
}

function clampStr(value: unknown, maxLen: number): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function validateLabResultMessage(data: unknown): ValidatedLabResult | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  if (raw.type !== LAB_MESSAGE_RESULT) return null;

  return {
    studentId: clampStr(raw.studentId, 128),
    classId: clampStr(raw.classId, 128),
    nama: clampStr(raw.nama, 120) || 'Siswa',
    kelas: clampStr(raw.kelas, 40) || '-',
    nisn: clampStr(raw.nisn, 64),
    eksplorasi: clampScoreInt(raw.eksplorasi),
    skorKlasifikasi: clampScoreInt(raw.skorKlasifikasi),
    skorKasus: clampScoreInt(raw.skorKasus),
    totalSkor: clampScoreInt(raw.totalSkor),
    statusIktp: clampStr(raw.statusIktp, 60) || '-',
    iktpTercapai: clampStr(raw.iktpTercapai, 20) || '0/5',
    hintDipakai: clampCountInt(raw.hintDipakai),
    salah: clampCountInt(raw.salah),
    durasi: clampStr(raw.durasi, 30) || '-',
    catatan: clampStr(raw.catatan, 400),
  };
}

/**
 * Formats simulation output for `lms_submissions.answerText`.
 * Deliberately excludes raw NISN so student-facing submission cards keep NISN hidden.
 */
export function formatLabSubmissionText(result: ValidatedLabResult): string {
  const lines = [
    '[LAB SK.1] Hasil Simulasi Lab Komputer Virtual',
    `Nama: ${result.nama}`,
    `Kelas: ${result.kelas}`,
    `Skor Akhir: ${result.totalSkor}/100 (${result.statusIktp})`,
    `Tahap 1 (Eksplorasi): ${result.eksplorasi}/100`,
    `Tahap 2 (Klasifikasi): ${result.skorKlasifikasi}/100`,
    `Tahap 3 (Kasus & Perbaikan): ${result.skorKasus}/100`,
    `IKTP Tercapai: ${result.iktpTercapai}`,
    `Hint: ${result.hintDipakai}x | Salah: ${result.salah}x | Durasi: ${result.durasi}`,
  ];
  if (result.catatan) {
    lines.push(`Detail: ${result.catatan}`);
  }
  return lines.join('\n').slice(0, 4000);
}

export function isLabSubmissionText(answerText?: string): boolean {
  return Boolean(answerText && answerText.trim().startsWith('[LAB SK.1]'));
}

export function parseLabSummaryFromText(answerText?: string): ParsedLabSummary | null {
  if (!isLabSubmissionText(answerText)) return null;
  const text = answerText ?? '';
  const extractNum = (pattern: RegExp): number | null => {
    const m = pattern.exec(text);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  };
  const extractStr = (pattern: RegExp): string => {
    const m = pattern.exec(text);
    return m ? m[1].trim() : '';
  };

  return {
    totalSkor: extractNum(/Skor Akhir:\s*(\d+)/i),
    eksplorasi: extractNum(/Tahap 1 \(Eksplorasi\):\s*(\d+)/i),
    skorKlasifikasi: extractNum(/Tahap 2 \(Klasifikasi\):\s*(\d+)/i),
    skorKasus: extractNum(/Tahap 3 \(Kasus & Perbaikan\):\s*(\d+)/i),
    statusIktp: extractStr(/Skor Akhir:\s*\d+\/100\s*\(([^)]+)\)/i),
    iktpTercapai: extractStr(/IKTP Tercapai:\s*([^\n]+)/i),
    hintDipakai: extractNum(/Hint:\s*(\d+)x/i),
    salah: extractNum(/Salah:\s*(\d+)x/i),
    durasi: extractStr(/Durasi:\s*([^\n]+)/i),
    catatan: extractStr(/Detail:\s*([^\n]+)/i),
  };
}

/**
 * Returns the student's TP score summary for a specific TP ID using the exact
 * same formula as e-Rapor (`computeTpAverages`).
 */
export function getStudentSingleTpSummary(params: {
  tp: LearningObjectiveTP | undefined;
  assignments: LmsAssignment[];
  submissions: LmsSubmission[];
  quizzes: LmsQuiz[];
  quizAttempts: QuizAttempt[];
  studentId: string;
  manualTpOverrides?: Record<string, number>;
}): TpScoreSummary | null {
  if (!params.tp) return null;
  const [summary] = computeTpAverages(
    [params.tp],
    params.assignments,
    params.submissions,
    params.quizzes,
    params.quizAttempts,
    params.studentId,
    params.manualTpOverrides ?? {}
  );
  return summary ?? null;
}
