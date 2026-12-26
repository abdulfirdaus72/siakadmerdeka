import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, FileText, PlayCircle, Send } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { LmsQuiz } from '../types/academic';
import { calculateAttendanceStats } from '../utils/academicLogic';
import { ReportCardPrintView } from './ReportCardPrintView';

interface SiswaViewsProps {
  activeTab: string;
  onNavigateTab: (tab: string) => void;
}

export const SiswaViews: React.FC<SiswaViewsProps> = ({ activeTab, onNavigateTab }) => {
  const {
    activeUser,
    hasRegisteredUserForActiveRole,
    classes,
    subjects,
    materials,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    attendances,
    submitAssignment,
    submitQuizAttempt,
  } = useAcademic();

  const studentClass = classes.find((c) => c.id === activeUser.classId);
  const mySubjects = subjects.filter((s) => !studentClass || s.classIds.includes(studentClass.id));
  const myMaterials = materials.filter((m) => m.classId === activeUser.classId);
  const myAssignments = assignments.filter((a) => a.classId === activeUser.classId);
  const myQuizzes = quizzes.filter((q) => q.classId === activeUser.classId);
  const myAttendances = attendances.filter((a) => a.studentId === activeUser.id);
  const attStats = calculateAttendanceStats(myAttendances);

  const [lmsSection, setLmsSection] = useState<'materi' | 'tugas' | 'kuis'>('tugas');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('semua');

  // Assignment submission state
  const [openSubmitId, setOpenSubmitId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active Interactive Quiz state
  const [activeQuiz, setActiveQuiz] = useState<LmsQuiz | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!activeQuiz) return;
    if (secondsLeft <= 0) {
      const attempt = submitQuizAttempt(activeQuiz.id, activeUser.id, quizAnswers);
      setActiveQuiz(null);
      setToast(
        `Waktu habis! Kuis otomatis dinilai: Skor ${attempt.score} (${attempt.correctCount}/${attempt.totalQuestions} benar).`
      );
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, secondsLeft]);

  const startQuiz = (quiz: LmsQuiz) => {
    setQuizAnswers({});
    setSecondsLeft(quiz.durationMinutes * 60);
    setActiveQuiz(quiz);
  };

  const finishQuiz = () => {
    if (!activeQuiz) return;
    const attempt = submitQuizAttempt(activeQuiz.id, activeUser.id, quizAnswers);
    setActiveQuiz(null);
    setToast(
      `Kuis selesai & tersinkron ke e-Rapor! Skor Anda: ${attempt.score} (${attempt.correctCount}/${attempt.totalQuestions} benar).`
    );
    setTimeout(() => setToast(null), 5000);
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (!hasRegisteredUserForActiveRole || !activeUser.id) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
        <p className="text-base font-semibold text-slate-900">Belum Ada Akun Siswa Terdaftar</p>
        <p className="text-sm text-slate-600">
          Silakan tambahkan data Siswa melalui peran Admin / Operator Sekolah terlebih dahulu untuk mengakses LMS, presensi, dan e-Rapor.
        </p>
      </div>
    );
  }

  if (activeTab === 'beranda') {
    const pendingAssignments = myAssignments.filter(
      (a) => !submissions.some((s) => s.assignmentId === a.id && s.studentId === activeUser.id)
    );
    const pendingQuizzes = myQuizzes.filter(
      (q) => !quizAttempts.some((qa) => qa.quizId === q.id && qa.studentId === activeUser.id)
    );

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Halo, {activeUser.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelas {studentClass?.name ?? '-'} · NISN{' '}
            <span className="font-mono tabular-nums">{activeUser.identifier}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Kehadiran Saya</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {attStats.total > 0 ? `${attStats.presentRate}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              S:{attStats.S} · I:{attStats.I} · A:{attStats.A}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Tugas Belum Selesai</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700">
              {pendingAssignments.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Dari {myAssignments.length} total tugas</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Kuis Tersedia</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-700">
              {pendingQuizzes.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Siap dikerjakan online</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Materi Baru</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {myMaterials.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">{mySubjects.length} mata pelajaran</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Agenda Belajar Prioritas</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('lms')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Buka Kelas LMS &rarr;
            </button>
          </div>

          {pendingAssignments.length === 0 && pendingQuizzes.length === 0 ? (
            <p className="text-sm text-emerald-700">
              Semua tugas dan kuis aktif sudah selesai dikerjakan!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingAssignments.map((asg) => {
                const sub = subjects.find((s) => s.id === asg.subjectId);
                return (
                  <div key={asg.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        Tugas · {sub?.name} · Tenggat{' '}
                        {new Date(asg.deadline).toLocaleDateString('id-ID')}
                      </p>
                      <p className="text-sm font-semibold text-slate-900">{asg.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLmsSection('tugas');
                        onNavigateTab('lms');
                      }}
                      className="min-h-[40px] rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      Kerjakan
                    </button>
                  </div>
                );
              })}
              {pendingQuizzes.map((qz) => {
                const sub = subjects.find((s) => s.id === qz.subjectId);
                return (
                  <div key={qz.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        Kuis Online · {sub?.name} · {qz.durationMinutes} menit
                      </p>
                      <p className="text-sm font-semibold text-slate-900">{qz.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLmsSection('kuis');
                        onNavigateTab('lms');
                      }}
                      className="min-h-[40px] rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                    >
                      Mulai Kuis
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'lms') {
    // If currently taking an interactive quiz, show the quiz runner view
    if (activeQuiz) {
      const answeredCount = Object.keys(quizAnswers).length;
      return (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-blue-800">Ujian / Kuis Online Berlangsung</p>
              <h1 className="text-lg font-bold text-slate-900">{activeQuiz.title}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 border border-blue-200">
                <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatTimer(secondsLeft)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveQuiz(null)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {activeQuiz.questions.map((q, qIdx) => (
              <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                <p className="text-sm font-semibold text-slate-900">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = quizAnswers[q.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                          selected
                            ? 'border-blue-700 bg-blue-50 font-semibold text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-mono ${
                            selected
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 text-slate-600'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
            <span className="text-xs text-slate-600">
              Terjawab:{' '}
              <span className="font-mono font-bold text-slate-900">
                {answeredCount}/{activeQuiz.questions.length}
              </span>{' '}
              soal
            </span>
            <button
              type="button"
              onClick={finishQuiz}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Kirim & Nilai Otomatis</span>
            </button>
          </div>
        </div>
      );
    }

    const filteredMaterials =
      selectedSubjectFilter === 'semua'
        ? myMaterials
        : myMaterials.filter((m) => m.subjectId === selectedSubjectFilter);
    const filteredAssignments =
      selectedSubjectFilter === 'semua'
        ? myAssignments
        : myAssignments.filter((a) => a.subjectId === selectedSubjectFilter);
    const filteredQuizzes =
      selectedSubjectFilter === 'semua'
        ? myQuizzes
        : myQuizzes.filter((q) => q.subjectId === selectedSubjectFilter);

    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Kelas LMS — {studentClass?.name ?? 'Belum Ada Kelas'}
            </h1>
            <p className="text-xs text-slate-600">
              Akses materi pelajaran, kumpulkan tugas, dan ikuti kuis penilaian otomatis.
            </p>
          </div>
          <select
            aria-label="Filter mata pelajaran"
            value={selectedSubjectFilter}
            onChange={(e) => setSelectedSubjectFilter(e.target.value)}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
          >
            <option value="semua">Semua Mata Pelajaran</option>
            {mySubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-full sm:w-fit">
          {([
            { id: 'materi', label: `Materi (${filteredMaterials.length})` },
            { id: 'tugas', label: `Tugas (${filteredAssignments.length})` },
            { id: 'kuis', label: `Kuis (${filteredQuizzes.length})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setLmsSection(t.id)}
              className={`min-h-[40px] flex-1 sm:flex-initial rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                lmsSection === t.id
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {lmsSection === 'materi' && (
          <div className="space-y-3">
            {filteredMaterials.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada materi yang dibagikan untuk kelas ini.
              </div>
            ) : (
              filteredMaterials.map((mat) => {
                const subj = subjects.find((s) => s.id === mat.subjectId);
                return (
                  <div key={mat.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <p className="text-xs font-medium text-slate-500">
                      {subj?.name} · {mat.resourceType} ·{' '}
                      {new Date(mat.publishedAt).toLocaleDateString('id-ID')}
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-slate-900">{mat.title}</h2>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{mat.summary}</p>
                    {mat.attachmentName && (
                      <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                        <span className="font-mono">{mat.attachmentName}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {lmsSection === 'tugas' && (
          <div className="space-y-3">
            {filteredAssignments.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada tugas yang diberikan untuk kelas ini.
              </div>
            ) : (
              filteredAssignments.map((asg) => {
              const subj = subjects.find((s) => s.id === asg.subjectId);
              const mySub = submissions.find(
                (s) => s.assignmentId === asg.id && s.studentId === activeUser.id
              );
              const statusText = mySub?.status ?? 'Belum Dikumpulkan';
              const isOpen = openSubmitId === asg.id;

              return (
                <div key={asg.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-xs text-slate-500">
                        {subj?.name} · Tenggat{' '}
                        {new Date(asg.deadline).toLocaleDateString('id-ID')} ·{' '}
                        <span
                          className={`font-semibold ${
                            statusText === 'Dinilai'
                              ? 'text-emerald-700'
                              : statusText === 'Terkumpul'
                              ? 'text-blue-700'
                              : statusText === 'Terlambat'
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }`}
                        >
                          {statusText}
                        </span>
                      </p>
                      <h2 className="mt-1 text-base font-semibold text-slate-900">{asg.title}</h2>
                    </div>

                    {typeof mySub?.score === 'number' && (
                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-xs text-slate-500">Nilai</span>
                        <p className="font-mono text-xl font-bold tabular-nums text-emerald-700">
                          {mySub.score}
                        </p>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{asg.instructions}</p>

                  {mySub && (
                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      <p className="font-semibold text-slate-900">Kiriman Anda:</p>
                      <p className="mt-0.5">{mySub.answerText}</p>
                      {mySub.feedback && (
                        <p className="mt-1.5 text-emerald-800">
                          Catatan Guru: {mySub.feedback}
                        </p>
                      )}
                    </div>
                  )}

                  {!mySub && !isOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenSubmitId(asg.id);
                        setAnswerText('');
                        setAttachmentName('');
                        setErrorMsg(null);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Kumpulkan Tugas</span>
                    </button>
                  )}

                  {isOpen && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!answerText.trim()) {
                          setErrorMsg('Isian jawaban tugas wajib diisi sebelum mengirim.');
                          return;
                        }
                        submitAssignment(
                          asg.id,
                          activeUser.id,
                          answerText.trim(),
                          attachmentName.trim() || undefined
                        );
                        setOpenSubmitId(null);
                        setToast('Tugas berhasil dikumpulkan!');
                        setTimeout(() => setToast(null), 3000);
                      }}
                      className="space-y-3 border-t border-slate-100 pt-3"
                    >
                      <textarea
                        rows={3}
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        placeholder="Tuliskan ringkasan jawaban atau tautan dokumen tugas Anda..."
                        className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                      />
                      <input
                        type="text"
                        value={attachmentName}
                        onChange={(e) => setAttachmentName(e.target.value)}
                        placeholder="Nama berkas lampiran (opsional, misal: Tugas_Ananda.pdf)"
                        className="h-11 w-full rounded-xl border border-slate-200 px-3 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="min-h-[44px] rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          Kirim Jawaban
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenSubmitId(null)}
                          className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })
            )}
          </div>
        )}

        {lmsSection === 'kuis' && (
          <div className="space-y-3">
            {filteredQuizzes.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada kuis online tersedia untuk kelas ini.
              </div>
            ) : (
              filteredQuizzes.map((qz) => {
              const subj = subjects.find((s) => s.id === qz.subjectId);
              const attempt = quizAttempts.find(
                (qa) => qa.quizId === qz.id && qa.studentId === activeUser.id
              );

              return (
                <div
                  key={qz.id}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div>
                    <p className="text-xs text-slate-500">
                      {subj?.name} · {qz.questions.length} soal · Durasi {qz.durationMinutes} menit
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-slate-900">{qz.title}</h2>
                    {attempt && (
                      <p className="mt-1 text-xs font-medium text-emerald-700">
                        Selesai dikerjakan · Skor:{' '}
                        <span className="font-mono font-bold">{attempt.score}</span> (
                        {attempt.correctCount}/{attempt.totalQuestions} benar)
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => startQuiz(qz)}
                    className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      attempt
                        ? 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    <PlayCircle className="h-4 w-4" aria-hidden="true" />
                    <span>{attempt ? 'Kerjakan Ulang' : 'Mulai Kuis'}</span>
                  </button>
                </div>
              );
            })
            )}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'presensi') {
    const statusText: Record<string, { label: string; color: string }> = {
      H: { label: 'Hadir', color: 'text-emerald-700' },
      S: { label: 'Sakit', color: 'text-amber-700' },
      I: { label: 'Izin', color: 'text-blue-700' },
      A: { label: 'Alpa', color: 'text-red-700' },
    };

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Riwayat Presensi Saya</h1>
          <p className="text-xs text-slate-600">
            Persentase kehadiran semester ini:{' '}
            <span className="font-mono font-bold text-emerald-700">
              {attStats.total > 0 ? `${attStats.presentRate}%` : '—'}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="font-mono text-xl font-bold tabular-nums text-emerald-700">{attStats.H}</p>
            <p className="text-xs text-slate-500">Hadir</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="font-mono text-xl font-bold tabular-nums text-amber-700">{attStats.S}</p>
            <p className="text-xs text-slate-500">Sakit</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="font-mono text-xl font-bold tabular-nums text-blue-700">{attStats.I}</p>
            <p className="text-xs text-slate-500">Izin</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="font-mono text-xl font-bold tabular-nums text-red-700">{attStats.A}</p>
            <p className="text-xs text-slate-500">Alpa</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
          {myAttendances.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada riwayat presensi yang tercatat.
            </div>
          ) : (
            myAttendances
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((att) => {
                const subj = subjects.find((s) => s.id === att.subjectId);
                const meta = statusText[att.status];
                return (
                  <div key={att.id} className="flex items-center justify-between gap-3 p-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {subj?.name ?? 'Pertemuan Harian'}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {att.date}
                        {att.note ? ` · ${att.note}` : ''}
                      </p>
                    </div>
                    <span className={`text-xs font-bold ${meta.color}`}>{meta.label}</span>
                  </div>
                );
              })
          )}
        </div>
      </div>
    );
  }

  // e-Rapor Siswa
  return (
    <div className="space-y-5">
      <div className="no-print">
        <h1 className="text-xl font-bold text-slate-900">e-Rapor Hasil Belajar Saya</h1>
        <p className="text-xs text-slate-600">
          Nilai akhir dan deskripsi capaian Kurikulum Merdeka Anda secara real-time.
        </p>
      </div>
      <ReportCardPrintView studentId={activeUser.id} />
    </div>
  );
};
