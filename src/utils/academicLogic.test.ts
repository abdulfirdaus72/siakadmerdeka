import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttendanceStats,
  calculateQuizResult,
  calculateQuizScore,
  calculateWeightedFinalScore,
  computeSubjectGrade,
  formatIndonesianDate,
  generateCompetencyDescription,
  isAssignmentLate,
  matchSchoolClass,
  normalizeClassInput,
  normalizeSchoolProfileInput,
  normalizeStudentBiodata,
  normalizeSubjectInput,
  normalizeTPInput,
  parseStudentEmailImportRows,
  parseStudentImportRows,
  parseStudentNicknameImportRows,
  normalizeTargetClassIds,
  sortClassesNaturally,
  sortLearningObjectives,
} from './academicLogic';
import {
  AcademicUser,
  AttendanceRecord,
  GradeWeightConfig,
  LearningObjectiveTP,
  LmsAssignment,
  LmsQuiz,
  LmsSubmission,
  QuizAttempt,
  QuizQuestion,
  SchoolClass,
} from '../types/academic';

test('calculateQuizScore grades multiple-choice answers accurately', () => {
  const questions: QuizQuestion[] = [
    { id: 'q1', question: '2 + 2 = ?', options: ['3', '4', '5', '6'], correctIndex: 1 },
    { id: 'q2', question: '3 * 3 = ?', options: ['6', '9', '12', '15'], correctIndex: 1 },
    { id: 'q3', question: '10 - 7 = ?', options: ['2', '3', '4', '5'], correctIndex: 1 },
  ];

  const perfect = calculateQuizScore(questions, { q1: 1, q2: 1, q3: 1 });
  assert.equal(perfect.score, 100);
  assert.equal(perfect.correctCount, 3);
  assert.equal(perfect.totalQuestions, 3);

  const partial = calculateQuizScore(questions, { q1: 1, q2: 0, q3: 1 });
  assert.equal(partial.score, 67);
  assert.equal(partial.correctCount, 2);
});

test('isAssignmentLate detects submissions past deadline', () => {
  assert.equal(isAssignmentLate('2026-12-20T23:59:00Z', '2026-12-20T12:00:00Z'), false);
  assert.equal(isAssignmentLate('2026-12-20T23:59:00Z', '2026-12-21T00:01:00Z'), true);
});

test('calculateWeightedFinalScore applies configurable weights correctly', () => {
  const weights: GradeWeightConfig = { assignmentWeight: 30, quizWeight: 30, examWeight: 40 };
  const finalScore = calculateWeightedFinalScore(90, 80, 85, weights);
  // (90*30 + 80*30 + 85*40) / 100 = (2700 + 2400 + 3400)/100 = 85
  assert.equal(finalScore, 85);
});

test('computeSubjectGrade integrates LMS assignments, quizzes, and SAS into e-Rapor', () => {
  const tps: LearningObjectiveTP[] = [
    { id: 'tp1', subjectId: 'sub1', code: 'TP.1', description: 'Menganalisis fungsi kuadrat' },
    { id: 'tp2', subjectId: 'sub1', code: 'TP.2', description: 'Menyelesaikan sistem persamaan linear' },
  ];
  const assignments: LmsAssignment[] = [
    {
      id: 'a1',
      subjectId: 'sub1',
      classId: 'c1',
      teacherId: 'g1',
      tpId: 'tp1',
      title: 'Tugas Fungsi',
      instructions: 'Kerjakan',
      deadline: '2026-12-20T23:59:00Z',
      maxScore: 100,
      createdAt: '2026-12-01T08:00:00Z',
    },
  ];
  const submissions: LmsSubmission[] = [
    {
      id: 's1',
      assignmentId: 'a1',
      studentId: 'stu1',
      submittedAt: '2026-12-10T10:00:00Z',
      answerText: 'Jawaban terlampir',
      status: 'Dinilai',
      score: 92,
    },
  ];
  const quizzes: LmsQuiz[] = [
    {
      id: 'qz1',
      subjectId: 'sub1',
      classId: 'c1',
      tpId: 'tp2',
      title: 'Kuis SPLTV',
      durationMinutes: 20,
      questions: [],
      isPublished: true,
      createdAt: '2026-12-05T08:00:00Z',
    },
  ];
  const attempts: QuizAttempt[] = [
    {
      id: 'qa1',
      quizId: 'qz1',
      studentId: 'stu1',
      answers: {},
      score: 72,
      correctCount: 7,
      totalQuestions: 10,
      submittedAt: '2026-12-06T09:00:00Z',
    },
  ];

  const computed = computeSubjectGrade(
    'Ananda Putri Lestari',
    'Matematika',
    tps,
    assignments,
    submissions,
    quizzes,
    attempts,
    {
      id: 'gr1',
      studentId: 'stu1',
      subjectId: 'sub1',
      classId: 'c1',
      sasScore: 84,
      manualTpOverrides: {},
      isFinalized: false,
    },
    { assignmentWeight: 35, quizWeight: 35, examWeight: 30 },
    'stu1'
  );

  // formativeAvg = 92, quizAvg = 72, sas = 84
  // (92*35 + 72*35 + 84*30) / 100 = (3220 + 2520 + 2520)/100 = 82.6 -> 83
  assert.equal(computed.formativeAvg, 92);
  assert.equal(computed.quizAvg, 72);
  assert.equal(computed.finalScore, 83);
  assert.equal(computed.predicate, 'B');
  assert.match(computed.autoDescription, /menganalisis fungsi kuadrat/i);
  assert.match(computed.autoDescription, /perlu pendampingan/i);
});

test('generateCompetencyDescription handles single and empty TP lists gracefully', () => {
  const emptyDesc = generateCompetencyDescription('Budi', 'Fisika', []);
  assert.match(emptyDesc, /belum memiliki nilai/i);
});

test('calculateAttendanceStats computes H/S/I/A counts and attendance percentage', () => {
  const records: AttendanceRecord[] = [
    { id: '1', date: '2026-12-01', classId: 'c1', studentId: 'stu1', status: 'H', recordedBy: 'g1' },
    { id: '2', date: '2026-12-02', classId: 'c1', studentId: 'stu1', status: 'H', recordedBy: 'g1' },
    { id: '3', date: '2026-12-03', classId: 'c1', studentId: 'stu1', status: 'S', recordedBy: 'g1' },
    { id: '4', date: '2026-12-04', classId: 'c1', studentId: 'stu1', status: 'H', recordedBy: 'g1' },
    { id: '5', date: '2026-12-05', classId: 'c1', studentId: 'stu2', status: 'A', recordedBy: 'g1' },
  ];

  const stu1Stats = calculateAttendanceStats(records, 'stu1');
  assert.equal(stu1Stats.H, 3);
  assert.equal(stu1Stats.S, 1);
  assert.equal(stu1Stats.I, 0);
  assert.equal(stu1Stats.A, 0);
  assert.equal(stu1Stats.total, 4);
  assert.equal(stu1Stats.presentRate, 75);
});

test('normalizeClassInput validates required name and clamps fields safely', () => {
  const empty = normalizeClassInput({
    name: '   ',
    gradeLevel: 10,
    program: 'Tanpa Program',
    homeroomTeacherId: '',
    academicYearId: 'ay1',
  });
  assert.equal(empty.ok, false);

  const valid = normalizeClassInput({
    name: '  XI-STEM-1  ',
    gradeLevel: 11,
    program: 'STEM',
    homeroomTeacherId: ' u-guru-1 ',
    academicYearId: ' ay-1 ',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.name, 'XI-STEM-1');
    assert.equal(valid.data.gradeLevel, 11);
    assert.equal(valid.data.program, 'STEM');
    assert.equal(valid.data.homeroomTeacherId, 'u-guru-1');
    assert.equal(valid.data.academicYearId, 'ay-1');
  }
});

test('normalizeSubjectInput validates code/name and enforces Firestore bounds', () => {
  const missing = normalizeSubjectInput({
    code: '',
    name: 'Kimia',
    teacherId: 'g1',
    hoursPerWeek: 4,
    kktp: 75,
    classIds: ['c1'],
  });
  assert.equal(missing.ok, false);

  const normalized = normalizeSubjectInput({
    code: '  kim-f11  ',
    name: '  Kimia Terapan  ',
    teacherId: ' g-1 ',
    hoursPerWeek: 99,
    kktp: 120,
    classIds: ['c1', 'c1', ' ', 'c2'],
  });
  assert.equal(normalized.ok, true);
  if (normalized.ok) {
    assert.equal(normalized.data.code, 'KIM-F11');
    assert.equal(normalized.data.name, 'Kimia Terapan');
    assert.equal(normalized.data.hoursPerWeek, 20);
    assert.equal(normalized.data.kktp, 100);
    assert.deepEqual(normalized.data.classIds, ['c1', 'c2']);
  }
});

test('parseStudentImportRows validates rows, maps class names, applies default class, and rejects duplicates', () => {
  const classes: SchoolClass[] = [
    {
      id: 'cls-1',
      name: 'X-1',
      gradeLevel: 10,
      program: 'Tanpa Program',
      homeroomTeacherId: 'g1',
      academicYearId: 'ay1',
    },
    {
      id: 'cls-2',
      name: 'XI-STEM-1',
      gradeLevel: 11,
      program: 'STEM',
      homeroomTeacherId: 'g2',
      academicYearId: 'ay1',
    },
  ];
  const existingUsers: AcademicUser[] = [
    {
      id: 'u1',
      roleId: 'siswa',
      name: 'Siswa Lama',
      identifier: '0090000001',
      email: 'lama@siswa.sch.id',
      classId: 'cls-1',
    },
  ];

  const rows: unknown[][] = [
    ['Nama Lengkap *', 'NISN *', 'Nama Panggilan', 'Kelas', 'Jenis Kelamin (L/P)'],
    ['Naufal Hidayat', '0094512999', 'Naufal', 'x-1', 'L'],
    ['Siti Rahma', 94513000, 'Siti', '', 'perempuan'],
    [null, null, null, null, null], // blank row skipped
    ['Duplikat Lama', '0090000001', 'Lama', 'XI-STEM-1', 'L'],
    ['Kelas Asing', '0094513001', 'Asing', 'XII-IPS-1', 'P'],
    ['Duplikat File', '0094512999', 'Dup', 'X-1', 'X'],
  ];

  const result = parseStudentImportRows(rows, classes, existingUsers, 'cls-2');
  assert.equal(result.validRows.length, 2);
  assert.equal(result.validRows[0].name, 'Naufal Hidayat');
  assert.equal(result.validRows[0].nickname, 'Naufal');
  assert.equal(result.validRows[0].classId, 'cls-1');
  assert.equal(result.validRows[0].gender, 'L');

  assert.equal(result.validRows[1].identifier, '94513000');
  assert.equal(result.validRows[1].nickname, 'Siti');
  assert.equal(result.validRows[1].classId, 'cls-2');
  assert.equal(result.validRows[1].gender, 'P');

  assert.equal(result.errors.length, 3);
  assert.equal(result.errors[0].rowNumber, 5);
  assert.match(result.errors[0].message, /sudah terdaftar/i);
  assert.equal(result.errors[1].rowNumber, 6);
  assert.match(result.errors[1].message, /tidak ditemukan/i);
  assert.equal(result.errors[2].rowNumber, 7);
  assert.match(result.errors[2].message, /duplikat/i);
});

test('normalizeStudentBiodata compacts empty fields and clamps long values', () => {
  assert.equal(normalizeStudentBiodata({}), undefined);
  assert.equal(normalizeStudentBiodata({ nis: '   ', fatherName: '' }), undefined);

  const bio = normalizeStudentBiodata({
    nis: ' 242510282 ',
    birthPlace: ' Bandung Barat ',
    birthDate: '2008-04-06',
    religion: 'Islam',
    familyStatus: 'Anak Kandung',
    childOrder: '1',
    previousSchool: 'SMP NEGERI 1 CILILIN',
    fatherName: 'Samsul Anwar',
    motherName: 'Risma Hesty',
    guardianName: '',
  });

  assert.ok(bio);
  assert.equal(bio.nis, '242510282');
  assert.equal(bio.birthPlace, 'Bandung Barat');
  assert.equal(bio.guardianName, undefined);
});

test('normalizeSchoolProfileInput validates schoolName and defaults educationLevel', () => {
  const invalid = normalizeSchoolProfileInput({ schoolName: '   ' });
  assert.equal(invalid.ok, false);

  const valid = normalizeSchoolProfileInput({
    schoolName: ' SMAN 1 CILILIN ',
    educationLevel: 'SMA',
    npsn: '20206146',
    city: 'Kab. Bandung Barat',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.schoolName, 'SMAN 1 CILILIN');
    assert.equal(valid.data.npsn, '20206146');
  }
});

test('formatIndonesianDate converts YYYY-MM-DD into Indonesian date text', () => {
  assert.equal(formatIndonesianDate('2008-04-06'), '06 April 2008');
  assert.equal(formatIndonesianDate('2024-07-15'), '15 Juli 2024');
  assert.equal(formatIndonesianDate('15 Juli 2024'), '15 Juli 2024');
});

test('parseStudentImportRows extracts optional biodata columns from extended Excel sheet', () => {
  const classes: SchoolClass[] = [
    {
      id: 'cls-1',
      name: 'X-1',
      gradeLevel: 10,
      program: 'Tanpa Program',
      homeroomTeacherId: 'g1',
      academicYearId: 'ay1',
    },
  ];
  const rows: unknown[][] = [
    [
      'Nama Lengkap *',
      'NISN *',
      'Nama Panggilan',
      'Kelas',
      'Jenis Kelamin (L/P)',
      'NIS',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Agama',
      'Status dalam Keluarga',
      'Anak ke',
      'Alamat Peserta Didik',
      'No Telepon Siswa',
      'Sekolah Asal',
      'Diterima di Kelas',
      'Tanggal Diterima',
      'Nama Ayah',
      'Nama Ibu',
      'Alamat Orang Tua',
      'No Telepon Orang Tua',
      'Pekerjaan Ayah',
      'Pekerjaan Ibu',
      'Nama Wali Siswa',
      'Alamat Wali',
      'No Telepon Wali',
      'Pekerjaan Wali',
    ],
    [
      'NAUFAL ALFI AL JAWI',
      '0088899509',
      'Naufal',
      'X-1',
      'L',
      '242510282',
      'Bandung Barat',
      '2008-04-06',
      'Islam',
      'Anak Kandung',
      '1',
      'Kp. Saar Mutiara RT/RW 003/006 Ds. Karangtanjung, Cililin',
      '088223041014',
      'SMP NEGERI 1 CILILIN',
      'X',
      '2024-07-15',
      'Samsul Anwar',
      'Risma Hesty',
      'Kp. Saar Mutiara RT/RW 003/006 Ds. Karangtanjung, Cililin',
      '',
      'Buruh',
      'Karyawan Swasta',
      '',
      '',
      '',
      '',
    ],
  ];

  const parsed = parseStudentImportRows(rows, classes, [], '');
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.validRows.length, 1);
  assert.equal(parsed.validRows[0].nickname, 'Naufal');
  assert.equal(parsed.validRows[0].studentBiodata?.nis, '242510282');
  assert.equal(parsed.validRows[0].studentBiodata?.previousSchool, 'SMP NEGERI 1 CILILIN');
  assert.equal(parsed.validRows[0].studentBiodata?.fatherName, 'Samsul Anwar');
  assert.equal(parsed.validRows[0].studentBiodata?.motherOccupation, 'Karyawan Swasta');
});

test('matchSchoolClass matches XII 7 variations without confusing grades or unknown classes', () => {
  const classes: SchoolClass[] = [
    {
      id: 'cls-x7',
      name: 'X-7',
      gradeLevel: 10,
      program: 'Tanpa Program',
      homeroomTeacherId: '',
      academicYearId: 'ay1',
    },
    {
      id: 'cls-xi7',
      name: 'XI-7',
      gradeLevel: 11,
      program: 'STEM',
      homeroomTeacherId: '',
      academicYearId: 'ay1',
    },
    {
      id: 'cls-xii7',
      name: 'XII-7',
      gradeLevel: 12,
      program: 'STEM',
      homeroomTeacherId: '',
      academicYearId: 'ay1',
    },
  ];

  assert.equal(matchSchoolClass('XII 7', classes)?.id, 'cls-xii7');
  assert.equal(matchSchoolClass('XII-7', classes)?.id, 'cls-xii7');
  assert.equal(matchSchoolClass('XII.7', classes)?.id, 'cls-xii7');
  assert.equal(matchSchoolClass('XII7', classes)?.id, 'cls-xii7');
  assert.equal(matchSchoolClass('12 7', classes)?.id, 'cls-xii7');
  assert.equal(matchSchoolClass('12-7', classes)?.id, 'cls-xii7');
  assert.equal(matchSchoolClass('Kelas\u00A0XII  7', classes)?.id, 'cls-xii7');
  assert.equal(matchSchoolClass('XI 7', classes)?.id, 'cls-xi7');
  assert.equal(matchSchoolClass('X 7', classes)?.id, 'cls-x7');
  assert.equal(matchSchoolClass('XII-IPS-1', classes), undefined);
});

test('parseStudentImportRows detects header rows below title banners and avoids Diterima di Kelas collision', () => {
  const classes: SchoolClass[] = [
    {
      id: 'cls-xii7',
      name: 'XII-7',
      gradeLevel: 12,
      program: 'STEM',
      homeroomTeacherId: '',
      academicYearId: 'ay1',
    },
  ];
  const rows: unknown[][] = [
    ['DAFTAR PESERTA DIDIK KELAS XII 7'],
    [],
    ['Diterima di Kelas', 'Nama Lengkap *', 'NISN *', 'Email *', 'Kelas', 'JK'],
    ['X', 'Raka\u00A0Pratama', '0081112223', 'Raka', 'XII 7', 'LK'],
    ['X', 'Dina Lestari', '0081112224', '-', '12-7', 'PR'],
    ['X', 'Budi Santoso', '0081112225', 'budi@siswa.sch.id', 'Kelas XII.7', 'Pria'],
  ];

  const parsed = parseStudentImportRows(rows, classes, [], '');
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.validRows.length, 3);
  assert.equal(parsed.validRows[0].name, 'Raka Pratama');
  assert.equal(parsed.validRows[0].nickname, 'Raka');
  assert.equal(parsed.validRows[0].email, undefined);
  assert.equal(parsed.validRows[0].classId, 'cls-xii7');
  assert.equal(parsed.validRows[0].gender, 'L');
  assert.equal(parsed.validRows[0].studentBiodata?.acceptedGrade, 'X');

  assert.equal(parsed.validRows[1].nickname, undefined);
  assert.equal(parsed.validRows[1].email, undefined);
  assert.equal(parsed.validRows[1].classId, 'cls-xii7');
  assert.equal(parsed.validRows[1].gender, 'P');

  assert.equal(parsed.validRows[2].email, 'budi@siswa.sch.id');
  assert.equal(parsed.validRows[2].classId, 'cls-xii7');
  assert.equal(parsed.validRows[2].gender, 'L');
});

test('normalizeTPInput validates required fields and enforces Firestore bounds', () => {
  assert.equal(
    normalizeTPInput({ subjectId: '', code: 'TP.1', description: 'Deskripsi' }).ok,
    false
  );
  assert.equal(
    normalizeTPInput({ subjectId: 'sub-1', code: '   ', description: 'Deskripsi' }).ok,
    false
  );
  assert.equal(
    normalizeTPInput({ subjectId: 'sub-1', code: 'TP.1', description: '   ' }).ok,
    false
  );
  assert.equal(
    normalizeTPInput({ subjectId: 'sub-1', code: 'T'.repeat(25), description: 'Deskripsi' }).ok,
    false
  );
  assert.equal(
    normalizeTPInput({ subjectId: 'sub-1', code: 'TP.1', description: 'a'.repeat(401) }).ok,
    false
  );

  const valid = normalizeTPInput({
    subjectId: ' sub-1 ',
    code: '  TP.4  ',
    description: '  Menganalisis   konsep matriks  dan aplikasinya.  ',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.subjectId, 'sub-1');
    assert.equal(valid.data.code, 'TP.4');
    assert.equal(valid.data.description, 'Menganalisis konsep matriks dan aplikasinya.');
  }
});

test('parseStudentEmailImportRows matches NISN including leading-zero fallback and flags errors', () => {
  const classes: SchoolClass[] = [
    {
      id: 'cls-12a',
      name: 'XII-7',
      gradeLevel: 12,
      program: 'STEM',
      homeroomTeacherId: '',
      academicYearId: 'ay-1',
    },
  ];
  const existingUsers: AcademicUser[] = [
    {
      id: 's-1',
      roleId: 'siswa',
      name: 'Naufal Alfi',
      identifier: '0088899509',
      classId: 'cls-12a',
    },
    {
      id: 's-2',
      roleId: 'siswa',
      name: 'Siti Rahma',
      identifier: '0088899510',
      email: 'siti.lama@sma.belajar.id',
      classId: 'cls-12a',
    },
    {
      id: 's-3',
      roleId: 'siswa',
      name: 'Budi Santoso',
      identifier: '0088899511',
      email: 'budi@sma.belajar.id',
      classId: 'cls-12a',
    },
    {
      id: 'g-1',
      roleId: 'guru',
      name: 'Pak Guru',
      identifier: '19800101',
      email: 'guru@guru.sma.belajar.id',
    },
  ];

  const rows: unknown[][] = [
    ['DAFTAR AKUN BELAJAR.ID'],
    ['No', 'Nama', 'NISN', 'Akun belajar.id'],
    [1, 'Naufal Alfi', 88899509, 'naufal@sma.belajar.id'], // leading zero dropped by Excel
    [2, 'Siti Rahma', '0088899510', 'siti.baru@sma.belajar.id'], // overwrite existing
    [3, 'Budi Santoso', '0088899511', 'BUDI@sma.belajar.id'], // unchanged (case-insensitive)
    [4, 'Tanpa Data', '0099999999', 'asing@sma.belajar.id'], // unmatched NISN
    [5, 'Email Guru', '0088899509', 'guru@guru.sma.belajar.id'], // dup NISN in file
    [6, 'Format Salah', '0088899512', 'bukan-email'], // invalid email
  ];

  const resOverwrite = parseStudentEmailImportRows(rows, existingUsers, classes, {
    overwriteExisting: true,
  });
  assert.equal(resOverwrite.updates.length, 2);
  assert.equal(resOverwrite.updates[0].studentId, 's-1');
  assert.equal(resOverwrite.updates[0].newEmail, 'naufal@sma.belajar.id');
  assert.equal(resOverwrite.updates[1].studentId, 's-2');
  assert.equal(resOverwrite.updates[1].currentEmail, 'siti.lama@sma.belajar.id');
  assert.equal(resOverwrite.updates[1].newEmail, 'siti.baru@sma.belajar.id');
  assert.equal(resOverwrite.unchangedCount, 1);
  assert.equal(resOverwrite.skippedExistingCount, 0);
  assert.equal(resOverwrite.unmatchedRows.length, 1);
  assert.equal(resOverwrite.unmatchedRows[0].identifier, '0099999999');
  assert.equal(resOverwrite.errors.length, 2);

  const resNoOverwrite = parseStudentEmailImportRows(rows, existingUsers, classes, {
    overwriteExisting: false,
  });
  assert.equal(resNoOverwrite.updates.length, 1);
  assert.equal(resNoOverwrite.updates[0].studentId, 's-1');
  assert.equal(resNoOverwrite.skippedExistingCount, 1);
});

test('sortLearningObjectives sorts TP codes naturally and alphabetically without mutating input', () => {
  const input = [
    { id: '4', subjectId: 's1', code: 'TP.10', description: 'Sepuluh' },
    { id: '2', subjectId: 's1', code: 'TP.2', description: 'Dua' },
    { id: '5', subjectId: 's1', code: 'TP.B', description: 'B' },
    { id: '1', subjectId: 's1', code: 'TP.1', description: 'Satu' },
    { id: '3', subjectId: 's1', code: 'TP.A', description: 'A' },
  ];
  const sorted = sortLearningObjectives(input);
  assert.deepEqual(
    sorted.map((t) => t.code),
    ['TP.1', 'TP.2', 'TP.10', 'TP.A', 'TP.B']
  );
  // original array remains untouched
  assert.equal(input[0].code, 'TP.10');
});

test('calculateQuizResult deducts violation penalties safely and clamps final score at zero', () => {
  const questions = [
    { id: 'q1', question: '1+1?', options: ['1', '2', '3'], correctIndex: 1 },
    { id: 'q2', question: '2+2?', options: ['3', '4', '5'], correctIndex: 1 },
    { id: 'q3', question: '3+3?', options: ['5', '6', '7'], correctIndex: 1 },
    { id: 'q4', question: '4+4?', options: ['7', '8', '9'], correctIndex: 1 },
  ];
  const answers = { q1: 1, q2: 1, q3: 1, q4: 0 }; // 75%

  const clean = calculateQuizResult(questions, answers, 0, 10);
  assert.equal(clean.rawScore, 75);
  assert.equal(clean.penaltyPoints, 0);
  assert.equal(clean.score, 75);

  const penalized = calculateQuizResult(questions, answers, 2, 10);
  assert.equal(penalized.rawScore, 75);
  assert.equal(penalized.violationCount, 2);
  assert.equal(penalized.penaltyPoints, 20);
  assert.equal(penalized.score, 55);

  const floored = calculateQuizResult(questions, answers, 10, 15);
  assert.equal(floored.rawScore, 75);
  assert.equal(floored.penaltyPoints, 75);
  assert.equal(floored.score, 0);

  const zeroWithViolations = calculateQuizResult(questions, { q1: 0, q2: 0, q3: 0, q4: 0 }, 8, 25);
  assert.equal(zeroWithViolations.rawScore, 0);
  assert.equal(zeroWithViolations.penaltyPoints, 0);
  assert.equal(zeroWithViolations.score, 0);

  const negativeAttempt = calculateQuizResult(questions, { q1: 1, q2: 0, q3: 0, q4: 0 }, 12, 10);
  assert.equal(negativeAttempt.rawScore, 25);
  assert.equal(negativeAttempt.penaltyPoints, 25);
  assert.equal(negativeAttempt.score, 0);

  const noPenalty = calculateQuizResult(questions, answers, 5, 0);
  assert.equal(noPenalty.penaltyPoints, 0);
  assert.equal(noPenalty.score, 75);
});

test('parseStudentNicknameImportRows matches NISN with leading-zero fallback, overwrite flag, and errors', () => {
  const classes: SchoolClass[] = [
    {
      id: 'c-1',
      name: 'XII-7',
      gradeLevel: 12,
      program: 'Tanpa Program',
      homeroomTeacherId: '',
      academicYearId: 'y-1',
    },
  ];
  const existingUsers: AcademicUser[] = [
    { id: 's-1', roleId: 'siswa', name: 'Naufal Alfi', identifier: '0088899509', classId: 'c-1' },
    { id: 's-2', roleId: 'siswa', name: 'Siti Rahma', identifier: '0088899510', nickname: 'Siti', classId: 'c-1' },
    { id: 's-3', roleId: 'siswa', name: 'Budi Santoso', identifier: '0088899511', nickname: 'Budi', classId: 'c-1' },
  ];

  const rows: unknown[][] = [
    ['DAFTAR NAMA PANGGILAN SISWA'],
    ['No', 'Nama Lengkap', 'NISN', 'Nama Panggilan'],
    [1, 'Naufal Alfi', 88899509, 'Naufal'], // leading zero stripped by Excel
    [2, 'Siti Rahma', '0088899510', 'Rahma'], // overwrite existing
    [3, 'Budi Santoso', '0088899511', 'budi'], // unchanged (case-insensitive)
    [4, 'Tanpa Data', '0099999999', 'Asing'], // unmatched NISN
    [5, 'Duplikat', '0088899509', 'Naufal2'], // dup NISN
    [6, 'Kosong', '0088899512', ''], // empty nickname
  ];

  const resOverwrite = parseStudentNicknameImportRows(rows, existingUsers, classes, {
    overwriteExisting: true,
  });
  assert.equal(resOverwrite.updates.length, 2);
  assert.equal(resOverwrite.updates[0].studentId, 's-1');
  assert.equal(resOverwrite.updates[0].newNickname, 'Naufal');
  assert.equal(resOverwrite.updates[1].studentId, 's-2');
  assert.equal(resOverwrite.updates[1].currentNickname, 'Siti');
  assert.equal(resOverwrite.updates[1].newNickname, 'Rahma');
  assert.equal(resOverwrite.unchangedCount, 1);
  assert.equal(resOverwrite.skippedExistingCount, 0);
  assert.equal(resOverwrite.unmatchedRows.length, 1);
  assert.equal(resOverwrite.unmatchedRows[0].identifier, '0099999999');
  assert.equal(resOverwrite.errors.length, 2);

  const resNoOverwrite = parseStudentNicknameImportRows(rows, existingUsers, classes, {
    overwriteExisting: false,
  });
  assert.equal(resNoOverwrite.updates.length, 1);
  assert.equal(resNoOverwrite.updates[0].studentId, 's-1');
  assert.equal(resNoOverwrite.skippedExistingCount, 1);
});

test('sortClassesNaturally and normalizeTargetClassIds handle grades, duplicates, and fallback', () => {
  const cls = [
    { id: 'c-12-10', gradeLevel: 12, name: 'XII 10' },
    { id: 'c-10-2', gradeLevel: 10, name: 'X 2' },
    { id: 'c-12-2', gradeLevel: 12, name: 'XII 2' },
    { id: 'c-10-1', gradeLevel: 10, name: 'X 1' },
  ];
  assert.deepEqual(
    sortClassesNaturally(cls).map((c) => c.name),
    ['X 1', 'X 2', 'XII 2', 'XII 10']
  );

  const available = cls.map((c) => c.id);
  assert.deepEqual(
    normalizeTargetClassIds(['c-12-2', 'invalid', 'c-12-2', 'c-10-1'], available, 'c-10-2'),
    ['c-12-2', 'c-10-1']
  );
  assert.deepEqual(normalizeTargetClassIds([], available, 'c-10-2'), ['c-10-2']);
  assert.deepEqual(normalizeTargetClassIds(['bad'], available, 'also-bad'), []);
});




