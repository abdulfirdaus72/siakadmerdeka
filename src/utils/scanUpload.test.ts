import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssignmentFolderName,
  buildAssignmentScanFileName,
  buildUploadedSubmissionText,
  computeCompressionSavingsPercent,
  formatBytes,
  formatUploadDateStamp,
  sanitizeDriveSegment,
} from './scanUpload';

test('sanitizeDriveSegment strips forbidden chars and collapses whitespace', () => {
  assert.equal(sanitizeDriveSegment('Tugas: Bab 1 / Fungsi * Kuadrat?'), 'Tugas_Bab_1_Fungsi_Kuadrat');
  assert.equal(sanitizeDriveSegment('   '), 'Tugas');
  assert.equal(sanitizeDriveSegment('élan & résumé', 20), 'elan_resume');
});

test('formatUploadDateStamp produces sortable YYYY-MM-DD_HHmm format', () => {
  const dt = new Date(2026, 11, 30, 8, 5); // Dec 30 2026 08:05 local
  assert.equal(formatUploadDateStamp(dt), '2026-12-30_0805');
});

test('buildAssignmentScanFileName formats single and multi-page scan filenames', () => {
  const dt = new Date(2026, 11, 30, 14, 25);
  assert.equal(
    buildAssignmentScanFileName({
      assignmentTitle: 'Tugas Fungsi Kuadrat',
      studentName: 'Budi Santoso',
      date: dt,
      pageIndex: 0,
      totalPages: 1,
    }),
    'Tugas_Fungsi_Kuadrat_2026-12-30_1425_Budi_Santoso.jpg'
  );

  assert.equal(
    buildAssignmentScanFileName({
      assignmentTitle: 'LKPD 2 / Trigonometri',
      studentName: 'Siti A.',
      date: dt,
      pageIndex: 1,
      totalPages: 3,
    }),
    'LKPD_2_Trigonometri_2026-12-30_1425_Siti_A_hal2.jpg'
  );
});

test('buildAssignmentFolderName combines subject, title, and date', () => {
  const dt = new Date(2026, 11, 30, 9, 0);
  assert.equal(
    buildAssignmentFolderName({
      subjectName: 'Matematika',
      assignmentTitle: 'Latihan Soal Integral',
      date: dt,
    }),
    'Matematika - Latihan_Soal_Integral (2026-12-30)'
  );
});

test('formatBytes and computeCompressionSavingsPercent calculate readable metrics', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(250 * 1024), '250 KB');
  assert.equal(formatBytes(2.5 * 1024 * 1024), '2.50 MB');
  assert.equal(computeCompressionSavingsPercent(2000000, 200000), 90);
  assert.equal(computeCompressionSavingsPercent(1000, 1200), 0);
});

test('buildUploadedSubmissionText appends Google Drive links neatly', () => {
  const files = [
    { name: 'Tugas_A.jpg', url: 'https://drive.google.com/file/d/abc/view' },
  ];
  assert.equal(
    buildUploadedSubmissionText({ note: '', uploadedFiles: files }),
    'Lampiran foto/scan tugas di Google Drive (1 berkas):\n1. Tugas_A.jpg — https://drive.google.com/file/d/abc/view'
  );
  assert.equal(
    buildUploadedSubmissionText({ note: 'Sudah dikerjakan halaman 1-2.', uploadedFiles: files }),
    'Sudah dikerjakan halaman 1-2.\n\nLampiran Google Drive:\n1. Tugas_A.jpg — https://drive.google.com/file/d/abc/view'
  );
});
