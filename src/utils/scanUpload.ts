export type CompressionPreset = 'ringkas' | 'seimbang' | 'jernih';
export type ScanFilterMode = 'original' | 'document' | 'bw';

export interface CompressionPresetConfig {
  id: CompressionPreset;
  label: string;
  description: string;
  maxDimension: number;
  quality: number;
}

export const COMPRESSION_PRESETS: Record<CompressionPreset, CompressionPresetConfig> = {
  ringkas: {
    id: 'ringkas',
    label: 'Ringkas',
    description: 'Ukuran paling kecil, hemat kuota',
    maxDimension: 1280,
    quality: 0.62,
  },
  seimbang: {
    id: 'seimbang',
    label: 'Seimbang',
    description: 'Tulisan tetap tajam, ukuran ringan',
    maxDimension: 1600,
    quality: 0.74,
  },
  jernih: {
    id: 'jernih',
    label: 'Jernih',
    description: 'Detail tinggi untuk diagram/rumus',
    maxDimension: 2048,
    quality: 0.85,
  },
};

export const DRIVE_ASSIGNMENT_ROOT_FOLDER = 'Tugas SIAKAD Merdeka';

export function sanitizeDriveSegment(raw: string, maxLen = 50): string {
  const normalized = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/[^a-zA-Z0-9\s_-]+/g, '')
    .trim()
    .replace(/[\s_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const clipped = normalized.slice(0, maxLen).replace(/_+$/g, '');
  return clipped || 'Tugas';
}

export function formatUploadDateStamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}_${hh}${min}`;
}

export function formatUploadDateOnly(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function buildAssignmentScanFileName(params: {
  assignmentTitle: string;
  studentName?: string;
  studentIdentifier?: string;
  date?: Date;
  pageIndex?: number;
  totalPages?: number;
  extension?: string;
}): string {
  const dateObj = params.date ?? new Date();
  const ext = (params.extension ?? 'jpg').replace(/^\.+/, '').toLowerCase() || 'jpg';
  const taskSeg = sanitizeDriveSegment(params.assignmentTitle, 44);
  const stamp = formatUploadDateStamp(dateObj);
  const nameSeg = params.studentName
    ? sanitizeDriveSegment(params.studentName, 26)
    : params.studentIdentifier
      ? sanitizeDriveSegment(params.studentIdentifier, 20)
      : '';
  const totalPages = Math.max(1, params.totalPages ?? 1);
  const pageSeg =
    totalPages > 1 ? `_hal${Math.max(1, (params.pageIndex ?? 0) + 1)}` : '';

  const parts = [taskSeg, stamp, nameSeg].filter(Boolean);
  const base = parts.join('_').slice(0, 120).replace(/_+$/g, '');
  return `${base}${pageSeg}.${ext}`;
}

export function buildAssignmentFolderName(params: {
  subjectName?: string;
  assignmentTitle: string;
  date?: Date;
}): string {
  const dateOnly = formatUploadDateOnly(params.date ?? new Date());
  const subj = params.subjectName ? sanitizeDriveSegment(params.subjectName, 24) : '';
  const title = sanitizeDriveSegment(params.assignmentTitle, 40);
  const prefix = subj ? `${subj} - ${title}` : title;
  return `${prefix} (${dateOnly})`.slice(0, 95);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function computeCompressionSavingsPercent(
  originalBytes: number,
  compressedBytes: number
): number {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0) return 0;
  if (!Number.isFinite(compressedBytes) || compressedBytes >= originalBytes) return 0;
  return Math.min(99, Math.round(((originalBytes - compressedBytes) / originalBytes) * 100));
}

export function buildUploadedSubmissionText(params: {
  note: string;
  uploadedFiles: { name: string; url: string }[];
}): string {
  const cleanNote = params.note.trim();
  if (params.uploadedFiles.length === 0) return cleanNote;
  const listText = params.uploadedFiles
    .map((f, idx) => `${idx + 1}. ${f.name} — ${f.url}`)
    .join('\n');
  if (!cleanNote) {
    return `Lampiran foto/scan tugas di Google Drive (${params.uploadedFiles.length} berkas):\n${listText}`;
  }
  return `${cleanNote}\n\nLampiran Google Drive:\n${listText}`;
}

export function clampFileNameForStorage(name: string, maxLen = 190): string {
  return name.trim().slice(0, maxLen);
}
