import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupabaseAssignmentInsert,
  buildSupabaseAssignmentUpdate,
  buildSupabaseSubmissionInsert,
  formatSupabaseAssignmentError,
  mapSupabaseAssignmentRow,
  mapSupabaseSubmissionRow,
} from './supabaseAssignmentMapper';
import { LAB_SK1_VIRTUAL_PATH, LAB_SK1_VIRTUAL_TITLE } from './interactiveLab';

test('buildSupabaseAssignmentInsert and mapSupabaseAssignmentRow round-trip interactive lab assignment', () => {
  const row = buildSupabaseAssignmentInsert(
    {
      subjectId: 'subj-inf',
      classId: 'cls-x10',
      teacherId: 'u-guru1',
      tpId: 'tp-sk1',
      title: 'Praktikum Lab Komputer Virtual SK.1',
      instructions: 'Kerjakan semua tahap simulasi.',
      deadline: '2027-01-15T23:59:00Z',
      maxScore: 100,
      interactiveUrl: LAB_SK1_VIRTUAL_PATH,
      interactiveTitle: LAB_SK1_VIRTUAL_TITLE,
      singleAttempt: true,
    },
    'asg-101',
    'uid-guru'
  );

  assert.equal(row.id, 'asg-101');
  assert.equal(row.interactive_url, LAB_SK1_VIRTUAL_PATH);
  assert.equal(row.interactive_title, LAB_SK1_VIRTUAL_TITLE);
  assert.equal(row.single_attempt, true);
  assert.equal(row.max_score, 100);

  const mapped = mapSupabaseAssignmentRow(row);
  assert.equal(mapped.id, 'asg-101');
  assert.equal(mapped.interactiveUrl, LAB_SK1_VIRTUAL_PATH);
  assert.equal(mapped.interactiveTitle, LAB_SK1_VIRTUAL_TITLE);
  assert.equal(mapped.singleAttempt, true);
  assert.equal(mapped.maxScore, 100);
});

test('buildSupabaseAssignmentUpdate clears unsafe interactive URLs and clamps maxScore', () => {
  const patch = buildSupabaseAssignmentUpdate({
    title: 'Tugas Baru',
    instructions: 'Kerjakan di rumah',
    deadline: '2027-01-20T23:59:00Z',
    maxScore: 150,
    tpId: 'tp-1',
    interactiveUrl: 'javascript:alert(1)',
    interactiveTitle: 'X',
    singleAttempt: true,
  });

  assert.equal(patch.max_score, 100);
  assert.equal(patch.interactive_url, '');
  assert.equal(patch.interactive_title, '');
  assert.equal(patch.single_attempt, false);
});

test('buildSupabaseSubmissionInsert and mapSupabaseSubmissionRow round-trip auto-scored lab submission', () => {
  const row = buildSupabaseSubmissionInsert(
    {
      id: 'subm-asg-101-u-stu1',
      assignmentId: 'asg-101',
      studentId: 'u-stu1',
      submittedAt: '2027-01-02T12:00:00.000Z',
      answerText: '[LAB SK.1] Hasil Simulasi Lab Komputer Virtual\nSkor Akhir: 87/100',
      status: 'Dinilai',
      score: 87,
    },
    'uid-siswa'
  );

  assert.equal(row.assignment_id, 'asg-101');
  assert.equal(row.student_id, 'u-stu1');
  assert.equal(row.score, 87);
  assert.equal(row.status, 'Dinilai');
  assert.equal(row.attachment_url, null);

  const mapped = mapSupabaseSubmissionRow({ ...row, score: '87.00' });
  assert.equal(mapped.score, 87);
  assert.equal(mapped.status, 'Dinilai');
  assert.equal(mapped.studentId, 'u-stu1');
});

test('formatSupabaseAssignmentError returns clear Indonesian messages', () => {
  assert.match(formatSupabaseAssignmentError({ code: '23505' }, 'menyimpan'), /1x pengerjaan/i);
  assert.match(formatSupabaseAssignmentError({ code: '42P01' }, 'memuat'), /schema\.sql/i);
  assert.match(formatSupabaseAssignmentError({ code: 'PGRST205' }, 'memuat'), /schema\.sql/i);
  assert.match(formatSupabaseAssignmentError({ code: '42501', message: 'rls' }, 'menyimpan'), /Akses ditolak/i);
  assert.match(formatSupabaseAssignmentError({ message: 'Invalid JWT' }, 'memuat'), /Firebase/i);
});
