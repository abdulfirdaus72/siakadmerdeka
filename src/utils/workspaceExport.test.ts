import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAttendanceExportRows,
  buildDriveResourceType,
  buildLegerExportRows,
  buildReportArchiveHtml,
  buildStudentsExportRows,
  extractSpreadsheetIdFromUrl,
  isSafeHttpsUrl,
} from './workspaceExport';
import { AcademicUser, SchoolClass, Subject } from '../types/academic';

test('isSafeHttpsUrl and extractSpreadsheetIdFromUrl reject unsafe inputs', () => {
  assert.equal(isSafeHttpsUrl('https://drive.google.com/file/d/abc/view'), true);
  assert.equal(isSafeHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpsUrl('http://example.com'), false);
  assert.equal(isSafeHttpsUrl(''), false);

  assert.equal(
    extractSpreadsheetIdFromUrl(
      'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'
    ),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(
    extractSpreadsheetIdFromUrl('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetIdFromUrl('not a sheet'), '');
});

test('buildDriveResourceType maps PDF, video, and docs cleanly', () => {
  assert.equal(buildDriveResourceType('application/pdf'), 'Dokumen PDF');
  assert.equal(buildDriveResourceType('video/mp4'), 'Video');
  assert.equal(
    buildDriveResourceType('application/vnd.google-apps.presentation'),
    'Tautan'
  );
});

test('buildStudentsExportRows preserves leading zeros and biodata columns', () => {
  const classes: SchoolClass[] = [
    {
      id: 'c-1',
      name: 'XII 7',
      gradeLevel: 12,
      program: 'STEM',
      homeroomTeacherId: '',
      academicYearId: 'ay-1',
    },
  ];
  const users: AcademicUser[] = [
    {
      id: 's-1',
      roleId: 'siswa',
      name: 'Naufal Alfi',
      identifier: '0088899509',
      email: 'naufal@sma.belajar.id',
      classId: 'c-1',
      gender: 'L',
      studentBiodata: { nis: '242510282', fatherName: 'Samsul Anwar' },
    },
  ];
  const rows = buildStudentsExportRows(users, classes);
  assert.equal(rows.length, 2);
  assert.equal(rows[0][3], 'Email');
  assert.equal(rows[1][0], 'Naufal Alfi');
  assert.equal(rows[1][1], '0088899509');
  assert.equal(rows[1][2], '242510282');
  assert.equal(rows[1][3], 'naufal@sma.belajar.id');
  assert.equal(rows[1][4], 'XII 7');
  assert.equal(rows[1][16], 'Samsul Anwar');
});

test('buildAttendanceExportRows and buildLegerExportRows produce structured sheets data', () => {
  const classes: SchoolClass[] = [
    {
      id: 'c-1',
      name: 'X 1',
      gradeLevel: 10,
      program: 'Tanpa Program',
      homeroomTeacherId: '',
      academicYearId: 'ay-1',
    },
  ];
  const subjects: Subject[] = [
    {
      id: 'sub-1',
      code: 'MAT',
      name: 'Matematika',
      teacherId: 'g-1',
      classIds: ['c-1'],
      hoursPerWeek: 4,
      kktp: 75,
    },
  ];
  const users: AcademicUser[] = [
    { id: 's-1', roleId: 'siswa', name: 'Ayu', identifier: '0012345678', classId: 'c-1' },
  ];
  const att = buildAttendanceExportRows(
    [
      {
        id: 'att-1',
        date: '2026-12-01',
        classId: 'c-1',
        subjectId: 'sub-1',
        studentId: 's-1',
        status: 'H',
        recordedBy: 'g-1',
      },
    ],
    users,
    classes,
    subjects
  );
  assert.equal(att.detailRows.length, 2);
  assert.equal(att.summaryRows.length, 2);
  assert.equal(att.summaryRows[1][8], 100);

  const leger = buildLegerExportRows({
    users,
    classes,
    subjects,
    tps: [],
    grades: [
      {
        id: 'gr-1',
        studentId: 's-1',
        subjectId: 'sub-1',
        classId: 'c-1',
        sasScore: 88,
        manualTpOverrides: {},
        isFinalized: true,
      },
    ],
    assignments: [],
    submissions: [],
    quizzes: [],
    quizAttempts: [],
    weights: { assignmentWeight: 30, quizWeight: 30, examWeight: 40 },
    classId: 'c-1',
  });
  assert.equal(leger.length, 2);
  assert.equal(leger[1][0], 'Ayu');
});

test('buildReportArchiveHtml escapes untrusted text against XSS', () => {
  const html = buildReportArchiveHtml({
    schoolProfile: {
      schoolName: '<script>alert(1)</script>SMAN 1 Cililin',
      educationLevel: 'SMA',
      npsn: '20206146',
      nisNssNds: '',
      address: '',
      village: '',
      district: '',
      city: '',
      province: '',
      website: '',
      email: '',
      principalName: '',
      principalNip: '',
    },
    student: {
      id: 's-1',
      roleId: 'siswa',
      name: 'Naufal <b>Test</b>',
      identifier: '0088899509',
    },
    className: 'XII 7',
    academicYearLabel: '2026/2027 Ganjil',
    subjectRows: [{ name: 'Biologi', score: 90, predicate: 'Tuntas', description: 'Baik' }],
    attendance: { H: 10, S: 1, I: 0, A: 0, percentage: 91 },
    homeroomNote: 'Pertahankan!',
    decision: 'Naik ke Kelas XII',
  });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('SMAN 1 Cililin'));
});
