import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { QuizEssayPart, QuizQuestion } from '../types/academic';

interface QuizQuestionsEditorProps {
  questions: QuizQuestion[];
  onChange: (next: QuizQuestion[]) => void;
  kktp: number;
}

export function createEmptyMcqQuestion(indexHint = 1): QuizQuestion {
  const uid = `qq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id: uid,
    type: 'mcq',
    points: 10,
    iktp: '',
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
    ...(indexHint < 0 ? {} : {}),
  };
}

export function createEmptyEssayQuestion(): QuizQuestion {
  const uid = `qe-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id: uid,
    type: 'essay',
    points: 10,
    iktp: '',
    question: '',
    options: [],
    correctIndex: 0,
    explanation: '',
    essayParts: [
      {
        id: 'p1',
        label: 'Aspek 1',
        prompt: '',
        maxPoints: 10,
        placeholder: 'Kriteria skor tertinggi (10 poin): Jelaskan secara lengkap dan tepat.',
        rubricKeywords: [],
      },
    ],
  };
}

export function validateQuizQuestions(questions: QuizQuestion[]): string | null {
  if (!Array.isArray(questions) || questions.length === 0) {
    return 'Tambahkan minimal 1 soal ke dalam kuis.';
  }
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const num = i + 1;
    if (!q.question.trim()) {
      return `Teks pertanyaan pada soal nomor ${num} wajib diisi.`;
    }
    if (q.type === 'essay') {
      const parts = q.essayParts ?? [];
      if (parts.length === 0) {
        return `Soal uraian nomor ${num} minimal harus memiliki 1 sub-soal/aspek penilaian.`;
      }
      for (let p = 0; p < parts.length; p += 1) {
        if (!parts[p].label.trim() || !parts[p].prompt.trim()) {
          return `Label dan pertanyaan pada sub-soal ${p + 1} di soal uraian nomor ${num} wajib diisi.`;
        }
      }
    } else {
      const filledOpts = q.options.map((o) => o.trim()).filter(Boolean);
      if (filledOpts.length < 2) {
        return `Soal pilihan ganda nomor ${num} minimal harus memiliki 2 opsi jawaban yang diisi.`;
      }
      if (!q.options[q.correctIndex] || !q.options[q.correctIndex].trim()) {
        return `Kunci jawaban pada soal nomor ${num} menunjuk ke opsi yang masih kosong.`;
      }
    }
  }
  return null;
}

export const QuizQuestionsEditor: React.FC<QuizQuestionsEditorProps> = ({
  questions,
  onChange,
  kktp,
}) => {
  const [editingId, setEditingId] = useState<string | null>(() =>
    questions.length === 1 && !questions[0].question.trim() ? questions[0].id : null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [localWarning, setLocalWarning] = useState<string | null>(null);

  const mcqCount = questions.filter((q) => q.type !== 'essay').length;
  const essayCount = questions.filter((q) => q.type === 'essay').length;
  const totalPoints = questions.reduce((sum, q) => {
    if (q.type === 'essay') {
      const partSum = (q.essayParts ?? []).reduce((ps, p) => ps + (Number(p.maxPoints) || 0), 0);
      return sum + (typeof q.points === 'number' && q.points > 0 ? q.points : partSum || 20);
    }
    return sum + (typeof q.points === 'number' && q.points > 0 ? q.points : 10);
  }, 0);

  const updateQuestion = (id: string, updater: (q: QuizQuestion) => QuizQuestion) => {
    onChange(questions.map((q) => (q.id === id ? updater(q) : q)));
  };

  const handleAddMcq = () => {
    const nextQ = createEmptyMcqQuestion(questions.length + 1);
    onChange([...questions, nextQ]);
    setEditingId(nextQ.id);
    setConfirmDeleteId(null);
    setLocalWarning(null);
  };

  const handleAddEssay = () => {
    const nextQ = createEmptyEssayQuestion();
    onChange([...questions, nextQ]);
    setEditingId(nextQ.id);
    setConfirmDeleteId(null);
    setLocalWarning(null);
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const copy = [...questions];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
  };

  const handleDelete = (id: string) => {
    if (questions.length <= 1) {
      setLocalWarning('Minimal 1 soal wajib ada di dalam kuis.');
      setConfirmDeleteId(null);
      return;
    }
    onChange(questions.filter((q) => q.id !== id));
    if (editingId === id) setEditingId(null);
    setConfirmDeleteId(null);
    setLocalWarning(null);
  };

  const handleAddOption = (qId: string) => {
    updateQuestion(qId, (q) => {
      if (q.options.length >= 6) return q;
      return { ...q, options: [...q.options, ''] };
    });
  };

  const handleRemoveOption = (qId: string, optIdx: number) => {
    updateQuestion(qId, (q) => {
      if (q.options.length <= 2) return q;
      const nextOpts = q.options.filter((_, idx) => idx !== optIdx);
      let nextCorrect = q.correctIndex;
      if (optIdx === q.correctIndex) nextCorrect = 0;
      else if (optIdx < q.correctIndex) nextCorrect = Math.max(0, q.correctIndex - 1);
      return { ...q, options: nextOpts, correctIndex: nextCorrect };
    });
  };

  const handleAddEssayPart = (qId: string) => {
    updateQuestion(qId, (q) => {
      const currentParts = q.essayParts ?? [];
      const newPart: QuizEssayPart = {
        id: `p${Date.now().toString(36).slice(-4)}`,
        label: `Aspek ${currentParts.length + 1}`,
        prompt: '',
        maxPoints: 5,
        placeholder: 'Kriteria skor tertinggi (5 poin): Jelaskan secara lengkap dan tepat.',
        rubricKeywords: [],
      };
      const nextParts = [...currentParts, newPart];
      const nextPoints = nextParts.reduce((s, p) => s + (Number(p.maxPoints) || 0), 0);
      return { ...q, essayParts: nextParts, points: nextPoints };
    });
  };

  const handleUpdateEssayPart = (
    qId: string,
    partId: string,
    patch: Partial<QuizEssayPart>
  ) => {
    updateQuestion(qId, (q) => {
      const nextParts = (q.essayParts ?? []).map((p) =>
        p.id === partId ? { ...p, ...patch } : p
      );
      const nextPoints = nextParts.reduce((s, p) => s + (Number(p.maxPoints) || 0), 0);
      return {
        ...q,
        essayParts: nextParts,
        points: patch.maxPoints !== undefined ? Math.max(1, nextPoints) : q.points,
      };
    });
  };

  const handleRemoveEssayPart = (qId: string, partId: string) => {
    updateQuestion(qId, (q) => {
      const currentParts = q.essayParts ?? [];
      if (currentParts.length <= 1) return q;
      const nextParts = currentParts.filter((p) => p.id !== partId);
      const nextPoints = nextParts.reduce((s, p) => s + (Number(p.maxPoints) || 0), 0);
      return { ...q, essayParts: nextParts, points: Math.max(1, nextPoints) };
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold text-slate-900">
            Daftar Butir Soal ({questions.length} soal)
          </p>
          <p className="text-[11px] text-slate-600">
            {mcqCount} PG{essayCount > 0 ? ` + ${essayCount} Uraian Auto-Nilai` : ''} · Total{' '}
            <span className="font-mono font-bold text-slate-900">{totalPoints} poin</span> · KKTP{' '}
            <span className="font-mono font-bold text-blue-800">{kktp}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddMcq}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-800 hover:bg-blue-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah PG</span>
          </button>
          <button
            type="button"
            onClick={handleAddEssay}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Uraian</span>
          </button>
        </div>
      </div>

      {localWarning && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
          {localWarning}
        </div>
      )}

      <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-0.5">
        {questions.map((q, idx) => {
          const isEditing = editingId === q.id;
          const isConfirmingDel = confirmDeleteId === q.id;
          const isEssay = q.type === 'essay';
          const effectivePts = isEssay
            ? typeof q.points === 'number' && q.points > 0
              ? q.points
              : (q.essayParts ?? []).reduce((s, p) => s + (Number(p.maxPoints) || 0), 0) || 20
            : typeof q.points === 'number' && q.points > 0
              ? q.points
              : 10;

          return (
            <div
              key={q.id}
              className={`rounded-xl border bg-white p-3 space-y-3 transition-colors ${
                isEditing ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-slate-900">#{idx + 1}</span>
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                        isEssay
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-blue-200 bg-blue-50 text-blue-800'
                      }`}
                    >
                      {isEssay
                        ? q.rubricKey === 'sk1_q9'
                          ? 'Uraian · Rubrik Resmi SK.1'
                          : 'Uraian Auto-Nilai'
                        : 'Pilihan Ganda'}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-600">
                      {effectivePts} poin
                    </span>
                    {q.iktp && (
                      <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {q.iktp}
                      </span>
                    )}
                    {!isEssay && (
                      <span className="text-[10px] font-medium text-emerald-700">
                        Kunci: {String.fromCharCode(65 + q.correctIndex)}
                      </span>
                    )}
                  </div>
                  {!isEditing && (
                    <p className="text-xs text-slate-700 line-clamp-2 whitespace-pre-line">
                      {q.question.trim() ? (
                        q.question
                      ) : (
                        <em className="text-slate-400">Pertanyaan belum diisi — klik Edit</em>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label={`Pindahkan soal ${idx + 1} ke atas`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === questions.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label={`Pindahkan soal ${idx + 1} ke bawah`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(isEditing ? null : q.id);
                      setConfirmDeleteId(null);
                      setLocalWarning(null);
                    }}
                    className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                      isEditing
                        ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700'
                    }`}
                  >
                    {isEditing ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Selesai</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Edit</span>
                      </>
                    )}
                  </button>
                  {isConfirmingDel ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(q.id)}
                        className="inline-flex min-h-[32px] items-center rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(q.id);
                        setLocalWarning(null);
                      }}
                      aria-label={`Hapus soal ${idx + 1}`}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-red-700 hover:border-red-300 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditing && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700">
                        Bobot Poin
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={effectivePts}
                        onChange={(e) => {
                          const next = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1)));
                          updateQuestion(q.id, (prev) => ({ ...prev, points: next }));
                        }}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-700">
                        Indikator / IKTP (opsional)
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={q.iktp ?? ''}
                        onChange={(e) =>
                          updateQuestion(q.id, (prev) => ({ ...prev, iktp: e.target.value }))
                        }
                        placeholder="Mis. IKTP 1"
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700">
                      {isEssay ? 'Teks Skenario / Soal Uraian' : 'Teks Pertanyaan'}
                    </label>
                    <textarea
                      rows={3}
                      value={q.question}
                      onChange={(e) =>
                        updateQuestion(q.id, (prev) => ({ ...prev, question: e.target.value }))
                      }
                      placeholder={
                        isEssay
                          ? 'Tuliskan skenario atau pertanyaan utama uraian...'
                          : 'Tuliskan pertanyaan pilihan ganda...'
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  {!isEssay ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-700">
                          Opsi Jawaban & Kunci Benar
                        </span>
                        {q.options.length < 6 && (
                          <button
                            type="button"
                            onClick={() => handleAddOption(q.id)}
                            className="text-[11px] font-semibold text-blue-700 hover:underline"
                          >
                            + Tambah Opsi
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const letter = String.fromCharCode(65 + optIdx);
                          const isKey = q.correctIndex === optIdx;
                          return (
                            <div key={optIdx} className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuestion(q.id, (prev) => ({ ...prev, correctIndex: optIdx }))
                                }
                                title={`Jadikan Opsi ${letter} sebagai kunci benar`}
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold transition-colors ${
                                  isKey
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300'
                                }`}
                              >
                                {letter}
                              </button>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const nextOpts = [...q.options];
                                  nextOpts[optIdx] = e.target.value;
                                  updateQuestion(q.id, (prev) => ({ ...prev, options: nextOpts }));
                                }}
                                placeholder={`Teks opsi ${letter}`}
                                className={`h-9 flex-1 rounded-lg border px-2.5 text-xs ${
                                  isKey ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'
                                }`}
                              />
                              {q.options.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOption(q.id, optIdx)}
                                  aria-label={`Hapus opsi ${letter}`}
                                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Klik huruf opsi (A–{String.fromCharCode(64 + q.options.length)}) berwarna hijau untuk menetapkan kunci jawaban benar.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold text-slate-800">
                            Sub-soal / Aspek Penilaian Uraian
                          </span>
                          {q.rubricKey === 'sk1_q9' && (
                            <p className="text-[10px] text-emerald-700">
                              Menggunakan rubrik penilaian otomatis resmi TP SK.1 (jangan ubah urutan aspek).
                            </p>
                          )}
                        </div>
                        {q.rubricKey !== 'sk1_q9' && (
                          <button
                            type="button"
                            onClick={() => handleAddEssayPart(q.id)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            <span>Tambah Sub-soal</span>
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {(q.essayParts ?? []).map((part) => (
                          <div
                            key={part.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={part.label}
                                onChange={(e) =>
                                  handleUpdateEssayPart(q.id, part.id, { label: e.target.value })
                                }
                                placeholder="Label aspek (mis. 9a. Hardware)"
                                className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                              />
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={part.maxPoints}
                                onChange={(e) =>
                                  handleUpdateEssayPart(q.id, part.id, {
                                    maxPoints: Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1))),
                                  })
                                }
                                aria-label="Poin maksimal aspek"
                                className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs"
                              />
                              {q.rubricKey !== 'sk1_q9' && (q.essayParts ?? []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveEssayPart(q.id, part.id)}
                                  aria-label={`Hapus sub-soal ${part.label}`}
                                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={part.prompt}
                              onChange={(e) =>
                                handleUpdateEssayPart(q.id, part.id, { prompt: e.target.value })
                              }
                              placeholder="Instruksi / pertanyaan sub-soal"
                              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                            />
                            <input
                              type="text"
                              value={part.placeholder ?? ''}
                              onChange={(e) =>
                                handleUpdateEssayPart(q.id, part.id, { placeholder: e.target.value })
                              }
                              placeholder="Kriteria pemberian skor tertinggi (tampil di kotak jawaban siswa)"
                              className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                            />
                            {q.rubricKey !== 'sk1_q9' && (
                              <div>
                                <input
                                  type="text"
                                  value={(part.rubricKeywords ?? []).join(', ')}
                                  onChange={(e) => {
                                    const keywords = e.target.value
                                      .split(',')
                                      .map((k) => k.trim())
                                      .filter(Boolean);
                                    handleUpdateEssayPart(q.id, part.id, {
                                      rubricKeywords: keywords,
                                    });
                                  }}
                                  placeholder="Kata kunci penilaian otomatis (pisahkan dengan koma, opsional)"
                                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700">
                      Pembahasan / Catatan Penilaian (ditampilkan setelah siswa mengumpulkan)
                    </label>
                    <input
                      type="text"
                      value={q.explanation ?? ''}
                      onChange={(e) =>
                        updateQuestion(q.id, (prev) => ({ ...prev, explanation: e.target.value }))
                      }
                      placeholder="Tuliskan pembahasan singkat..."
                      className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
