import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGoogleFormId,
  formatClassroomDueDate,
  mapClassroomCourseWorkToAssignment,
  parseGoogleFormToQuizQuestions,
  summarizeClassroomSubmissions,
  summarizeGoogleFormResponses,
} from './workspaceLms';

test('extractGoogleFormId parses valid URLs and IDs while rejecting unsafe input', () => {
  assert.equal(
    extractGoogleFormId('https://docs.google.com/forms/d/1FAIpQLScAbcDef123456/edit'),
    '1FAIpQLScAbcDef123456'
  );
  assert.equal(extractGoogleFormId('1FAIpQLScAbcDef123456'), '1FAIpQLScAbcDef123456');
  assert.equal(extractGoogleFormId('javascript:alert(1)'), null);
  assert.equal(extractGoogleFormId('https://evil.example/forms/d/123456789012'), null);
});

test('parseGoogleFormToQuizQuestions converts choice questions and answer keys', () => {
  const parsed = parseGoogleFormToQuizQuestions({
    info: { title: 'Kuis Fisika Bab 1' },
    items: [
      {
        itemId: 'i1',
        title: 'Satuan gaya dalam SI adalah?',
        questionItem: {
          question: {
            questionId: 'q1',
            choiceQuestion: {
              type: 'RADIO',
              options: [{ value: 'Joule' }, { value: 'Newton' }, { value: 'Watt' }],
            },
            grading: {
              correctAnswers: { answers: [{ value: 'Newton' }] },
            },
          },
        },
      },
      {
        itemId: 'i2',
        title: 'Isian singkat nama Anda',
        questionItem: { question: { questionId: 'q2' } },
      },
    ],
  });

  assert.equal(parsed.title, 'Kuis Fisika Bab 1');
  assert.equal(parsed.questions.length, 1);
  assert.equal(parsed.skippedCount, 1);
  assert.equal(parsed.questions[0].correctIndex, 1);
});

test('summarizeGoogleFormResponses calculates response count and average score', () => {
  const summary = summarizeGoogleFormResponses([
    { responseId: 'r1', respondentEmail: 'a@sma.belajar.id', totalScore: 80, answers: { q1: {} } },
    { responseId: 'r2', respondentEmail: 'b@sma.belajar.id', totalScore: 100, answers: { q1: {} } },
    { responseId: 'r3', answers: {} },
  ]);
  assert.equal(summary.count, 3);
  assert.equal(summary.scoredCount, 2);
  assert.equal(summary.averageScore, 90);
  assert.equal(summary.rows[2].email, 'Anonim');
});

test('mapClassroomCourseWorkToAssignment and summarizeClassroomSubmissions map safely', () => {
  assert.equal(formatClassroomDueDate({ year: 2026, month: 12, day: 5 }), '2026-12-05');
  const asg = mapClassroomCourseWorkToAssignment(
    {
      id: 'cw1',
      courseId: 'c1',
      title: 'Latihan Trigonometri',
      description: 'Kerjakan nomor 1-5',
      dueDate: { year: 2026, month: 12, day: 30 },
      maxPoints: 90,
    },
    { subjectId: 's1', classId: 'k1', teacherId: 't1', tpId: 'tp1' }
  );
  assert.equal(asg.deadline, '2026-12-30');
  assert.equal(asg.maxScore, 90);
  assert.equal(asg.title, 'Latihan Trigonometri');

  const stats = summarizeClassroomSubmissions([
    { id: '1', state: 'RETURNED', assignedGrade: 85 },
    { id: '2', state: 'TURNED_IN', late: true },
    { id: '3', state: 'CREATED' },
  ]);
  assert.equal(stats.total, 3);
  assert.equal(stats.turnedIn, 2);
  assert.equal(stats.graded, 1);
  assert.equal(stats.late, 1);
  assert.equal(stats.averageGrade, 85);
});
