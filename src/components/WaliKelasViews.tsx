import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  Mail,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { P5Assessment, StudentBiodata } from '../types/academic';
import {
  calculateAttendanceStats,
  computeSubjectGrade,
  normalizeStudentBiodata,
} from '../utils/academicLogic';
import { buildReportArchiveHtml, isSafeHttpsUrl } from '../utils/workspaceExport';
import { buildAttendanceAlertEmail } from '../utils/workspaceComm';
import {
  ensureWorkspaceToken,
  findOrCreateDriveFolder,
  uploadFileToDriveFolder,
} from '../lib/googleWorkspace';
import { GmailComposeModal } from './GmailComposeModal';
import { ReportCardPrintView } from './ReportCardPrintView';
import { StudentBiodataFields } from './StudentBiodataFields';

interface WaliKelasViewsProps {
  activeTab: string;
}

export const WaliKelasViews: React.FC<WaliKelasViewsProps> = ({ activeTab }) => {
  const {
    activeUser,
    academicYears,
    schoolProfile,
    classes,
    subjects,
    users,
    tps,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    grades,
    weights,
    attendances,
    extracurriculars,
    p5Assessments,
    reportNotes,
    addExtracurricular,
    deleteExtracurricular,
    addP5Assessment,
    updateReportNote,
    updateUser,
    deleteAttendancesBatch,
  } = useAcademic();

  const homeroomClass =
    classes.find((c) => c.homeroomTeacherId === activeUser.id) ??
    classes.find((c) => c.id === activeUser.classId) ??
    classes[0];

  const classStudents = users.filter(
    (u) => u.roleId === 'siswa' && u.classId === homeroomClass?.id
  );

  const [selectedStudentId, setSelectedStudentId] = useState(classStudents[0]?.id ?? '');

  // Ekskul form
  const [ekskulName, setEkskulName] = useState('');
  const [ekskulPredicate, setEkskulPredicate] = useState<'Sangat Baik' | 'Baik' | 'Cukup'>('Sangat Baik');
  const [ekskulDesc, setEkskulDesc] = useState('');

  // P5 form
  const [p5Title, setP5Title] = useState('');
  const [p5Dimension, setP5Dimension] = useState<P5Assessment['dimension']>('Gotong Royong');
  const [p5Rating, setP5Rating] = useState<P5Assessment['rating']>('BSH');
  const [p5Note, setP5Note] = useState('');

  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? classStudents[0];
  const activeNote = reportNotes.find((r) => r.studentId === selectedStudent?.id);

  const [noteDraft, setNoteDraft] = useState(activeNote?.homeroomNote ?? '');
  const [editingBiodata, setEditingBiodata] = useState(false);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [archivingReport, setArchivingReport] = useState(false);
  const [archivedLink, setArchivedLink] = useState<{ name: string; url: string } | null>(null);
  const [emailDraft, setEmailDraft] = useState<{
    to: string[];
    subject: string;
    bodyText: string;
    studentName: string;
  } | null>(null);
  const [showAttHistory, setShowAttHistory] = useState(false);
  const [attHistoryStudentFilter, setAttHistoryStudentFilter] = useState('');
  const [confirmDeleteAttId, setConfirmDeleteAttId] = useState<string | null>(null);
  const [isDeletingAtt, setIsDeletingAtt] = useState(false);
  const [bioGenderDraft, setBioGenderDraft] = useState<'L' | 'P' | ''>(selectedStudent?.gender ?? '');
  const [bioNicknameDraft, setBioNicknameDraft] = useState(selectedStudent?.nickname ?? '');
  const [bioDraft, setBioDraft] = useState<StudentBiodata>(selectedStudent?.studentBiodata ?? {});

  useEffect(() => {
    setNoteDraft(activeNote?.homeroomNote ?? '');
  }, [selectedStudent?.id, activeNote?.homeroomNote]);

  useEffect(() => {
    setBioGenderDraft(selectedStudent?.gender ?? '');
    setBioNicknameDraft(selectedStudent?.nickname ?? '');
    setBioDraft(selectedStudent?.studentBiodata ?? {});
  }, [
    selectedStudent?.id,
    selectedStudent?.gender,
    selectedStudent?.nickname,
    selectedStudent?.studentBiodata,
  ]);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  if (!homeroomClass || classStudents.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
        <h1 className="text-lg font-bold text-slate-900">Belum Ada Kelas atau Siswa Binaan</h1>
        <p className="text-sm text-slate-600">
          Silakan tambahkan data Kelas dan Siswa melalui peran Admin / Operator Sekolah terlebih dahulu.
        </p>
      </div>
    );
  }

  const StudentSelector = (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-3.5">
      <div>
        <p className="text-xs text-slate-500">Kelas Binaan</p>
        <p className="text-sm font-bold text-slate-900">{homeroomClass.name}</p>
      </div>
      <div className="sm:w-72">
        <label htmlFor="wali-student-select" className="block text-[11px] font-medium text-slate-500">
          Pilih Peserta Didik
        </label>
        <select
          id="wali-student-select"
          value={selectedStudent?.id ?? ''}
          onChange={(e) => {
            const nextId = e.target.value;
            setSelectedStudentId(nextId);
            const foundNote = reportNotes.find((r) => r.studentId === nextId);
            setNoteDraft(foundNote?.homeroomNote ?? '');
          }}
          className="mt-0.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900"
        >
          {classStudents.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.identifier})
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  if (activeTab === 'rekap') {
    const classAttendances = attendances
      .filter((a) => a.classId === homeroomClass?.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const classStats = calculateAttendanceStats(classAttendances);
    const filteredHistory = attHistoryStudentFilter
      ? classAttendances.filter((a) => a.studentId === attHistoryStudentFilter)
      : classAttendances;

    const handleDeleteAttRecord = async (attId: string, studentName: string, date: string) => {
      setIsDeletingAtt(true);
      setErrorMsg(null);
      try {
        const { deletedNotifCount } = await deleteAttendancesBatch([attId]);
        setConfirmDeleteAttId(null);
        notify(
          `Catatan presensi ${studentName} (${date}) berhasil dihapus${
            deletedNotifCount > 0 ? ` (${deletedNotifCount} notifikasi orang tua ikut dihapus).` : '.'
          }`
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus catatan presensi.');
      } finally {
        setIsDeletingAtt(false);
      }
    };

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Rekap Presensi Kelas {homeroomClass?.name}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Wali Kelas: {activeUser.name} · Tingkat kehadiran kelas:{' '}
            <span className="font-mono font-bold text-emerald-700">{classStats.presentRate}%</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Hadir (H)</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {classStats.H}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Sakit (S)</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
              {classStats.S}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Izin (I)</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-700">
              {classStats.I}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Alpa (A)</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-700">
              {classStats.A}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama Siswa</th>
                  <th className="px-3 py-3 font-semibold text-right">H</th>
                  <th className="px-3 py-3 font-semibold text-right">S</th>
                  <th className="px-3 py-3 font-semibold text-right">I</th>
                  <th className="px-3 py-3 font-semibold text-right">A</th>
                  <th className="px-4 py-3 font-semibold text-right">% Hadir</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.map((stu) => {
                  const st = calculateAttendanceStats(attendances, stu.id);
                  const latestAlert = [...attendances]
                    .filter((a) => a.studentId === stu.id && a.status !== 'H')
                    .sort((a, b) => b.date.localeCompare(a.date))[0];
                  const linkedParent = users.find(
                    (u) => u.roleId === 'ortu' && u.childId === stu.id
                  );
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{stu.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{stu.identifier}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700">
                        {st.H}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-700">
                        {st.S}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-blue-700">
                        {st.I}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-red-700">
                        {st.A}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {st.presentRate}%
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const alertPayload = buildAttendanceAlertEmail({
                              studentName: stu.name,
                              className: homeroomClass.name,
                              date: latestAlert?.date ?? new Date().toISOString().slice(0, 10),
                              status: latestAlert?.status ?? 'H',
                              subjectName: latestAlert
                                ? subjects.find((s) => s.id === latestAlert.subjectId)?.name
                                : undefined,
                              schoolName: schoolProfile.schoolName,
                              parentName:
                                linkedParent?.name ||
                                stu.studentBiodata?.fatherName ||
                                stu.studentBiodata?.motherName,
                              note: latestAlert?.note,
                            });
                            const initialRecipients = [
                              linkedParent?.email,
                              stu.email,
                            ].filter((e): e is string => Boolean(e && e.includes('@')));
                            setEmailDraft({
                              to: initialRecipients.slice(0, 1),
                              subject: alertPayload.subject,
                              bodyText: alertPayload.bodyText,
                              studentName: stu.name,
                            });
                          }}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                        >
                          <Mail className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          <span>Email Ortu</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAttHistory((prev) => !prev)}
            className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Riwayat Presensi Tersimpan ({classAttendances.length})
              </p>
              <p className="text-[11px] text-slate-500">
                Buka daftar ini untuk menghapus catatan presensi yang salah input.
              </p>
            </div>
            <span className="shrink-0 text-xs font-semibold text-blue-700">
              {showAttHistory ? 'Tutup' : 'Kelola / Hapus'}
            </span>
          </button>

          {showAttHistory && (
            <div className="border-t border-slate-200 p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label htmlFor="att-history-filter" className="text-xs font-medium text-slate-700">
                  Filter Siswa:
                </label>
                <select
                  id="att-history-filter"
                  value={attHistoryStudentFilter}
                  onChange={(e) => {
                    setAttHistoryStudentFilter(e.target.value);
                    setConfirmDeleteAttId(null);
                  }}
                  className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 sm:w-64"
                >
                  <option value="">Semua Siswa ({classAttendances.length})</option>
                  {classStudents.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.name}
                    </option>
                  ))}
                </select>
              </div>

              {filteredHistory.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  Belum ada catatan presensi tersimpan untuk filter ini.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {filteredHistory.slice(0, 60).map((rec) => {
                    const stu = users.find((u) => u.id === rec.studentId);
                    const subj = rec.subjectId
                      ? subjects.find((s) => s.id === rec.subjectId)
                      : null;
                    const isConfirming = confirmDeleteAttId === rec.id;
                    const badgeClass =
                      rec.status === 'H'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : rec.status === 'S'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : rec.status === 'I'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-red-50 text-red-700 border-red-200';
                    return (
                      <div
                        key={rec.id}
                        className={`flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between ${
                          isConfirming ? 'bg-red-50/50' : ''
                        }`}
                      >
                        <div className="min-w-0 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-slate-700">
                              {rec.date}
                            </span>
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${badgeClass}`}
                            >
                              {rec.status}
                            </span>
                            <span className="font-semibold text-slate-900 truncate">
                              {stu?.name ?? rec.studentId}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                            {subj ? subj.name : 'Umum'}
                            {rec.note ? ` · ${rec.note}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDeleteAttRecord(
                                    rec.id,
                                    stu?.name ?? 'Siswa',
                                    rec.date
                                  )
                                }
                                disabled={isDeletingAtt}
                                className="inline-flex min-h-[32px] items-center rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                {isDeletingAtt ? '...' : 'Ya, Hapus'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAttId(null)}
                                disabled={isDeletingAtt}
                                className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Batal
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAttId(rec.id)}
                              disabled={isDeletingAtt}
                              aria-label={`Hapus presensi ${stu?.name ?? 'siswa'} tanggal ${rec.date}`}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {filteredHistory.length > 60 && (
                    <p className="px-3 py-2 text-center text-[11px] text-slate-500">
                      Menampilkan 60 catatan terbaru dari {filteredHistory.length}. Gunakan filter
                      siswa untuk mencari catatan lainnya.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <GmailComposeModal
          open={Boolean(emailDraft)}
          onClose={() => setEmailDraft(null)}
          title={`Kirim Pemberitahuan Presensi — ${emailDraft?.studentName ?? ''}`}
          initialTo={emailDraft?.to ?? []}
          initialSubject={emailDraft?.subject ?? ''}
          initialBody={emailDraft?.bodyText ?? ''}
          onSent={(msg) => notify(msg)}
        />
      </div>
    );
  }

  if (activeTab === 'nonakademik') {
    const stuEkskul = extracurriculars.filter((e) => e.studentId === selectedStudent?.id);

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Ekstrakurikuler & Catatan Sikap</h1>
          <p className="text-xs text-slate-600">
            Input capaian ekstrakurikuler serta catatan sikap/perkembangan siswa untuk dicetak di e-Rapor.
          </p>
        </div>

        {StudentSelector}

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

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Ekstrakurikuler */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Nilai Ekstrakurikuler — {selectedStudent?.name}
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ekskulName.trim() || !ekskulDesc.trim() || !selectedStudent) {
                  setErrorMsg('Nama kegiatan dan keterangan ekstrakurikuler wajib diisi.');
                  return;
                }
                addExtracurricular({
                  studentId: selectedStudent.id,
                  classId: homeroomClass.id,
                  activityName: ekskulName.trim(),
                  predicate: ekskulPredicate,
                  description: ekskulDesc.trim(),
                });
                setEkskulName('');
                setEkskulDesc('');
                notify('Data ekstrakurikuler berhasil ditambahkan.');
              }}
              className="space-y-3 border-b border-slate-100 pb-4"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={ekskulName}
                  onChange={(e) => setEkskulName(e.target.value)}
                  placeholder="Nama Ekskul (misal: PMR)"
                  className="h-11 rounded-xl border border-slate-200 px-3 text-sm"
                />
                <select
                  value={ekskulPredicate}
                  onChange={(e) => setEkskulPredicate(e.target.value as typeof ekskulPredicate)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="Sangat Baik">Sangat Baik</option>
                  <option value="Baik">Baik</option>
                  <option value="Cukup">Cukup</option>
                </select>
              </div>
              <input
                type="text"
                value={ekskulDesc}
                onChange={(e) => setEkskulDesc(e.target.value)}
                placeholder="Deskripsi capaian kegiatan..."
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Ekstrakurikuler</span>
              </button>
            </form>

            <div className="space-y-2">
              {stuEkskul.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada ekstrakurikuler tercatat.</p>
              ) : (
                stuEkskul.map((ek) => (
                  <div
                    key={ek.id}
                    className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {ek.activityName} ·{' '}
                        <span className="text-emerald-700">{ek.predicate}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">{ek.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteExtracurricular(ek.id)}
                      aria-label={`Hapus ${ek.activityName}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Catatan Sikap & Verifikasi Rapor */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Catatan Sikap & Verifikasi Wali Kelas
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Catatan Perkembangan Sikap & Motivasi
              </label>
              <textarea
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!selectedStudent) return;
                  updateReportNote({
                    studentId: selectedStudent.id,
                    classId: homeroomClass.id,
                    homeroomNote: noteDraft,
                    decision: 'Naik ke Kelas XII',
                    verifiedByHomeroom: true,
                    verifiedAt: new Date().toISOString(),
                  });
                  notify(`Catatan & verifikasi rapor ${selectedStudent.name} berhasil disimpan.`);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Simpan & Verifikasi Rapor</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'p5') {
    const stuP5 = p5Assessments.filter((p) => p.studentId === selectedStudent?.id);

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Projek Penguatan Profil Pelajar Pancasila (P5)
          </h1>
          <p className="text-xs text-slate-600">
            Penilaian dimensi P5 menggunakan skala Kurikulum Merdeka: BB, MB, BSH, dan SB.
          </p>
        </div>

        {StudentSelector}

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

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!p5Title.trim() || !p5Note.trim() || !selectedStudent) {
                setErrorMsg('Judul projek dan catatan proses wajib diisi.');
                return;
              }
              addP5Assessment({
                studentId: selectedStudent.id,
                classId: homeroomClass.id,
                projectTitle: p5Title.trim(),
                dimension: p5Dimension,
                rating: p5Rating,
                note: p5Note.trim(),
              });
              setP5Note('');
              notify('Penilaian P5 berhasil disimpan ke e-Rapor.');
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5"
          >
            <h2 className="text-sm font-semibold text-slate-900">Input Penilaian P5</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700">Tema / Judul Projek</label>
              <input
                type="text"
                value={p5Title}
                onChange={(e) => setP5Title(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Dimensi Profil</label>
              <select
                value={p5Dimension}
                onChange={(e) => setP5Dimension(e.target.value as P5Assessment['dimension'])}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="Gotong Royong">Gotong Royong</option>
                <option value="Bernalar Kritis">Bernalar Kritis</option>
                <option value="Kreatif">Kreatif</option>
                <option value="Mandiri">Mandiri</option>
                <option value="Berkebinekaan Global">Berkebinekaan Global</option>
                <option value="Beriman, Bertakwa kepada Tuhan YME & Berakhlak Mulia">
                  Beriman, Bertakwa & Berakhlak Mulia
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Capaian Perkembangan</label>
              <select
                value={p5Rating}
                onChange={(e) => setP5Rating(e.target.value as P5Assessment['rating'])}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="BB">BB — Belum Berkembang</option>
                <option value="MB">MB — Mulai Berkembang</option>
                <option value="BSH">BSH — Berkembang Sesuai Harapan</option>
                <option value="SB">SB — Sangat Berkembang</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Catatan Proses</label>
              <textarea
                rows={3}
                value={p5Note}
                onChange={(e) => setP5Note(e.target.value)}
                placeholder="Catat observasi perilaku siswa selama projek..."
                className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>
            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Nilai P5</span>
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {stuP5.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada penilaian P5 untuk {selectedStudent?.name}.
              </div>
            ) : (
              stuP5.map((item) => (
                <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Dimensi: {item.dimension} · Capaian:{' '}
                    <span className="font-mono font-bold text-blue-700">{item.rating}</span>
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">
                    {item.projectTitle}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">{item.note}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // Tab Rapor PDF
  const handleArchiveReportToDrive = async () => {
    if (!selectedStudent || !homeroomClass) return;
    setArchivingReport(true);
    setErrorMsg(null);
    setArchivedLink(null);
    try {
      await ensureWorkspaceToken();
      const folder = await findOrCreateDriveFolder('SIAKAD Merdeka - Arsip Sekolah');
      const activeYear = academicYears.find((ay) => ay.isActive) ?? academicYears[0];
      const periodText = activeYear
        ? `${activeYear.yearLabel} ${activeYear.semester}`
        : 'Kurikulum Merdeka';
      const classSubjects = subjects.filter(
        (s) => s.classIds.length === 0 || s.classIds.includes(homeroomClass.id)
      );
      const subjectRows = classSubjects.map((subject) => {
        const record = grades.find(
          (g) => g.studentId === selectedStudent.id && g.subjectId === subject.id
        );
        const subjectTps = tps.filter((tp) => tp.subjectId === subject.id);
        const subjectAssignments = assignments.filter(
          (a) => a.subjectId === subject.id && a.classId === homeroomClass.id
        );
        const subjectQuizzes = quizzes.filter(
          (q) => q.subjectId === subject.id && q.classId === homeroomClass.id
        );
        const computed = computeSubjectGrade(
          selectedStudent.name,
          subject.name,
          subjectTps,
          subjectAssignments,
          submissions,
          subjectQuizzes,
          quizAttempts,
          record,
          weights,
          selectedStudent.id
        );
        const desc =
          record?.customDescription?.trim() ||
          computed.autoDescription ||
          'Capaian kompetensi sesuai KKTP.';
        return {
          name: subject.name,
          score: computed.finalScore,
          predicate: computed.finalScore >= subject.kktp ? 'Tuntas' : 'Perlu Bimbingan',
          description: desc,
        };
      });
      const stats = calculateAttendanceStats(attendances, selectedStudent.id);
      const html = buildReportArchiveHtml({
        schoolProfile,
        student: selectedStudent,
        className: homeroomClass.name,
        academicYearLabel: periodText,
        subjectRows,
        attendance: {
          H: stats.H,
          S: stats.S,
          I: stats.I,
          A: stats.A,
          percentage: stats.presentRate,
        },
        homeroomNote: activeNote?.homeroomNote ?? '',
        decision: activeNote?.decision ?? 'Proses Verifikasi',
      });
      const safeFileName = `Rapor_${selectedStudent.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${homeroomClass.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}.html`;
      const uploaded = await uploadFileToDriveFolder({
        folderId: folder.id,
        fileName: safeFileName,
        mimeType: 'text/html',
        content: html,
      });
      setConfirmArchiveOpen(false);
      setArchivedLink({
        name: uploaded.name,
        url: isSafeHttpsUrl(uploaded.webViewLink)
          ? uploaded.webViewLink!
          : `https://drive.google.com/file/d/${encodeURIComponent(uploaded.id)}/view`,
      });
      notify(`Arsip rapor ${selectedStudent.name} berhasil disimpan ke Google Drive.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan arsip rapor ke Google Drive.'
      );
    } finally {
      setArchivingReport(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Verifikasi & Cetak Rapor PDF</h1>
            <p className="text-xs text-slate-600">
              Pilih siswa kelas {homeroomClass?.name} untuk memeriksa kelengkapan biodata rapor dan mencetak PDF.
            </p>
          </div>
          {selectedStudent && (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setConfirmArchiveOpen(true)}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
              >
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                <span>Arsip ke Google Drive</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingBiodata((prev) => !prev)}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors whitespace-nowrap"
              >
                {editingBiodata ? (
                  <>
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>Tutup Editor Biodata</span>
                  </>
                ) : (
                  <>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    <span>Lengkapi Biodata Siswa</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {StudentSelector}

        {confirmArchiveOpen && selectedStudent && homeroomClass && (
          <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-blue-950">
              Simpan arsip e-Rapor <strong>{selectedStudent.name}</strong> (Kelas{' '}
              <strong>{homeroomClass.name}</strong>) ke folder{' '}
              <strong>&ldquo;SIAKAD Merdeka - Arsip Sekolah&rdquo;</strong> di Google Drive?
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={archivingReport}
                onClick={() => setConfirmArchiveOpen(false)}
                className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={archivingReport}
                onClick={() => void handleArchiveReportToDrive()}
                className="min-h-[36px] rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {archivingReport ? 'Menyimpan...' : 'Ya, Simpan Arsip'}
              </button>
            </div>
          </div>
        )}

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
        {archivedLink && isSafeHttpsUrl(archivedLink.url) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs">
            <span className="text-slate-700 truncate">
              Arsip tersimpan: <strong>{archivedLink.name}</strong>
            </span>
            <a
              href={archivedLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline shrink-0"
            >
              <span>Buka di Google Drive</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        {editingBiodata && selectedStudent && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUser(selectedStudent.id, {
                nickname: bioNicknameDraft,
                gender:
                  bioGenderDraft === 'L' || bioGenderDraft === 'P' ? bioGenderDraft : undefined,
                studentBiodata: normalizeStudentBiodata(bioDraft) ?? {},
              });
              setEditingBiodata(false);
              notify(`Biodata rapor ${selectedStudent.name} berhasil disimpan.`);
            }}
            className="rounded-2xl border border-blue-200 bg-white p-4 space-y-4"
          >
            <StudentBiodataFields
              gender={bioGenderDraft}
              onGenderChange={setBioGenderDraft}
              nickname={bioNicknameDraft}
              onNicknameChange={setBioNicknameDraft}
              biodata={bioDraft}
              onChange={setBioDraft}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Biodata Siswa</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingBiodata(false)}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </form>
        )}
      </div>
      {selectedStudent && <ReportCardPrintView studentId={selectedStudent.id} />}
    </div>
  );
};
