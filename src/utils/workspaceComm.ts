import { LmsAssignment, LmsQuiz } from '../types/academic';
import { isSafeHttpsUrl } from './workspaceExport';

export interface CalendarEventInput {
  title: string;
  description?: string;
  location?: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm (optional; omit for all-day event)
  endTime?: string; // HH:mm
  timeZone?: string;
}

export interface GoogleCalendarEventPayload {
  summary: string;
  description?: string;
  location?: string;
  start: { date?: string; dateTime?: string; timeZone?: string };
  end: { date?: string; dateTime?: string; timeZone?: string };
}

export interface GoogleCalendarEventItem {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string; timeZone?: string };
  end?: { date?: string; dateTime?: string; timeZone?: string };
}

export function sanitizeEmailHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function isValidEmailAddress(email: string): boolean {
  if (/[\r\n]/.test(email)) return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function parseRecipientEmails(raw: string): {
  valid: string[];
  invalid: string[];
} {
  const parts = raw
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    if (isValidEmailAddress(part)) {
      valid.push(part);
    } else {
      invalid.push(part);
    }
  }
  return { valid, invalid };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function encodeRfc2047Utf8(text: string): string {
  const clean = sanitizeEmailHeader(text);
  const bytes = new TextEncoder().encode(clean);
  return `=?UTF-8?B?${bytesToBase64(bytes)}?=`;
}

export function encodeMimeMessageBase64Url(params: {
  to: string[];
  subject: string;
  bodyText: string;
  bcc?: string[];
}): string {
  const validTo = params.to.map(sanitizeEmailHeader).filter(isValidEmailAddress);
  const validBcc = (params.bcc ?? []).map(sanitizeEmailHeader).filter(isValidEmailAddress);
  if (validTo.length === 0 && validBcc.length === 0) {
    throw new Error('Minimal satu alamat email penerima yang valid wajib diisi.');
  }

  const subject = sanitizeEmailHeader(params.subject);
  if (!subject) {
    throw new Error('Subjek email wajib diisi.');
  }

  const headers: string[] = [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    ...(validTo.length > 0 ? [`To: ${validTo.join(', ')}`] : []),
    ...(validBcc.length > 0 ? [`Bcc: ${validBcc.join(', ')}`] : []),
    `Subject: ${encodeRfc2047Utf8(subject)}`,
  ];

  const normalizedBody = params.bodyText.replace(/\r?\n/g, '\r\n');
  const rawMessage = `${headers.join('\r\n')}\r\n\r\n${normalizedBody}`;
  return toBase64Url(rawMessage);
}

export function buildAttendanceAlertEmail(params: {
  studentName: string;
  className: string;
  date: string;
  status: 'S' | 'I' | 'A' | 'H';
  subjectName?: string;
  schoolName?: string;
  parentName?: string;
  note?: string;
}): { subject: string; bodyText: string } {
  const statusLabel =
    params.status === 'S'
      ? 'Sakit'
      : params.status === 'I'
        ? 'Izin'
        : params.status === 'A'
          ? 'Tanpa Keterangan (Alpa)'
          : 'Hadir';
  const school = params.schoolName?.trim() || 'Sekolah';
  const greeting = params.parentName?.trim()
    ? `Yth. Bapak/Ibu ${params.parentName.trim()},`
    : 'Yth. Bapak/Ibu Orang Tua/Wali Murid,';

  const lines = [
    greeting,
    '',
    `Dengan hormat, kami menginformasikan catatan kehadiran putra/putri Anda:`,
    `- Nama Siswa : ${params.studentName}`,
    `- Kelas      : ${params.className}`,
    `- Tanggal    : ${params.date}`,
    ...(params.subjectName ? [`- Mata Pelajaran : ${params.subjectName}`] : []),
    `- Status     : ${statusLabel}`,
    ...(params.note ? [`- Catatan    : ${params.note}`] : []),
    '',
    'Mohon konfirmasi atau hubungi Wali Kelas apabila terdapat informasi tambahan.',
    '',
    'Terima kasih,',
    `Admin & Wali Kelas — ${school}`,
  ];

  return {
    subject: `[${school}] Pemberitahuan Kehadiran (${statusLabel}) — ${params.studentName}`,
    bodyText: lines.join('\n'),
  };
}

export function buildAssignmentReminderEmail(params: {
  title: string;
  subjectName: string;
  className: string;
  deadline: string;
  instructions?: string;
  schoolName?: string;
  teacherName?: string;
}): { subject: string; bodyText: string } {
  const school = params.schoolName?.trim() || 'Sekolah';
  const lines = [
    `Halo Siswa Kelas ${params.className},`,
    '',
    `Ini adalah pengingat untuk tugas mata pelajaran ${params.subjectName}:`,
    `- Judul Tugas : ${params.title}`,
    `- Tenggat     : ${params.deadline}`,
    ...(params.instructions ? ['', `Petunjuk:\n${params.instructions}`] : []),
    '',
    'Silakan kerjakan dan kumpulkan tugas tepat waktu melalui SIAKAD Merdeka.',
    '',
    'Salam,',
    `${params.teacherName?.trim() || 'Guru Mata Pelajaran'} — ${school}`,
  ];
  return {
    subject: `[${school}] Pengingat Tugas ${params.subjectName}: ${params.title}`,
    bodyText: lines.join('\n'),
  };
}

export function buildAccountApprovedEmail(params: {
  name: string;
  roleLabel: string;
  schoolName?: string;
}): { subject: string; bodyText: string } {
  const school = params.schoolName?.trim() || 'Sekolah';
  const lines = [
    `Halo ${params.name},`,
    '',
    `Akun Google Anda telah disetujui untuk mengakses SIAKAD Merdeka ${school}.`,
    `- Peran Aktif : ${params.roleLabel}`,
    '',
    'Silakan masuk kembali menggunakan akun Google yang terdaftar untuk mulai menggunakan aplikasi.',
    '',
    'Salam hangat,',
    `Administrator ${school}`,
  ];
  return {
    subject: `[${school}] Akun SIAKAD Merdeka Anda Telah Aktif (${params.roleLabel})`,
    bodyText: lines.join('\n'),
  };
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function buildCalendarEventPayload(
  input: CalendarEventInput
): GoogleCalendarEventPayload {
  const summary = input.title.trim();
  if (!summary) {
    throw new Error('Judul agenda kalender wajib diisi.');
  }
  if (!isValidIsoDate(input.date)) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
  }
  const timeZone = input.timeZone?.trim() || 'Asia/Jakarta';

  if (input.startTime && isValidTime(input.startTime)) {
    const startDt = `${input.date}T${input.startTime}:00`;
    let endDate = input.date;
    let endTime = input.endTime && isValidTime(input.endTime) ? input.endTime : '';
    if (!endTime) {
      const [h, m] = input.startTime.split(':').map(Number);
      const nextHour = h + 1;
      if (nextHour >= 24) {
        endDate = addDaysToIsoDate(input.date, 1);
        endTime = `00:${String(m).padStart(2, '0')}`;
      } else {
        endTime = `${String(nextHour).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      }
    } else if (endTime <= input.startTime) {
      throw new Error('Jam selesai harus lebih besar dari jam mulai.');
    }
    return {
      summary,
      ...(input.description?.trim() ? { description: input.description.trim() } : {}),
      ...(input.location?.trim() ? { location: input.location.trim() } : {}),
      start: { dateTime: startDt, timeZone },
      end: { dateTime: `${endDate}T${endTime}:00`, timeZone },
    };
  }

  return {
    summary,
    ...(input.description?.trim() ? { description: input.description.trim() } : {}),
    ...(input.location?.trim() ? { location: input.location.trim() } : {}),
    start: { date: input.date },
    end: { date: addDaysToIsoDate(input.date, 1) },
  };
}

export function extractIsoDatePrefix(rawDate: string): string | null {
  const match = rawDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

export function buildAssignmentCalendarEvent(
  assignment: LmsAssignment,
  subjectName: string,
  className: string
): CalendarEventInput {
  const date = extractIsoDatePrefix(assignment.deadline) ?? new Date().toISOString().slice(0, 10);
  return {
    title: `[Tugas] ${subjectName}: ${assignment.title}`,
    description: [
      `Kelas: ${className}`,
      `Tenggat: ${assignment.deadline}`,
      `Skor Maksimal: ${assignment.maxScore}`,
      assignment.instructions ? `\nPetunjuk:\n${assignment.instructions}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    date,
  };
}

export function buildQuizCalendarEvent(
  quiz: LmsQuiz,
  subjectName: string,
  className: string,
  scheduledDate?: string
): CalendarEventInput {
  const date =
    (scheduledDate && isValidIsoDate(scheduledDate) ? scheduledDate : null) ??
    new Date().toISOString().slice(0, 10);
  return {
    title: `[Kuis] ${subjectName}: ${quiz.title}`,
    description: [
      `Kelas: ${className}`,
      `Jumlah Soal: ${quiz.questions.length}`,
      `Durasi: ${quiz.durationMinutes} menit`,
    ]
      .filter(Boolean)
      .join('\n'),
    date,
  };
}

export function getCalendarEventLink(event: GoogleCalendarEventItem): string | null {
  return isSafeHttpsUrl(event.htmlLink) ? event.htmlLink! : null;
}

export function formatCalendarEventTime(event: GoogleCalendarEventItem): string {
  if (event.start?.date) {
    return `${event.start.date} · Seharian`;
  }
  if (event.start?.dateTime) {
    const dt = new Date(event.start.dateTime);
    if (!Number.isNaN(dt.getTime())) {
      const dateStr = dt.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const timeStr = dt.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `${dateStr} · ${timeStr}`;
    }
    return event.start.dateTime;
  }
  return 'Jadwal belum ditentukan';
}
