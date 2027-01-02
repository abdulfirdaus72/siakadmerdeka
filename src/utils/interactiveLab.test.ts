import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicSubmissionId,
  buildLabInitPayload,
  filterClassesX09ToX12,
  formatLabSubmissionText,
  getStudentSingleTpSummary,
  isLabX09ToX12Class,
  isSafeInteractiveUrl,
  LAB_MESSAGE_RESULT,
  LAB_SK1_VIRTUAL_PATH,
  parseLabSummaryFromText,
  validateLabResultMessage,
} from './interactiveLab';
import {
  AcademicUser,
  LearningObjectiveTP,
  LmsAssignment,
  LmsQuiz,
  LmsSubmission,
  QuizAttempt,
  SchoolClass,
} from '../types/academic';

const sampleClasses: SchoolClass[] = [
  { id: 'c-x08', name: 'X 08', gradeLevel: 10, program: 'Tanpa Program', homeroomTeacherId: 'g1', academicYearId: 'y1' },
  { id: 'c-x12', name: 'X-12', gradeLevel: 10, program: 'Tanpa Program', homeroomTeacherId: 'g1', academicYearId: 'y1' },
  { id: 'c-x09', name: 'X 09', gradeLevel: 10, program: 'Tanpa Program', homeroomTeacherId: 'g1', academicYearId: 'y1' },
  { id: 'c-x10', name: 'X-10', gradeLevel: 10, program: 'Tanpa Program', homeroomTeacherId: 'g1', academicYearId: 'y1' },
  { id: 'c-x11', name: 'X 11', gradeLevel: 10, program: 'Tanpa Program', homeroomTeacherId: 'g1', academicYearId: 'y1' },
  { id: 'c-x13', name: 'X 13', gradeLevel: 10, program: 'Tanpa Program', homeroomTeacherId: 'g1', academicYearId: 'y1' },
  { id: 'c-xi09', name: 'XI 09', gradeLevel: 11, program: 'STEM', homeroomTeacherId: 'g1', academicYearId: 'y1' },
];

const sampleUsers: AcademicUser[] = [
  { id: 'stu-budi', roleId: 'siswa', name: 'Budi Santoso', identifier: '0091112223', classId: 'c-x09' },
  { id: 'stu-ani', roleId: 'siswa', name: 'Ani Wijaya', identifier: '0091112224', classId: 'c-x09' },
  { id: 'stu-citra', roleId: 'siswa', name: 'Citra Lestari', identifier: '0091112225', classId: 'c-x10' },
  { id: 'guru-1', roleId: 'guru', name: 'Pak Abdul', identifier: '19850101' },
];

test('isSafeInteractiveUrl allows local /assets/ paths and https URLs only', () => {
  assert.equal(isSafeInteractiveUrl(LAB_SK1_VIRTUAL_PATH), true);
  assert.equal(isSafeInteractiveUrl('https://example.com/lab.html'), true);
  assert.equal(isSafeInteractiveUrl('http://example.com/lab.html'), false);
  assert.equal(isSafeInteractiveUrl('javascript:alert(1)'), false);
  assert.equal(isSafeInteractiveUrl('/assets/../secret.html'), false);
  assert.equal(isSafeInteractiveUrl('//evil.com/assets/a.html'), false);
  assert.equal(isSafeInteractiveUrl(''), false);
});

test('isLabX09ToX12Class matches X 09 through X 12 naming variants only', () => {
  assert.equal(isLabX09ToX12Class('X 09'), true);
  assert.equal(isLabX09ToX12Class('X-09'), true);
  assert.equal(isLabX09ToX12Class('X 9'), true);
  assert.equal(isLabX09ToX12Class('X-10'), true);
  assert.equal(isLabX09ToX12Class('X 11'), true);
  assert.equal(isLabX09ToX12Class('X-12'), true);
  assert.equal(isLabX09ToX12Class('Kelas X 12'), true);
  assert.equal(isLabX09ToX12Class('10-09'), true);

  assert.equal(isLabX09ToX12Class('X 08'), false);
  assert.equal(isLabX09ToX12Class('X 13'), false);
  assert.equal(isLabX09ToX12Class('XI 09'), false);
  assert.equal(isLabX09ToX12Class('XII 10'), false);
});

test('filterClassesX09ToX12 filters and sorts X 09..X 12 naturally', () => {
  const filtered = filterClassesX09ToX12(sampleClasses);
  assert.deepEqual(
    filtered.map((c) => c.id),
    ['c-x09', 'c-x10', 'c-x11', 'c-x12']
  );
});

test('buildLabInitPayload locks student roster to own record while keeping NISN in payload', () => {
  const studentPayload = buildLabInitPayload({
    assignmentId: 'asg-1',
    assignmentTitle: 'Praktikum Lab SK.1',
    classes: sampleClasses,
    users: sampleUsers,
    activeUser: sampleUsers[0],
    allowFullRoster: false,
  });

  assert.equal(studentPayload.lockedToStudent, true);
  assert.equal(studentPayload.classes.length, 1);
  assert.equal(studentPayload.classes[0].id, 'c-x09');
  assert.equal(studentPayload.classes[0].students.length, 1);
  assert.equal(studentPayload.classes[0].students[0].id, 'stu-budi');
  assert.equal(studentPayload.classes[0].students[0].nisn, '0091112223');

  const staffPayload = buildLabInitPayload({
    assignmentId: 'asg-1',
    assignmentTitle: 'Praktikum Lab SK.1',
    classes: sampleClasses,
    users: sampleUsers,
    activeUser: sampleUsers[3],
    allowFullRoster: true,
  });

  assert.equal(staffPayload.lockedToStudent, false);
  assert.deepEqual(
    staffPayload.classes.map((c) => c.id),
    ['c-x09', 'c-x10', 'c-x11', 'c-x12']
  );
  // Sorted alphabetically within X 09
  assert.deepEqual(
    staffPayload.classes[0].students.map((s) => s.name),
    ['Ani Wijaya', 'Budi Santoso']
  );
  assert.equal(staffPayload.classes[0].students[0].nisn, '0091112224');
});

test('buildDeterministicSubmissionId produces Firestore-safe IDs under 128 chars', () => {
  const id = buildDeterministicSubmissionId('asg-1767139-abc12', 'stu-1767139-xyz89');
  assert.equal(id, 'subm-asg-1767139-abc12-stu-1767139-xyz89');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.ok(id.length <= 128);

  const longAsg = 'a'.repeat(70);
  const mediumStu = 's'.repeat(30);
  assert.equal(buildDeterministicSubmissionId(longAsg, mediumStu), `subm-${longAsg}-${mediumStu}`);

  const huge = buildDeterministicSubmissionId('a'.repeat(100), 's'.repeat(100));
  assert.ok(huge.length <= 128);
  assert.match(huge, /^[a-zA-Z0-9_-]+$/);
});

test('validateLabResultMessage, formatLabSubmissionText, and parseLabSummaryFromText round-trip cleanly without exposing NISN', () => {
  const validated = validateLabResultMessage({
    type: LAB_MESSAGE_RESULT,
    studentId: 'stu-budi',
    classId: 'c-x09',
    nama: 'Budi Santoso',
    kelas: 'X 09',
    nisn: '0091112223',
    eksplorasi: 100,
    skorKlasifikasi: 90,
    skorKasus: 80,
    totalSkor: 88,
    statusIktp: 'Sangat Baik (Tuntas)',
    iktpTercapai: '5/5',
    hintDipakai: 1,
    salah: 2,
    durasi: '4m 15d',
    catatan: 'HW:13/13 SW:3/3 BW:5/5',
  });

  assert.ok(validated);
  assert.equal(validated.nisn, '0091112223');

  const text = formatLabSubmissionText(validated);
  // Raw NISN must NOT appear inside student-facing answerText
  assert.equal(text.includes('0091112223'), false);

  const parsed = parseLabSummaryFromText(text);
  assert.ok(parsed);
  assert.equal(parsed.totalSkor, 88);
  assert.equal(parsed.eksplorasi, 100);
  assert.equal(parsed.skorKlasifikasi, 90);
  assert.equal(parsed.skorKasus, 80);
  assert.equal(parsed.iktpTercapai, '5/5');
  assert.equal(parsed.hintDipakai, 1);
  assert.equal(parsed.salah, 2);
  assert.equal(parsed.durasi, '4m 15d');
});

test('validateLabResultMessage clamps out-of-range scores and rejects wrong message types', () => {
  assert.equal(validateLabResultMessage({ type: 'other', totalSkor: 90 }), null);
  const clamped = validateLabResultMessage({
    type: LAB_MESSAGE_RESULT,
    totalSkor: 145,
    eksplorasi: -12,
    skorKlasifikasi: 80.4,
    skorKasus: 'bad',
  });
  assert.ok(clamped);
  assert.equal(clamped.totalSkor, 100);
  assert.equal(clamped.eksplorasi, 0);
  assert.equal(clamped.skorKlasifikasi, 80);
  assert.equal(clamped.skorKasus, 0);
});

test('getStudentSingleTpSummary combines Lab assignment score with online quiz score on the same TP', () => {
  const tp: LearningObjectiveTP = {
    id: 'tp-sk1',
    subjectId: 'inf',
    code: 'SK.1',
    description: 'Memahami komponen penyusun komputer',
  };
  const assignments: LmsAssignment[] = [
    {
      id: 'asg-lab',
      subjectId: 'inf',
      classId: 'c-x09',
      teacherId: 'guru-1',
      tpId: 'tp-sk1',
      title: 'Lab Komputer Virtual SK.1',
      instructions: 'Kerjakan simulasi',
      deadline: '2026-12-31T23:59:00Z',
      maxScore: 100,
      interactiveUrl: LAB_SK1_VIRTUAL_PATH,
      singleAttempt: true,
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  const submissions: LmsSubmission[] = [
    {
      id: 'subm-asg-lab-stu-budi',
      assignmentId: 'asg-lab',
      studentId: 'stu-budi',
      submittedAt: '2026-12-10T08:00:00Z',
      answerText: '[LAB SK.1] Skor Akhir: 80/100',
      status: 'Dinilai',
      score: 80,
    },
  ];
  const quizzes: LmsQuiz[] = [
    {
      id: 'qz-sk1',
      subjectId: 'inf',
      classId: 'c-x09',
      tpId: 'tp-sk1',
      title: 'Kuis SK.1',
      durationMinutes: 15,
      questions: [],
      isPublished: true,
      isOpen: true,
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  const attempts: QuizAttempt[] = [
    {
      id: 'att-1',
      quizId: 'qz-sk1',
      studentId: 'stu-budi',
      answers: {},
      score: 90,
      correctCount: 9,
      totalQuestions: 10,
      submittedAt: '2026-12-12T08:00:00Z',
    },
  ];

  // Combined TP score: (80 + 90) / 2 = 85
  const combined = getStudentSingleTpSummary({
    tp,
    assignments,
    submissions,
    quizzes,
    quizAttempts: attempts,
    studentId: 'stu-budi',
  });
  assert.ok(combined);
  assert.equal(combined.assignmentAvg, 80);
  assert.equal(combined.quizAvg, 90);
  assert.equal(combined.effectiveScore, 85);

  // Before quiz attempt: effective score is lab assignment score
  const labOnly = getStudentSingleTpSummary({
    tp,
    assignments,
    submissions,
    quizzes,
    quizAttempts: [],
    studentId: 'stu-budi',
  });
  assert.ok(labOnly);
  assert.equal(labOnly.assignmentAvg, 80);
  assert.equal(labOnly.quizAvg, null);
  assert.equal(labOnly.effectiveScore, 80);
});
