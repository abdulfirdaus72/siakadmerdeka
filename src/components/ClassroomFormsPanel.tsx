import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  GraduationCap,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { connectGoogleWorkspace, getWorkspaceAccessToken } from '../lib/firebase';
import {
  DriveFileItem,
  getGoogleForm,
  getGoogleFormResponses,
  listClassroomCourses,
  listClassroomCourseWork,
  listClassroomSubmissions,
  listDriveForms,
  WorkspaceAuthError,
} from '../lib/googleWorkspace';
import { LmsAssignment, QuizQuestion } from '../types/academic';
import {
  ClassroomCourse,
  ClassroomCourseWork,
  ClassroomSubmission,
  extractGoogleFormId,
  getSafeClassroomLink,
  GoogleFormBody,
  GoogleFormResponseItem,
  mapClassroomCourseWorkToAssignment,
  parseGoogleFormToQuizQuestions,
  summarizeClassroomSubmissions,
  summarizeGoogleFormResponses,
} from '../utils/workspaceLms';

interface ClassroomFormsPanelProps {
  mode: 'lms' | 'overview';
  subjectId?: string;
  classId?: string;
  teacherId?: string;
  tpId?: string;
  subjectName?: string;
  className?: string;
  onImportAssignment?: (assignment: Omit<LmsAssignment, 'id' | 'createdAt'>) => void;
  onImportQuiz?: (quiz: {
    title: string;
    durationMinutes: number;
    questions: QuizQuestion[];
  }) => void;
}

export const ClassroomFormsPanel: React.FC<ClassroomFormsPanelProps> = ({
  mode,
  subjectId = '',
  classId = '',
  teacherId = '',
  tpId = '',
  subjectName = '',
  className = '',
  onImportAssignment,
  onImportQuiz,
}) => {
  const [tab, setTab] = useState<'classroom' | 'forms'>('classroom');
  const [hasToken, setHasToken] = useState(Boolean(getWorkspaceAccessToken()));
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Classroom state
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [loadingWork, setLoadingWork] = useState(false);
  const [courseWork, setCourseWork] = useState<ClassroomCourseWork[]>([]);
  const [submissionStats, setSubmissionStats] = useState<
    Record<string, ReturnType<typeof summarizeClassroomSubmissions>>
  >({});
  const [confirmCw, setConfirmCw] = useState<ClassroomCourseWork | null>(null);

  // Forms state
  const [loadingFormsList, setLoadingFormsList] = useState(false);
  const [driveForms, setDriveForms] = useState<DriveFileItem[]>([]);
  const [formUrlInput, setFormUrlInput] = useState('');
  const [loadingForm, setLoadingForm] = useState(false);
  const [loadedForm, setLoadedForm] = useState<GoogleFormBody | null>(null);
  const [loadedResponses, setLoadedResponses] = useState<GoogleFormResponseItem[]>([]);
  const [showResponses, setShowResponses] = useState(false);
  const [confirmImportForm, setConfirmImportForm] = useState(false);
  const [quizDurationInput, setQuizDurationInput] = useState(20);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      await connectGoogleWorkspace();
      setHasToken(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungkan akun Google.');
    } finally {
      setConnecting(false);
    }
  };

  const handleLoadCourses = async () => {
    setLoadingCourses(true);
    setErrorMsg(null);
    try {
      const list = await listClassroomCourses();
      setCourses(list);
      if (list.length > 0 && !selectedCourseId) {
        setSelectedCourseId(list[0].id);
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat daftar kelas Google Classroom.'
      );
    } finally {
      setLoadingCourses(false);
    }
  };

  const handleLoadCourseWork = async (courseId: string) => {
    if (!courseId) return;
    setSelectedCourseId(courseId);
    setLoadingWork(true);
    setErrorMsg(null);
    setCourseWork([]);
    setConfirmCw(null);
    try {
      const items = await listClassroomCourseWork(courseId);
      setCourseWork(items);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat daftar tugas Classroom.'
      );
    } finally {
      setLoadingWork(false);
    }
  };

  const handleCheckSubmissions = async (cw: ClassroomCourseWork) => {
    setErrorMsg(null);
    try {
      const subs: ClassroomSubmission[] = await listClassroomSubmissions(cw.courseId, cw.id);
      setSubmissionStats((prev) => ({
        ...prev,
        [cw.id]: summarizeClassroomSubmissions(subs),
      }));
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membaca rekap pengumpulan Classroom.'
      );
    }
  };

  const handleConfirmImportCw = () => {
    if (!confirmCw || !onImportAssignment) return;
    if (!subjectId || !classId || !tpId) {
      setErrorMsg('Pastikan Kelas, Mata Pelajaran, dan Tujuan Pembelajaran (TP) sudah dipilih.');
      return;
    }
    const mapped = mapClassroomCourseWorkToAssignment(confirmCw, {
      subjectId,
      classId,
      teacherId,
      tpId,
    });
    onImportAssignment(mapped);
    setSuccessMsg(`Tugas "${mapped.title}" berhasil diimpor dari Google Classroom.`);
    setConfirmCw(null);
  };

  const handleLoadDriveForms = async () => {
    setLoadingFormsList(true);
    setErrorMsg(null);
    try {
      const list = await listDriveForms();
      setDriveForms(list);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar Google Forms.');
    } finally {
      setLoadingFormsList(false);
    }
  };

  const handleInspectForm = async (rawIdOrUrl: string) => {
    const formId = extractGoogleFormId(rawIdOrUrl);
    if (!formId) {
      setErrorMsg('Tautan atau ID Google Forms tidak valid.');
      return;
    }
    setLoadingForm(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoadedForm(null);
    setLoadedResponses([]);
    setConfirmImportForm(false);
    setShowResponses(false);
    try {
      const [formBody, responses] = await Promise.all([
        getGoogleForm(formId),
        getGoogleFormResponses(formId).catch(() => []),
      ]);
      setLoadedForm(formBody);
      setLoadedResponses(responses);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membaca isi atau jawaban Google Form.'
      );
    } finally {
      setLoadingForm(false);
    }
  };

  const parsedForm = loadedForm ? parseGoogleFormToQuizQuestions(loadedForm) : null;
  const responseSummary = summarizeGoogleFormResponses(loadedResponses);

  const handleConfirmImportForm = () => {
    if (!parsedForm || !onImportQuiz) return;
    if (parsedForm.questions.length === 0) {
      setErrorMsg('Tidak ada pertanyaan pilihan ganda yang dapat diimpor dari Form ini.');
      return;
    }
    onImportQuiz({
      title: parsedForm.title,
      durationMinutes: Math.min(Math.max(quizDurationInput, 5), 180),
      questions: parsedForm.questions,
    });
    setSuccessMsg(
      `Kuis "${parsedForm.title}" (${parsedForm.questions.length} soal) berhasil diimpor dari Google Forms.`
    );
    setConfirmImportForm(false);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <GraduationCap className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span>Sinkronisasi Google Classroom & Google Forms</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {mode === 'lms'
              ? `Tarik tugas dari Classroom atau impor soal pilihan ganda dari Google Forms ke ${subjectName || 'mapel'} · ${className || 'kelas'} aktif (hanya baca).`
              : 'Pantau kelas aktif di Google Classroom serta ringkasan jawaban/nilai dari Google Forms sekolah (hanya baca).'}
          </p>
        </div>

        <button
          type="button"
          disabled={connecting}
          onClick={() => void handleConnect()}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
            hasToken
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'bg-blue-700 text-white hover:bg-blue-800'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {connecting
              ? 'Menghubungkan...'
              : hasToken
                ? 'Terhubung · Perbarui Izin'
                : 'Hubungkan Classroom & Forms'}
          </span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {hasToken && (
        <>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
            <button
              type="button"
              onClick={() => {
                setTab('classroom');
                setErrorMsg(null);
              }}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                tab === 'classroom'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Classroom
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('forms');
                setErrorMsg(null);
              }}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                tab === 'forms'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Forms
            </button>
          </div>

          {tab === 'classroom' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loadingCourses}
                  onClick={() => void handleLoadCourses()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingCourses ? 'animate-spin' : ''}`} />
                  <span>{courses.length > 0 ? 'Muat Ulang Kelas' : 'Muat Kelas Classroom'}</span>
                </button>
                {courses.length > 0 && (
                  <select
                    value={selectedCourseId}
                    onChange={(e) => void handleLoadCourseWork(e.target.value)}
                    aria-label="Pilih kelas Google Classroom"
                    className="min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.section ? ` — ${c.section}` : ''}
                      </option>
                    ))}
                  </select>
                )}
                {selectedCourseId && (
                  <button
                    type="button"
                    disabled={loadingWork}
                    onClick={() => void handleLoadCourseWork(selectedCourseId)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <span>Lihat Tugas</span>
                  </button>
                )}
              </div>

              {loadingWork ? (
                <div className="space-y-2">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
                  ))}
                </div>
              ) : courses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center text-xs text-slate-500">
                  Klik <strong>Muat Kelas Classroom</strong> untuk menampilkan daftar kelas aktif Anda.
                </div>
              ) : courseWork.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center text-xs text-slate-500">
                  Pilih kelas lalu klik <strong>Lihat Tugas</strong> untuk menampilkan tugas Classroom.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {courseWork.map((cw) => {
                    const stat = submissionStats[cw.id];
                    const safeLink = getSafeClassroomLink(cw.alternateLink);
                    return (
                      <div
                        key={cw.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900">{cw.title}</p>
                            <p className="text-[11px] text-slate-500">
                              Skor maks: {cw.maxPoints ?? 100}
                              {cw.dueDate?.year
                                ? ` · Tenggat: ${cw.dueDate.year}-${String(cw.dueDate.month).padStart(2, '0')}-${String(cw.dueDate.day).padStart(2, '0')}`
                                : ''}
                            </p>
                            {stat && (
                              <p className="mt-1 text-[11px] font-medium text-emerald-800">
                                Terkumpul: {stat.turnedIn}/{stat.total} · Dinilai: {stat.graded}
                                {stat.averageGrade !== null
                                  ? ` · Rata-rata: ${stat.averageGrade}`
                                  : ''}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleCheckSubmissions(cw)}
                              className="inline-flex min-h-[30px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Cek Nilai
                            </button>
                            {safeLink && (
                              <a
                                href={safeLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                              >
                                <span>Buka</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                            {mode === 'lms' && onImportAssignment && (
                              <button
                                type="button"
                                onClick={() => setConfirmCw(cw)}
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-blue-700 px-2.5 text-[11px] font-semibold text-white hover:bg-blue-800"
                              >
                                <Download className="h-3 w-3" aria-hidden="true" />
                                <span>Impor</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {confirmCw && (
                <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Impor tugas <strong>{confirmCw.title}</strong> ke LMS SIAKAD?
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmCw(null)}
                      className="min-h-[32px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmImportCw}
                      className="min-h-[32px] rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      Konfirmasi Impor
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'forms' && (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={formUrlInput}
                  onChange={(e) => setFormUrlInput(e.target.value)}
                  placeholder="Tempel tautan atau ID Google Forms..."
                  className="min-h-[38px] flex-1 rounded-xl border border-slate-300 px-3 text-xs text-slate-900"
                />
                <button
                  type="button"
                  disabled={loadingForm || !formUrlInput.trim()}
                  onClick={() => void handleInspectForm(formUrlInput)}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{loadingForm ? 'Membaca...' : 'Baca Form'}</span>
                </button>
                <button
                  type="button"
                  disabled={loadingFormsList}
                  onClick={() => void handleLoadDriveForms()}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingFormsList ? 'animate-spin' : ''}`} />
                  <span>Pilih dari Drive</span>
                </button>
              </div>

              {driveForms.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-40 overflow-y-auto">
                  {driveForms.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setFormUrlInput(f.id);
                        void handleInspectForm(f.id);
                      }}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-blue-300 hover:bg-blue-50/40"
                    >
                      <span className="truncate font-medium text-slate-800">{f.name}</span>
                      <span className="text-[11px] font-semibold text-blue-700 shrink-0">Pilih</span>
                    </button>
                  ))}
                </div>
              )}

              {loadedForm && parsedForm && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{parsedForm.title}</p>
                      <p className="text-xs text-slate-600">
                        {parsedForm.questions.length} soal pilihan ganda terbaca
                        {parsedForm.skippedCount > 0
                          ? ` (${parsedForm.skippedCount} item non-PG dilewati)`
                          : ''}{' '}
                        · {responseSummary.count} jawaban
                        {responseSummary.averageScore !== null
                          ? ` (rata-rata skor: ${responseSummary.averageScore})`
                          : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowResponses((prev) => !prev)}
                        className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {showResponses ? 'Tutup Jawaban' : 'Lihat Hasil Jawaban'}
                      </button>
                      {mode === 'lms' && onImportQuiz && parsedForm.questions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setConfirmImportForm(true)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-emerald-700 px-3 text-[11px] font-semibold text-white hover:bg-emerald-800"
                        >
                          <Download className="h-3 w-3" aria-hidden="true" />
                          <span>Impor ke Kuis Online</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {confirmImportForm && (
                    <div className="flex flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>
                          Impor <strong>{parsedForm.questions.length} soal</strong> sebagai kuis
                          baru. Durasi:
                        </span>
                        <input
                          type="number"
                          min={5}
                          max={180}
                          value={quizDurationInput}
                          onChange={(e) => setQuizDurationInput(Number(e.target.value) || 20)}
                          className="w-16 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs"
                        />
                        <span>menit</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmImportForm(false)}
                          className="min-h-[32px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmImportForm}
                          className="min-h-[32px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          Konfirmasi Impor
                        </button>
                      </div>
                    </div>
                  )}

                  {showResponses && (
                    <div className="rounded-lg border border-slate-200 bg-white p-3 max-h-48 overflow-y-auto">
                      {responseSummary.rows.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Belum ada jawaban yang masuk pada Google Form ini.
                        </p>
                      ) : (
                        <table className="w-full text-left text-xs">
                          <thead className="text-slate-500 border-b border-slate-100">
                            <tr>
                              <th className="pb-1.5 font-semibold">Responden</th>
                              <th className="pb-1.5 font-semibold text-right">Jawaban</th>
                              <th className="pb-1.5 font-semibold text-right">Skor</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {responseSummary.rows.map((r) => (
                              <tr key={r.responseId}>
                                <td className="py-1.5 font-medium text-slate-800">{r.email}</td>
                                <td className="py-1.5 text-right font-mono text-slate-600">
                                  {r.answerCount}
                                </td>
                                <td className="py-1.5 text-right font-mono font-bold text-emerald-700">
                                  {r.totalScore !== null ? r.totalScore : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
