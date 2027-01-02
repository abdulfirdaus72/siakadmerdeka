import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SK1_ESSAY_QUESTION_ID,
  SK1_FORMATIVE_QUIZ_PRESET,
  calculateMixedQuizResult,
  getEssayAnswerKey,
  getSk1KktpStatus,
  resolveQuizKktp,
  scoreCustomEssayParts,
  scoreSk1EssayParts,
} from '../data/sk1FormativeQuiz';
import {
  buildSupabaseAttemptInsert,
  mapSupabaseAttemptRow,
} from './supabaseQuizMapper';

const PERFECT_MCQ: Record<string, number> = {
  sk1_q1: 1, // B
  sk1_q2: 3, // D
  sk1_q3: 2, // C
  sk1_q4: 0, // A
  sk1_q5: 4, // E
  sk1_q6: 1, // B
  sk1_q7: 3, // D
  sk1_q8: 2, // C
};

test('SK.1 preset matches PDF structure: 8 PG (80 poin) + 1 Uraian (20 poin) = 100 poin', () => {
  const qs = SK1_FORMATIVE_QUIZ_PRESET.questions;
  assert.equal(qs.length, 9);
  const mcqs = qs.filter((q) => q.type !== 'essay');
  const essays = qs.filter((q) => q.type === 'essay');
  assert.equal(mcqs.length, 8);
  assert.equal(essays.length, 1);

  assert.deepEqual(
    mcqs.map((q) => q.correctIndex),
    [1, 3, 2, 0, 4, 1, 3, 2]
  );

  const mcqTotalPts = mcqs.reduce((s, q) => s + (q.points ?? 0), 0);
  const essayTotalPts = essays.reduce((s, q) => s + (q.points ?? 0), 0);
  assert.equal(mcqTotalPts, 80);
  assert.equal(essayTotalPts, 20);
  assert.equal(SK1_FORMATIVE_QUIZ_PRESET.durationMinutes, 25);
});

test('Perfect SK.1 submission scores 100/100 for both HDMI and spreadsheet 9c choices', () => {
  const hdmiEssay = {
    [getEssayAnswerKey(SK1_ESSAY_QUESTION_ID, 'a_hw')]:
      '1) Keyboard (input), 2) Proyektor (output), 3) SSD (storage)',
    [getEssayAnswerKey(SK1_ESSAY_QUESTION_ID, 'a_sw')]:
      '1) Windows 11 (sistem operasi), 2) Google Sheets (aplikasi pengolah angka)',
    [getEssayAnswerKey(SK1_ESSAY_QUESTION_ID, 'a_bw')]:
      '1) Panitia/operator (mengolah rekap data), 2) Peserta (mengisi formulir kehadiran), 3) Teknisi (menjaga koneksi proyektor)',
    [getEssayAnswerKey(SK1_ESSAY_QUESTION_ID, 'b')]:
      'Panitia dan peserta (brainware) memasukkan data lewat formulir (input), lalu diproses CPU menggunakan sistem operasi dan spreadsheet (software), disimpan di SSD (storage), dan grafik ditampilkan melalui proyektor (output) di aula.',
    [getEssayAnswerKey(SK1_ESSAY_QUESTION_ID, 'c')]:
      'Jika kabel HDMI proyektor terputus, data dan grafik tetap diproses dan tersimpan aman di laptop, tetapi gagal tampil (output) di layar aula.',
  };

  const resHdmi = calculateMixedQuizResult(
    SK1_FORMATIVE_QUIZ_PRESET.questions,
    PERFECT_MCQ,
    hdmiEssay,
    0,
    10
  );
  assert.equal(resHdmi.mcqScore, 80);
  assert.equal(resHdmi.essayScore, 20);
  assert.equal(resHdmi.rawScore, 100);
  assert.equal(resHdmi.score, 100);
  assert.equal(resHdmi.correctCount, 8);
  assert.equal(resHdmi.mcqTotalQuestions, 8);

  const swEssay = {
    ...hdmiEssay,
    [getEssayAnswerKey(SK1_ESSAY_QUESTION_ID, 'c')]:
      'Jika software pengolah angka belum terpasang, data mentah dari formulir tetap tersimpan di laptop, tetapi tidak dapat diolah menjadi rekap atau grafik otomatis.',
  };
  const resSw = calculateMixedQuizResult(
    SK1_FORMATIVE_QUIZ_PRESET.questions,
    PERFECT_MCQ,
    swEssay,
    0,
    10
  );
  assert.equal(resSw.essayScore, 20);
  assert.equal(resSw.score, 100);
});

test('Rubric auto-grader awards partial points faithfully', () => {
  // Blank submission = 0
  const blank = scoreSk1EssayParts({});
  assert.equal(blank.totalScore, 0);
  assert.equal(blank.isComplete, false);

  // 2 HW without category = 1 pt; 1 SW with valid category = 2 pts; 1 BW with task = 2 pts
  // Workflow missing storage = 4 pts; Impact missing still-works = 4 pts
  const partial = scoreSk1EssayParts({
    a_hw: 'Keyboard dan proyektor',
    a_sw: 'Windows adalah sistem operasi',
    a_bw: 'Teknisi bertugas memeriksa kabel proyektor',
    b: 'Panitia (brainware) memasukkan data menggunakan keyboard (hardware) dan spreadsheet (software) lalu diolah dan ditampilkan ke layar proyektor.',
    c: 'Kalau kabel HDMI terputus maka grafik tidak tampil di layar aula.',
  });
  const byId = Object.fromEntries(partial.parts.map((p) => [p.partId, p.score]));
  assert.equal(byId.a_hw, 1);
  assert.equal(byId.a_sw, 2);
  assert.equal(byId.a_bw, 2);
  assert.equal(byId.b, 4);
  assert.equal(byId.c, 4);
  assert.equal(partial.totalScore, 13);
});

test('Penalty deduction clamps mixed quiz score at >= 0', () => {
  const res = calculateMixedQuizResult(
    SK1_FORMATIVE_QUIZ_PRESET.questions,
    { sk1_q1: 1 }, // 10 points PG only
    {},
    3,
    10
  );
  assert.equal(res.rawScore, 10);
  assert.equal(res.penaltyPoints, 10);
  assert.equal(res.score, 0);
});

test('Supabase quiz attempt mapper round-trips essay answers and rubric breakdown cleanly', () => {
  const essayAnswers = {
    'sk1_q9:a_hw': 'Keyboard (input), Proyektor (output)',
    'sk1_q9:a_sw': 'Windows (OS), Excel (aplikasi)',
    'sk1_q9:a_bw': 'Panitia (input data), Peserta (isi formulir)',
    'sk1_q9:b': 'Brainware input lewat keyboard, proses di CPU & spreadsheet, simpan di SSD, tampil di proyektor.',
    'sk1_q9:c': 'Kabel HDMI putus membuat tampilan gagal muncul di aula, namun data tetap aman di laptop.',
  };
  const evalRes = calculateMixedQuizResult(
    SK1_FORMATIVE_QUIZ_PRESET.questions,
    PERFECT_MCQ,
    essayAnswers,
    0,
    10
  );
  const row = buildSupabaseAttemptInsert(
    {
      id: 'qa-sk1-1',
      quizId: 'qz-sk1',
      studentId: 'stu-1',
      answers: PERFECT_MCQ,
      essayAnswers,
      essayGrading: evalRes.essayGrading,
      mcqScore: evalRes.mcqScore,
      mcqMaxScore: evalRes.mcqMaxScore,
      mcqTotalQuestions: evalRes.mcqTotalQuestions,
      essayScore: evalRes.essayScore,
      essayMaxScore: evalRes.essayMaxScore,
      score: evalRes.score,
      rawScore: evalRes.rawScore,
      correctCount: evalRes.correctCount,
      totalQuestions: evalRes.totalQuestions,
      violationCount: 0,
      penaltyPoints: 0,
      submittedAt: '2027-01-01T03:00:00.000Z',
    },
    'uid-siswa-1'
  );

  const mapped = mapSupabaseAttemptRow(row);
  assert.deepEqual(mapped.answers, PERFECT_MCQ);
  assert.deepEqual(mapped.essayAnswers, essayAnswers);
  assert.equal(mapped.mcqScore, 80);
  assert.equal(mapped.essayScore, 20);
  assert.equal(mapped.mcqTotalQuestions, 8);
  assert.equal(mapped.essayGrading?.[SK1_ESSAY_QUESTION_ID]?.totalScore, 20);
});

test('KKTP helper uses 73 threshold for Kelas X and 85 Sangat Baik', () => {
  assert.equal(SK1_FORMATIVE_QUIZ_PRESET.kktp, 73);
  assert.equal(resolveQuizKktp(10, 75), 73);
  assert.equal(resolveQuizKktp(11, 78), 78);
  assert.equal(getSk1KktpStatus(90).category, 'Sangat Baik');
  assert.equal(getSk1KktpStatus(90).isTuntas, true);
  assert.equal(getSk1KktpStatus(73).category, 'Baik');
  assert.equal(getSk1KktpStatus(73).isTuntas, true);
  assert.equal(getSk1KktpStatus(72).category, 'Cukup');
  assert.equal(getSk1KktpStatus(72).isTuntas, false);
  assert.equal(getSk1KktpStatus(59).category, 'Perlu Bimbingan');
  assert.equal(getSk1KktpStatus(59).isTuntas, false);
});

test('SK.1 essay placeholders show highest-score rubric criteria instead of example answers', () => {
  const essayQ = SK1_FORMATIVE_QUIZ_PRESET.questions.find((q) => q.id === SK1_ESSAY_QUESTION_ID);
  assert.ok(essayQ?.essayParts && essayQ.essayParts.length === 5);
  for (const part of essayQ.essayParts) {
    assert.match(part.placeholder ?? '', /^Kriteria skor tertinggi/i);
    assert.doesNotMatch(part.placeholder ?? '', /^Contoh:/i);
  }
});

test('Custom essay auto-grader scores by rubric keywords or completeness fallback', () => {
  const withKeywords = scoreCustomEssayParts(
    [
      {
        id: 'p1',
        label: 'Pengertian',
        prompt: 'Jelaskan RAM',
        maxPoints: 10,
        rubricKeywords: ['memori sementara', 'proses'],
      },
    ],
    { p1: 'RAM adalah memori sementara yang membantu proses multitasking.' }
  );
  assert.equal(withKeywords.totalScore, 10);

  const partialKeywords = scoreCustomEssayParts(
    [
      {
        id: 'p1',
        label: 'Pengertian',
        prompt: 'Jelaskan RAM',
        maxPoints: 10,
        rubricKeywords: ['memori sementara', 'proses'],
      },
    ],
    { p1: 'RAM adalah memori sementara komputer.' }
  );
  assert.equal(partialKeywords.totalScore, 5);

  const completeness = scoreCustomEssayParts(
    [
      {
        id: 'p1',
        label: 'Penjelasan',
        prompt: 'Jelaskan manfaat cloud storage',
        maxPoints: 10,
      },
    ],
    { p1: 'Cloud storage memudahkan penyimpanan berkas tugas dan akses dari mana saja.' }
  );
  assert.equal(completeness.totalScore, 10);
});
