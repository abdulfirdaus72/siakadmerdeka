import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Lock,
  PauseCircle,
  PlayCircle,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { LmsQuiz } from '../types/academic';
import {
  getEssayAnswerKey,
  getSk1KktpStatus,
  resolveQuizKktp,
} from '../data/sk1FormativeQuiz';
import { calculateAttendanceStats } from '../utils/academicLogic';
import {
  buildUploadedSubmissionText,
  clampFileNameForStorage,
} from '../utils/scanUpload';
import { isSafeHttpsUrl } from '../utils/workspaceExport';
import {
  AssignmentScanUploader,
  type UploadedDriveAsset,
} from './AssignmentScanUploader';
import { InteractiveLabRunner } from './InteractiveLabRunner';
import { ReportCardPrintView } from './ReportCardPrintView';
import {
  getStudentSingleTpSummary,
  isSafeInteractiveUrl,
  parseLabSummaryFromText,
} from '../utils/interactiveLab';

interface SiswaViewsProps {
  activeTab: string;
  onNavigateTab: (tab: string) => void;
}

export const SiswaViews: React.FC<SiswaViewsProps> = ({ activeTab, onNavigateTab }) => {
  const {
    activeUser,
    isCloudAdmin,
    hasRegisteredUserForActiveRole,
    users,
    classes,
    subjects,
    tps,
    materials,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    attendances,
    submitAssignment,
    submitQuizAttempt,
    supabaseQuizNotice,
    supabaseAssignmentNotice,
  } = useAcademic();

  const studentClass = classes.find((c) => c.id === activeUser.classId);
  const mySubjects = subjects.filter((s) => !studentClass || s.classIds.includes(studentClass.id));
  const myMaterials = materials.filter((m) => m.classId === activeUser.classId);
  const myAssignments = assignments.filter((a) => a.classId === activeUser.classId);
  const myQuizzes = quizzes.filter((q) => q.classId === activeUser.classId && q.isPublished);
  const myAttendances = attendances.filter((a) => a.studentId === activeUser.id);
  const attStats = calculateAttendanceStats(myAttendances);

  const [lmsSection, setLmsSection] = useState<'materi' | 'tugas' | 'kuis'>('tugas');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('semua');

  // Assignment submission state
  const [openSubmitId, setOpenSubmitId] = useState<string | null>(null);
  const [activeLabAssignmentId, setActiveLabAssignmentId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [uploadedAssets, setUploadedAssets] = useState<UploadedDriveAsset[]>([]);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active Interactive Quiz state
  const [activeQuiz, setActiveQuiz] = useState<LmsQuiz | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [essayAnswers, setEssayAnswers] = useState<Record<string, string>>({});
  const [expandedQuizResultId, setExpandedQuizResultId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [violationCount, setViolationCount] = useState(0);
  const [violationLog, setViolationLog] = useState<string[]>([]);
  const [violationAlert, setViolationAlert] = useState<string | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizSubmitError, setQuizSubmitError] = useState<string | null>(null);
  const lastViolationAtRef = useRef(0);
  const autoSubmittedRef = useRef(false);
  const quizAnswersRef = useRef<Record<string, number>>({});
  const essayAnswersRef = useRef<Record<string, string>>({});
  const violationCountRef = useRef(0);
  const violationLogRef = useRef<string[]>([]);

  useEffect(() => {
    quizAnswersRef.current = quizAnswers;
  }, [quizAnswers]);

  useEffect(() => {
    essayAnswersRef.current = essayAnswers;
  }, [essayAnswers]);

  useEffect(() => {
    violationCountRef.current = violationCount;
    violationLogRef.current = violationLog;
  }, [violationCount, violationLog]);

  // Live reference to active quiz so teacher Pause freezes student session in real time
  const liveActiveQuiz = activeQuiz
    ? quizzes.find((q) => q.id === activeQuiz.id) ?? activeQuiz
    : null;
  const isActiveQuizPaused = Boolean(liveActiveQuiz && !liveActiveQuiz.isOpen);

  // Automatically hide review/explanation drawer when the teacher pauses a quiz
  useEffect(() => {
    if (!expandedQuizResultId) return;
    const expandedAttempt = quizAttempts.find((qa) => qa.id === expandedQuizResultId);
    if (!expandedAttempt) return;
    const parentQuiz = quizzes.find((q) => q.id === expandedAttempt.quizId);
    if (!parentQuiz || !parentQuiz.isOpen) {
      setExpandedQuizResultId(null);
    }
  }, [expandedQuizResultId, quizAttempts, quizzes]);

  useEffect(() => {
    if (!activeQuiz || isActiveQuizPaused || submittingQuiz) return;
    if (secondsLeft <= 0) {
      if (autoSubmittedRef.current) return;
      autoSubmittedRef.current = true;
      void (async () => {
        setSubmittingQuiz(true);
        setQuizSubmitError(null);
        try {
          const attempt = await submitQuizAttempt(
            activeQuiz.id,
            activeUser.id,
            quizAnswersRef.current,
            {
              violationCount: violationCountRef.current,
              violationLog: violationLogRef.current,
            },
            essayAnswersRef.current
          );
          setActiveQuiz(null);
          setViolationAlert(null);
          setExpandedQuizResultId(liveActiveQuiz?.isOpen ? attempt.id : null);
          const detailText =
            typeof attempt.essayMaxScore === 'number' && attempt.essayMaxScore > 0
              ? `PG ${attempt.mcqScore ?? 0}/${attempt.mcqMaxScore ?? 80} · Uraian ${attempt.essayScore ?? 0}/${attempt.essayMaxScore}`
              : `${attempt.correctCount}/${attempt.totalQuestions} benar`;
          setToast(
            `Waktu habis! Kuis otomatis dinilai: Skor ${Math.max(0, attempt.score)} (${detailText}${
              (attempt.penaltyPoints ?? 0) > 0
                ? `, dikurangi ${attempt.penaltyPoints} poin karena ${attempt.violationCount} pelanggaran`
                : ''
            }).`
          );
        } catch (err) {
          setQuizSubmitError(
            err instanceof Error ? err.message : 'Gagal menyimpan hasil kuis otomatis.'
          );
        } finally {
          setSubmittingQuiz(false);
        }
      })();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, secondsLeft, isActiveQuizPaused, submittingQuiz]);

  // Anti-cheat focus monitoring (tab switch / minimize / window blur)
  useEffect(() => {
    if (!activeQuiz || isActiveQuizPaused) return;

    const penaltyRate = liveActiveQuiz?.penaltyPerViolation ?? 10;
    const recordViolation = (reason: string) => {
      const now = Date.now();
      if (now - lastViolationAtRef.current < 1500) return;
      lastViolationAtRef.current = now;

      const timeStr = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const entry = `${timeStr} — ${reason}`;
      setViolationCount((prev) => {
        const nextCount = prev + 1;
        violationCountRef.current = nextCount;
        setViolationAlert(
          `Pelanggaran #${nextCount} tercatat (${reason}). Nilai akhir akan dikurangi ${
            penaltyRate > 0 ? `${nextCount * penaltyRate} poin (nilai minimal 0)` : 'sesuai kebijakan guru'
          }.`
        );
        return nextCount;
      });
      setViolationLog((prev) => {
        const nextLog = [...prev, entry].slice(-20);
        violationLogRef.current = nextLog;
        return nextLog;
      });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordViolation('Berpindah tab atau meminimalkan browser');
      }
    };

    const handleWindowBlur = () => {
      recordViolation('Keluar dari jendela kuis');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [activeQuiz, isActiveQuizPaused, liveActiveQuiz?.penaltyPerViolation]);

  const startQuiz = (quiz: LmsQuiz) => {
    const alreadyDone = quizAttempts.some(
      (qa) => qa.quizId === quiz.id && qa.studentId === activeUser.id
    );
    if (alreadyDone) {
      setErrorMsg('Kuis ini hanya dapat dikerjakan 1 kali. Hubungi guru jika perlu reset nilai.');
      return;
    }
    if (!quiz.isOpen) {
      setErrorMsg('Kuis belum dibuka atau sedang dijeda oleh guru.');
      return;
    }
    setErrorMsg(null);
    setQuizAnswers({});
    quizAnswersRef.current = {};
    setEssayAnswers({});
    essayAnswersRef.current = {};
    setViolationCount(0);
    setViolationLog([]);
    violationCountRef.current = 0;
    violationLogRef.current = [];
    setViolationAlert(null);
    setQuizSubmitError(null);
    setSubmittingQuiz(false);
    autoSubmittedRef.current = false;
    lastViolationAtRef.current = Date.now();
    setSecondsLeft(quiz.durationMinutes * 60);
    setActiveQuiz(quiz);
  };

  const finishQuiz = async () => {
    if (!activeQuiz || isActiveQuizPaused || submittingQuiz) return;
    const alreadyDone = quizAttempts.some(
      (qa) => qa.quizId === activeQuiz.id && qa.studentId === activeUser.id
    );
    if (alreadyDone) {
      setActiveQuiz(null);
      return;
    }
    setSubmittingQuiz(true);
    setQuizSubmitError(null);
    try {
      const attempt = await submitQuizAttempt(
        activeQuiz.id,
        activeUser.id,
        quizAnswersRef.current,
        {
          violationCount: violationCountRef.current,
          violationLog: violationLogRef.current,
        },
        essayAnswersRef.current
      );
      setActiveQuiz(null);
      setViolationAlert(null);
      setExpandedQuizResultId(liveActiveQuiz?.isOpen ? attempt.id : null);
      const detailText =
        typeof attempt.essayMaxScore === 'number' && attempt.essayMaxScore > 0
          ? `PG ${attempt.mcqScore ?? 0}/${attempt.mcqMaxScore ?? 80} · Uraian ${attempt.essayScore ?? 0}/${attempt.essayMaxScore}`
          : `${attempt.correctCount}/${attempt.totalQuestions} benar`;
      setToast(
        `Kuis selesai! Skor akhir: ${Math.max(0, attempt.score)} (${detailText}${
          (attempt.penaltyPoints ?? 0) > 0
            ? `, skor awal ${attempt.rawScore} dikurangi ${attempt.penaltyPoints} poin dari ${attempt.violationCount} pelanggaran`
            : ''
        }).`
      );
      setTimeout(() => setToast(null), 6000);
    } catch (err) {
      setQuizSubmitError(
        err instanceof Error ? err.message : 'Gagal menyimpan hasil kuis ke database.'
      );
    } finally {
      setSubmittingQuiz(false);
    }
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
      const answeredCount = activeQuiz.questions.reduce((acc, q) => {
        if (q.type === 'essay') {
          const hasAnyPart = (q.essayParts ?? []).some(
            (p) => (essayAnswers[getEssayAnswerKey(q.id, p.id)] ?? '').trim().length > 0
          );
          return acc + (hasAnyPart ? 1 : 0);
        }
        return acc + (quizAnswers[q.id] !== undefined ? 1 : 0);
      }, 0);
      const penaltyRate = liveActiveQuiz?.penaltyPerViolation ?? 10;
      return (
        <div
          className="space-y-5 select-none"
          onCopy={(e) => {
            e.preventDefault();
            setViolationAlert('Menyalin soal kuis dinonaktifkan. Tetap fokus pada halaman kuis.');
          }}
          onCut={(e) => e.preventDefault()}
        >
          <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-blue-800">
                Mode Fokus Kuis · Penalti -{penaltyRate} poin/pelanggaran
              </p>
              <h1 className="text-lg font-bold text-slate-900">{activeQuiz.title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {violationCount > 0 && (
                <div className="flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 border border-red-200 text-xs font-bold text-red-700">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span>{violationCount} Pelanggaran</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 border border-blue-200">
                <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatTimer(secondsLeft)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Kuis hanya dapat dikerjakan <strong>1 kali</strong>. Jangan berpindah tab, meminimalkan
              browser, atau keluar dari jendela ini—setiap pelanggaran tercatat otomatis dan mengurangi
              nilai akhir sebesar <strong>{penaltyRate} poin</strong> (nilai minimal <strong>0</strong>).
            </span>
          </div>

          {violationAlert && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <span>{violationAlert}</span>
            </div>
          )}

          {isActiveQuizPaused && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-100 px-4 py-3 text-xs font-semibold text-amber-950">
              <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
              <span>
                Kuis sedang dijeda oleh Guru. Waktu berhenti sementara dan jawaban Anda aman—tunggu
                hingga guru menekan tombol <strong>Mulai</strong> untuk melanjutkan.
              </span>
            </div>
          )}

          <div className={`space-y-4 ${isActiveQuizPaused ? 'pointer-events-none opacity-50' : ''}`}>
            {activeQuiz.questions.map((q, qIdx) => {
              if (q.type === 'essay') {
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-blue-200 bg-white p-4 sm:p-5 space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-900">
                          Bagian B · Uraian Singkat (Dinilai Otomatis Sistem)
                        </span>
                        <span className="font-mono text-xs font-bold text-blue-800">
                          Maks. {q.points ?? 20} poin
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 whitespace-pre-line">
                        {qIdx + 1}. {q.question}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {(q.essayParts ?? []).map((part) => {
                        const fieldKey = getEssayAnswerKey(q.id, part.id);
                        return (
                          <div
                            key={part.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor={fieldKey}
                                className="text-xs font-bold text-slate-900"
                              >
                                {part.label}
                              </label>
                              <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-600">
                                Maks. {part.maxPoints}p
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">{part.prompt}</p>
                            <textarea
                              id={fieldKey}
                              rows={3}
                              disabled={isActiveQuizPaused}
                              maxLength={2000}
                              value={essayAnswers[fieldKey] ?? ''}
                              onChange={(e) =>
                                setEssayAnswers((prev) => ({
                                  ...prev,
                                  [fieldKey]: e.target.value,
                                }))
                              }
                              onCopy={(e) => e.stopPropagation()}
                              onCut={(e) => e.stopPropagation()}
                              placeholder={part.placeholder ?? 'Tuliskan jawaban Anda di sini...'}
                              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 select-text focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              return (
                <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 whitespace-pre-line">
                      {qIdx + 1}. {q.question}
                    </p>
                    {typeof q.points === 'number' && q.points > 0 && (
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-500">
                        {q.points}p
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const selected = quizAnswers[q.id] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={isActiveQuizPaused}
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
              );
            })}
          </div>

          {quizSubmitError && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-900 break-words">
              {quizSubmitError}
            </div>
          )}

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
              disabled={isActiveQuizPaused || submittingQuiz}
              onClick={() => void finishQuiz()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{submittingQuiz ? 'Menyimpan...' : 'Kirim & Nilai Otomatis'}</span>
            </button>
          </div>
        </div>
      );
    }

    // If currently running an embedded interactive lab assignment, show the lab runner view
    const activeLabAssignment = activeLabAssignmentId
      ? myAssignments.find((a) => a.id === activeLabAssignmentId && isSafeInteractiveUrl(a.interactiveUrl))
      : null;

    if (activeLabAssignment) {
      const labSubject = subjects.find((s) => s.id === activeLabAssignment.subjectId);
      const labTp = tps.find((t) => t.id === activeLabAssignment.tpId);
      const labExistingSub = submissions.find(
        (s) => s.assignmentId === activeLabAssignment.id && s.studentId === activeUser.id
      );

      return (
        <div className="space-y-4">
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
          <InteractiveLabRunner
            assignment={activeLabAssignment}
            subjectName={labSubject?.name}
            tp={labTp}
            classes={classes}
            users={users}
            activeUser={activeUser}
            allowFullRoster={isCloudAdmin}
            existingSubmission={labExistingSub}
            onSaveResult={async ({ studentId, result, answerText: formatted }) => {
              setErrorMsg(null);
              try {
                await submitAssignment(
                  activeLabAssignment.id,
                  studentId,
                  formatted,
                  undefined,
                  undefined,
                  {
                    autoScore: result.totalSkor,
                    singleAttempt: true,
                  }
                );
                setToast(
                  `Hasil simulasi ${activeLabAssignment.interactiveTitle || activeLabAssignment.title} (${result.nama}) berhasil disimpan (Nilai: ${result.totalSkor}/100) dan otomatis digabung ke Nilai ${labTp?.code ?? 'TP'}.`
                );
              } catch (err) {
                const msg =
                  err instanceof Error
                    ? err.message
                    : 'Gagal menyimpan hasil simulasi ke database.';
                setErrorMsg(msg);
                throw new Error(msg);
              }
            }}
            onClose={() => {
              setErrorMsg(null);
              setActiveLabAssignmentId(null);
            }}
          />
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
            {supabaseAssignmentNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                {supabaseAssignmentNotice}
              </div>
            )}
            {filteredAssignments.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada tugas yang diberikan untuk kelas ini.
              </div>
            ) : (
              filteredAssignments.map((asg) => {
              const subj = subjects.find((s) => s.id === asg.subjectId);
              const asgTp = tps.find((t) => t.id === asg.tpId);
              const mySub = submissions.find(
                (s) => s.assignmentId === asg.id && s.studentId === activeUser.id
              );
              const isInteractive = isSafeInteractiveUrl(asg.interactiveUrl);
              const parsedLab = parseLabSummaryFromText(mySub?.answerText);
              const tpSummary = getStudentSingleTpSummary({
                tp: asgTp,
                assignments: assignments.filter((a) => a.subjectId === asg.subjectId),
                submissions,
                quizzes: quizzes.filter((q) => q.subjectId === asg.subjectId),
                quizAttempts,
                studentId: activeUser.id,
              });
              const statusText = mySub?.status ?? 'Belum Dikumpulkan';
              const isOpen = openSubmitId === asg.id;

              return (
                <div key={asg.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-xs text-slate-500">
                        {subj?.name}
                        {asgTp ? ` · ${asgTp.code}` : ''} · Tenggat{' '}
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
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">{asg.title}</h2>
                        {isInteractive && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                            <PlayCircle className="h-3 w-3" aria-hidden="true" />
                            <span>Simulasi Interaktif · 1x</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {typeof mySub?.score === 'number' && (
                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-xs text-slate-500">Nilai Tugas</span>
                        <p className="font-mono text-xl font-bold tabular-nums text-emerald-700">
                          {mySub.score}
                        </p>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{asg.instructions}</p>

                  {mySub && (
                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 space-y-2">
                      {parsedLab ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-slate-900">
                              Hasil Simulasi Lab (Terkunci 1x Pengerjaan)
                            </p>
                            {parsedLab.statusIktp && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                {parsedLab.statusIktp}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="rounded-lg border border-slate-200 bg-white p-2">
                              <span className="block text-[10px] text-slate-500">T1 Eksplorasi</span>
                              <span className="font-mono text-sm font-bold text-slate-900">
                                {parsedLab.eksplorasi ?? '-'}
                              </span>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white p-2">
                              <span className="block text-[10px] text-slate-500">T2 Klasifikasi</span>
                              <span className="font-mono text-sm font-bold text-slate-900">
                                {parsedLab.skorKlasifikasi ?? '-'}
                              </span>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white p-2">
                              <span className="block text-[10px] text-slate-500">T3 Kasus</span>
                              <span className="font-mono text-sm font-bold text-slate-900">
                                {parsedLab.skorKasus ?? '-'}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            IKTP Tercapai: <strong>{parsedLab.iktpTercapai || '-'}</strong> · Durasi:{' '}
                            <strong>{parsedLab.durasi || '-'}</strong>
                            {typeof parsedLab.hintDipakai === 'number'
                              ? ` · Hint: ${parsedLab.hintDipakai}x`
                              : ''}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-semibold text-slate-900">Kiriman Anda:</p>
                          <p className="whitespace-pre-line break-words">{mySub.answerText}</p>
                        </>
                      )}
                      {(mySub.attachmentName || isSafeHttpsUrl(mySub.attachmentUrl)) && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {mySub.attachmentName && (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700">
                              <FileText className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                              <span>{mySub.attachmentName}</span>
                            </span>
                          )}
                          {isSafeHttpsUrl(mySub.attachmentUrl) && (
                            <a
                              href={mySub.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                            >
                              <span>Buka di Google Drive</span>
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      )}
                      {mySub.feedback && (
                        <p className="pt-1 text-emerald-800">
                          Catatan Guru: {mySub.feedback}
                        </p>
                      )}
                    </div>
                  )}

                  {mySub && tpSummary && (typeof mySub.score === 'number' || tpSummary.quizAvg !== null) && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-xs text-blue-950 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold">Gabungan Nilai {tpSummary.code}:</span>{' '}
                        <span>
                          Tugas <strong>{tpSummary.assignmentAvg ?? '—'}</strong> · Kuis Online{' '}
                          <strong>{tpSummary.quizAvg ?? 'Belum ada'}</strong>
                        </span>
                      </div>
                      <span className="rounded-lg bg-blue-700 px-2.5 py-1 font-mono text-xs font-bold text-white tabular-nums">
                        Nilai TP: {tpSummary.effectiveScore || '—'}
                      </span>
                    </div>
                  )}

                  {!mySub && isInteractive && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setActiveLabAssignmentId(asg.id);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Mulai Simulasi (1x Pengerjaan)</span>
                      </button>
                    </div>
                  )}

                  {mySub && isInteractive && (
                    <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sudah Dikerjakan (Batas 1x)</span>
                    </span>
                  )}

                  {!mySub && !isInteractive && !isOpen && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenSubmitId(asg.id);
                        setAnswerText('');
                        setAttachmentName('');
                        setAttachmentUrl('');
                        setUploadedAssets([]);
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
                        const finalAnswer = buildUploadedSubmissionText({
                          note: answerText,
                          uploadedFiles: uploadedAssets.map((u) => ({
                            name: u.name,
                            url: u.url,
                          })),
                        });
                        if (!finalAnswer.trim()) {
                          setErrorMsg(
                            'Tuliskan jawaban atau unggah foto/scan tugas ke Google Drive sebelum mengirim.'
                          );
                          return;
                        }
                        setSubmittingAssignment(true);
                        setErrorMsg(null);
                        void (async () => {
                          try {
                            await submitAssignment(
                              asg.id,
                              activeUser.id,
                              finalAnswer,
                              attachmentName.trim()
                                ? clampFileNameForStorage(attachmentName.trim())
                                : undefined,
                              attachmentUrl.trim() || undefined
                            );
                            setOpenSubmitId(null);
                            setUploadedAssets([]);
                            setAttachmentUrl('');
                            setAttachmentName('');
                            setToast('Tugas berhasil dikumpulkan!');
                            setTimeout(() => setToast(null), 3500);
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error
                                ? err.message
                                : 'Gagal mengirim tugas ke server.'
                            );
                          } finally {
                            setSubmittingAssignment(false);
                          }
                        })();
                      }}
                      className="space-y-3 border-t border-slate-100 pt-3"
                    >
                      <AssignmentScanUploader
                        assignmentTitle={asg.title}
                        subjectName={subj?.name}
                        studentName={activeUser.name}
                        studentIdentifier={activeUser.identifier}
                        uploadedFiles={uploadedAssets}
                        onUploaded={({ files, primaryName, primaryUrl }) => {
                          setUploadedAssets(files);
                          setAttachmentName(primaryName);
                          setAttachmentUrl(primaryUrl);
                          setErrorMsg(null);
                        }}
                        onClearUploaded={() => {
                          setUploadedAssets([]);
                          setAttachmentName('');
                          setAttachmentUrl('');
                        }}
                      />
                      <textarea
                        rows={3}
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        placeholder="Tuliskan ringkasan jawaban atau catatan tambahan untuk guru (opsional jika sudah upload foto/scan)..."
                        className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                      />
                      <input
                        type="text"
                        value={attachmentName}
                        onChange={(e) => setAttachmentName(e.target.value)}
                        placeholder="Nama berkas lampiran (otomatis terisi setelah upload foto/scan)"
                        className="h-11 w-full rounded-xl border border-slate-200 px-3 text-xs"
                      />
                      {errorMsg && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                          {errorMsg}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={submittingAssignment}
                          className="min-h-[44px] rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                          {submittingAssignment ? 'Mengirim...' : 'Kirim Jawaban'}
                        </button>
                        <button
                          type="button"
                          disabled={submittingAssignment}
                          onClick={() => {
                            setOpenSubmitId(null);
                            setUploadedAssets([]);
                            setAttachmentUrl('');
                            setAttachmentName('');
                          }}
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
            {supabaseQuizNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                {supabaseQuizNotice}
              </div>
            )}
            {filteredQuizzes.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada kuis online tersedia untuk kelas ini.
              </div>
            ) : (
              filteredQuizzes.map((qz) => {
              const subj = subjects.find((s) => s.id === qz.subjectId);
              const qzTp = tps.find((t) => t.id === qz.tpId);
              const attempt = quizAttempts.find(
                (qa) => qa.quizId === qz.id && qa.studentId === activeUser.id
              );
              const qzTpSummary = attempt
                ? getStudentSingleTpSummary({
                    tp: qzTp,
                    assignments: assignments.filter((a) => a.subjectId === qz.subjectId),
                    submissions,
                    quizzes: quizzes.filter((q) => q.subjectId === qz.subjectId),
                    quizAttempts,
                    studentId: activeUser.id,
                  })
                : null;
              const isQuizOpen = Boolean(qz.isOpen);
              const penaltyRate = qz.penaltyPerViolation ?? 10;

              const hasEssayQuiz = qz.questions.some((q) => q.type === 'essay');
              const quizKktp = resolveQuizKktp(studentClass?.gradeLevel, subj?.kktp);
              const kktpInfo = attempt ? getSk1KktpStatus(Math.max(0, attempt.score), quizKktp) : null;
              const isResultExpanded = Boolean(attempt && isQuizOpen && expandedQuizResultId === attempt.id);

              return (
                <div
                  key={qz.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        {subj?.name}
                        {qzTp ? ` · ${qzTp.code}` : ''} ·{' '}
                        {hasEssayQuiz
                          ? `${qz.questions.filter((q) => q.type !== 'essay').length} PG + ${qz.questions.filter((q) => q.type === 'essay').length} Uraian`
                          : `${qz.questions.length} soal`}{' '}
                        · Durasi {qz.durationMinutes} menit
                        {penaltyRate > 0 ? ` · Penalti -${penaltyRate} poin/pelanggaran` : ''}
                      </p>
                      <h2 className="mt-1 text-base font-semibold text-slate-900">{qz.title}</h2>
                      {attempt ? (
                        <div className="mt-1.5 space-y-1.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-emerald-700">
                              Selesai · Skor Akhir:{' '}
                              <span className="font-mono font-bold text-slate-900">
                                {Math.max(0, attempt.score)}
                              </span>{' '}
                              {typeof attempt.essayMaxScore === 'number' && attempt.essayMaxScore > 0
                                ? `(PG ${attempt.mcqScore ?? 0}/${attempt.mcqMaxScore ?? 80} · Uraian ${attempt.essayScore ?? 0}/${attempt.essayMaxScore})`
                                : `(${attempt.correctCount}/${attempt.totalQuestions} benar)`}
                            </p>
                            {kktpInfo && (
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${kktpInfo.badgeClass}`}
                              >
                                {kktpInfo.category} · {kktpInfo.status}
                              </span>
                            )}
                          </div>
                          {qzTpSummary && qzTpSummary.assignmentAvg !== null && (
                            <p className="inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-900 border border-blue-200">
                              <span>Gabungan {qzTpSummary.code}:</span>
                              <span>Tugas {qzTpSummary.assignmentAvg}</span>
                              <span>+ Kuis {qzTpSummary.quizAvg}</span>
                              <span>&rarr; Nilai TP:</span>
                              <span className="font-mono font-bold">{qzTpSummary.effectiveScore}</span>
                            </p>
                          )}
                          {(attempt.violationCount ?? 0) > 0 && (
                            <p className="font-medium text-red-700">
                              {attempt.violationCount} pelanggaran tercatat
                              {(attempt.penaltyPoints ?? 0) > 0
                                ? ` (Skor awal ${attempt.rawScore ?? attempt.score + (attempt.penaltyPoints ?? 0)} dikurangi ${attempt.penaltyPoints} poin)`
                                : ''}
                            </p>
                          )}
                        </div>
                      ) : !isQuizOpen ? (
                        <p className="mt-1 text-xs font-medium text-amber-700">
                          Sedang dijeda / belum dibuka oleh Guru.
                        </p>
                      ) : (
                        <p className="mt-1 text-xs font-medium text-blue-700">
                          Hanya 1x pengerjaan · Jangan berpindah tab saat mengerjakan.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {attempt && isQuizOpen && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedQuizResultId((prev) =>
                              prev === attempt.id ? null : attempt.id
                            )
                          }
                          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                        >
                          {isResultExpanded ? 'Tutup Pembahasan' : 'Pembahasan & Rincian'}
                        </button>
                      )}
                      {attempt && !isQuizOpen && (
                        <span className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] font-medium text-amber-800 whitespace-nowrap">
                          <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Pembahasan disembunyikan</span>
                        </span>
                      )}
                      {attempt ? (
                        <span className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 whitespace-nowrap">
                          <Lock className="h-4 w-4" aria-hidden="true" />
                          <span>Sudah Dikerjakan</span>
                        </span>
                      ) : !isQuizOpen ? (
                        <button
                          type="button"
                          disabled
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 whitespace-nowrap cursor-not-allowed opacity-90"
                        >
                          <PauseCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Menunggu Guru</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startQuiz(qz)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Mulai Kuis</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {attempt && isResultExpanded && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 text-xs">
                      {kktpInfo && (
                        <p className="text-slate-700">
                          <strong>Rekomendasi Tindak Lanjut:</strong> {kktpInfo.recommendation}
                        </p>
                      )}

                      <div className="space-y-2">
                        {qz.questions.map((q, idx) => {
                          if (q.type === 'essay') {
                            const essayRes = attempt.essayGrading?.[q.id];
                            return (
                              <div
                                key={q.id}
                                className="rounded-lg border border-blue-200 bg-white p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-semibold text-slate-900">
                                    {idx + 1}. Uraian Singkat {q.iktp ? `(${q.iktp})` : ''}
                                  </p>
                                  <span className="font-mono font-bold text-blue-800 shrink-0">
                                    {essayRes ? `${essayRes.totalScore}/${essayRes.maxScore}p` : `—/${q.points ?? 20}p`}
                                  </span>
                                </div>
                                {essayRes ? (
                                  <div className="space-y-1.5">
                                    {essayRes.parts.map((part) => (
                                      <div
                                        key={part.partId}
                                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 space-y-0.5"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-semibold text-slate-800">
                                            {part.label}
                                          </span>
                                          <span className="font-mono font-bold text-blue-800 shrink-0">
                                            {part.score}/{part.maxPoints}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-slate-600">{part.feedback}</p>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-slate-500">Belum ada rincian penilaian uraian.</p>
                                )}
                              </div>
                            );
                          }

                          const picked = attempt.answers[q.id];
                          const isCorrect = picked === q.correctIndex;
                          const correctLetter = String.fromCharCode(65 + q.correctIndex);
                          const pickedLetter =
                            picked !== undefined ? String.fromCharCode(65 + picked) : '—';
                          return (
                            <div
                              key={q.id}
                              className={`rounded-lg border p-2.5 space-y-1 ${
                                isCorrect
                                  ? 'border-emerald-200 bg-emerald-50/50'
                                  : 'border-red-200 bg-red-50/50'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-medium text-slate-900">
                                  {idx + 1}. {q.question.split('\n')[0]}
                                </p>
                                <span
                                  className={`shrink-0 font-mono text-[11px] font-bold ${
                                    isCorrect ? 'text-emerald-800' : 'text-red-800'
                                  }`}
                                >
                                  {isCorrect ? `Benar (+${q.points ?? 10}p)` : 'Salah (0p)'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700">
                                Jawaban Anda: <strong>{pickedLetter}</strong> · Kunci:{' '}
                                <strong>{correctLetter}</strong>
                              </p>
                              {q.explanation && (
                                <p className="text-[11px] text-slate-600">{q.explanation}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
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
