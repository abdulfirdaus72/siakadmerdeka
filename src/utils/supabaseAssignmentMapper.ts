import type { LmsAssignment, LmsSubmission } from '../types/academic';
import { isSafeInteractiveUrl } from './interactiveLab';

export interface SupabaseAssignmentRow {
  id: string;
  subject_id: string;
  class_id: string;
  teacher_id: string;
  tp_id: string;
  title: string;
  instructions: string;
  deadline: string;
  max_score: number | string;
  interactive_url?: string | null;
  interactive_title?: string | null;
  single_attempt?: boolean | null;
  assignment_created_at: string;
  owner_uid: string;
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseSubmissionRow {
  id: string;
  assignment_id: string;
  student_id: string;
  submitted_at: string;
  answer_text: string;
  attachment_name?: string | null;
  attachment_url?: string | null;
  status: string;
  score?: number | string | null;
  feedback?: string | null;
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

function normalizeStatus(raw: unknown): LmsSubmission['status'] {
  if (raw === 'Dinilai' || raw === 'Terlambat' || raw === 'Terkumpul') {
    return raw;
  }
  return 'Terkumpul';
}

export function mapSupabaseAssignmentRow(row: SupabaseAssignmentRow): LmsAssignment {
  const rawUrl = typeof row.interactive_url === 'string' ? row.interactive_url.trim() : '';
  const safeUrl = rawUrl && isSafeInteractiveUrl(rawUrl) ? rawUrl : undefined;
  const rawTitle = typeof row.interactive_title === 'string' ? row.interactive_title.trim() : '';

  return {
    id: clampStr(row.id, 128),
    subjectId: clampStr(row.subject_id, 128),
    classId: clampStr(row.class_id, 128),
    teacherId: clampStr(row.teacher_id, 128),
    tpId: clampStr(row.tp_id, 128),
    title: clampStr(row.title, 200),
    instructions: clampStr(row.instructions, 4000),
    deadline: clampStr(row.deadline, 64),
    maxScore: Math.round(clampNum(row.max_score, 1, 100, 100)),
    interactiveUrl: safeUrl,
    interactiveTitle: safeUrl ? rawTitle || 'Simulasi Interaktif' : undefined,
    singleAttempt: safeUrl ? row.single_attempt !== false : undefined,
    createdAt: clampStr(row.assignment_created_at || row.created_at || new Date().toISOString(), 64),
  };
}

export function buildSupabaseAssignmentInsert(
  assignment: Omit<LmsAssignment, 'id' | 'createdAt'> & { createdAt?: string },
  id: string,
  ownerUid: string
): SupabaseAssignmentRow {
  const nowIso = new Date().toISOString();
  const cleanUrl =
    assignment.interactiveUrl && isSafeInteractiveUrl(assignment.interactiveUrl)
      ? clampStr(assignment.interactiveUrl, 500)
      : '';

  return {
    id: clampStr(id, 128),
    subject_id: clampStr(assignment.subjectId, 128),
    class_id: clampStr(assignment.classId, 128),
    teacher_id: clampStr(assignment.teacherId, 128),
    tp_id: clampStr(assignment.tpId, 128),
    title: clampStr(assignment.title, 200),
    instructions: clampStr(assignment.instructions, 4000),
    deadline: clampStr(assignment.deadline, 64),
    max_score: Math.round(clampNum(assignment.maxScore, 1, 100, 100)),
    interactive_url: cleanUrl,
    interactive_title: cleanUrl
      ? clampStr(assignment.interactiveTitle || 'Simulasi Interaktif', 200)
      : '',
    single_attempt: cleanUrl ? (assignment.singleAttempt ?? true) : false,
    assignment_created_at: clampStr(assignment.createdAt || nowIso, 64),
    owner_uid: clampStr(ownerUid, 128),
    created_at: nowIso,
    updated_at: nowIso,
  };
}

export function buildSupabaseAssignmentUpdate(patch: {
  title: string;
  instructions: string;
  deadline: string;
  maxScore: number;
  tpId: string;
  interactiveUrl?: string;
  interactiveTitle?: string;
  singleAttempt?: boolean;
}): Partial<SupabaseAssignmentRow> {
  const rawUrl = (patch.interactiveUrl ?? '').trim();
  const cleanUrl = rawUrl && isSafeInteractiveUrl(rawUrl) ? clampStr(rawUrl, 500) : '';

  return {
    title: clampStr(patch.title, 200),
    instructions: clampStr(patch.instructions, 4000),
    deadline: clampStr(patch.deadline, 64),
    max_score: Math.round(clampNum(patch.maxScore || 100, 1, 100, 100)),
    tp_id: clampStr(patch.tpId, 128),
    interactive_url: cleanUrl,
    interactive_title: cleanUrl
      ? clampStr(patch.interactiveTitle || 'Simulasi Interaktif', 200)
      : '',
    single_attempt: cleanUrl ? (patch.singleAttempt ?? true) : false,
    updated_at: new Date().toISOString(),
  };
}

export function mapSupabaseSubmissionRow(row: SupabaseSubmissionRow): LmsSubmission {
  const hasScore = row.score !== null && row.score !== undefined && Number.isFinite(Number(row.score));
  return {
    id: clampStr(row.id, 128),
    assignmentId: clampStr(row.assignment_id, 128),
    studentId: clampStr(row.student_id, 128),
    submittedAt: clampStr(row.submitted_at || row.created_at || '', 64),
    answerText: String(row.answer_text ?? '').slice(0, 4000),
    attachmentName: row.attachment_name ? clampStr(row.attachment_name, 200) : undefined,
    attachmentUrl: row.attachment_url ? clampStr(row.attachment_url, 500) : undefined,
    status: normalizeStatus(row.status),
    score: hasScore ? clampNum(row.score, 0, 100, 0) : undefined,
    feedback: row.feedback ? clampStr(row.feedback, 1000) : undefined,
  };
}

export function buildSupabaseSubmissionInsert(
  submission: LmsSubmission,
  ownerUid: string
): SupabaseSubmissionRow {
  const nowIso = new Date().toISOString();
  const hasScore =
    typeof submission.score === 'number' && Number.isFinite(submission.score);
  const safeAttachmentUrl =
    submission.attachmentUrl && submission.attachmentUrl.trim().startsWith('https://')
      ? clampStr(submission.attachmentUrl, 500)
      : null;

  return {
    id: clampStr(submission.id, 128),
    assignment_id: clampStr(submission.assignmentId, 128),
    student_id: clampStr(submission.studentId, 128),
    submitted_at: clampStr(submission.submittedAt || nowIso, 64),
    answer_text: clampStr(submission.answerText, 4000),
    attachment_name: submission.attachmentName ? clampStr(submission.attachmentName, 200) : null,
    attachment_url: safeAttachmentUrl,
    status: normalizeStatus(submission.status),
    score: hasScore ? Math.round(clampNum(submission.score, 0, 100, 0)) : null,
    feedback: submission.feedback ? clampStr(submission.feedback, 1000) : null,
    owner_uid: clampStr(ownerUid, 128),
    created_at: nowIso,
    updated_at: nowIso,
  };
}

export function formatSupabaseAssignmentError(
  error: unknown,
  action: 'memuat' | 'menyimpan' | 'memperbarui' | 'menghapus' | 'mereset' | 'mengirim' | 'mengosongkan'
): string {
  const obj =
    error && typeof error === 'object' ? (error as { code?: string; message?: string }) : {};
  const code = String(obj.code ?? '');
  const message = String(obj.message ?? (error instanceof Error ? error.message : ''));

  if (code === '23505') {
    return 'Anda sudah mengumpulkan tugas ini (batas 1x pengerjaan). Hubungi guru untuk mereset pengumpulan jika perlu mengulang.';
  }
  if (code === '42P01' || code === 'PGRST205') {
    return 'Tabel tugas di Supabase belum dibuat. Jalankan isi file supabase/schema.sql terbaru di SQL Editor Supabase terlebih dahulu.';
  }
  if (code === '42501' || /row-level security/i.test(message)) {
    return `Akses ditolak saat ${action} tugas di Supabase. Pastikan akun Anda aktif, sudah menjalankan supabase/schema.sql terbaru, dan Firebase Auth aktif di Third-Party Auth Supabase.${message ? ` [${message}]` : ''}`;
  }
  if (/jwt|invalid token|not authorized|no suitable key|jwk/i.test(message)) {
    return 'Verifikasi login Google/Firebase di Supabase gagal. Pastikan Provider Firebase (Project ID: gen-lang-client-0912988546) sudah ditambahkan di Authentication → Third-Party Auth Supabase.';
  }
  return `Gagal ${action} data tugas di Supabase${code ? ` (${code})` : ''}: ${message || 'terjadi gangguan koneksi.'}`;
}
