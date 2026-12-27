import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupabaseAttemptInsert,
  buildSupabaseQuizInsert,
  buildSupabaseQuizUpdate,
  formatSupabaseQuizError,
  mapSupabaseAttemptRow,
  mapSupabaseQuizRow,
} from './supabaseQuizMapper';

test('mapSupabaseQuizRow and buildSupabaseQuizInsert keep quiz controls consistent', () => {
  const insertRow = buildSupabaseQuizInsert(
    {
      subjectId: 'sub-1',
      classId: 'cls-1',
      tpId: 'tp-1',
      title: 'Kuis Fisika',
      durationMinutes: 45,
      questions: [{ id: 'q1', question: '1+1?', options: ['1', '2'], correctIndex: 1 }],
      isPublished: true,
      isOpen: false,
      penaltyPerViolation: 15,
    },
    'qz-123',
    'uid-guru'
  );

  assert.equal(insertRow.id, 'qz-123');
  assert.equal(insertRow.owner_uid, 'uid-guru');
  assert.equal(insertRow.is_open, false);
  assert.equal(insertRow.penalty_per_violation, 15);

  const mapped = mapSupabaseQuizRow(insertRow);
  assert.equal(mapped.id, 'qz-123');
  assert.equal(mapped.subjectId, 'sub-1');
  assert.equal(mapped.classId, 'cls-1');
  assert.equal(mapped.isOpen, false);
  assert.equal(mapped.penaltyPerViolation, 15);
  assert.equal(mapped.questions.length, 1);

  const patch = buildSupabaseQuizUpdate({
    title: 'Kuis Fisika Revisi',
    tpId: 'tp-2',
    durationMinutes: 300,
    isPublished: true,
    penaltyPerViolation: 99,
    questions: mapped.questions,
  });
  assert.equal(patch.duration_minutes, 180);
  assert.equal(patch.penalty_per_violation, 50);
  assert.equal('is_open' in patch, false);
});

test('buildSupabaseAttemptInsert and mapSupabaseAttemptRow floor negative scores at 0', () => {
  const row = buildSupabaseAttemptInsert(
    {
      id: 'qa-1',
      quizId: 'qz-1',
      studentId: 'stu-1',
      answers: { q1: 1, q2: -3 },
      score: -40,
      rawScore: 30,
      correctCount: 3,
      totalQuestions: 10,
      violationCount: 8,
      penaltyPoints: 80,
      violationLog: ['Pindah tab #1', ''],
      submittedAt: '2026-12-27T10:00:00.000Z',
    },
    'uid-siswa'
  );

  assert.equal(row.raw_score, 30);
  assert.equal(row.penalty_points, 30);
  assert.equal(row.score, 0);
  assert.deepEqual(row.answers, { q1: 1, q2: 0 });
  assert.deepEqual(row.violation_log, ['Pindah tab #1']);

  const mapped = mapSupabaseAttemptRow({
    ...row,
    score: -10,
    penalty_points: '30.00',
    raw_score: '30.00',
  });
  assert.equal(mapped.score, 0);
  assert.equal(mapped.rawScore, 30);
  assert.equal(mapped.penaltyPoints, 30);
});

test('formatSupabaseQuizError returns actionable Indonesian messages', () => {
  assert.match(formatSupabaseQuizError({ code: '23505' }, 'mengirim'), /sudah mengerjakan/i);
  assert.match(formatSupabaseQuizError({ code: '42P01' }, 'memuat'), /schema\.sql/i);
  assert.match(formatSupabaseQuizError({ code: '42501', message: 'RLS' }, 'menyimpan'), /Third-Party Auth/i);
  assert.match(
    formatSupabaseQuizError({ message: 'Invalid JWT token' }, 'mengirim'),
    /gen-lang-client-0912988546/
  );
});
