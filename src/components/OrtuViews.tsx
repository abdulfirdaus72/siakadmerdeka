import React from 'react';
import { Bell, BookOpen, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { calculateAttendanceStats } from '../utils/academicLogic';
import { ReportCardPrintView } from './ReportCardPrintView';

interface OrtuViewsProps {
  activeTab: string;
  onNavigateTab: (tab: string) => void;
}

export const OrtuViews: React.FC<OrtuViewsProps> = ({ activeTab, onNavigateTab }) => {
  const {
    activeUser,
    hasRegisteredUserForActiveRole,
    users,
    classes,
    subjects,
    assignments,
    submissions,
    attendances,
    notifications,
    markNotificationRead,
  } = useAcademic();

  if (!hasRegisteredUserForActiveRole || !activeUser.id) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
        <p className="text-base font-semibold text-slate-900">Belum Ada Akun Orang Tua Terdaftar</p>
        <p className="text-sm text-slate-600">
          Silakan tambahkan data Siswa dan Orang Tua melalui peran Admin / Operator Sekolah terlebih dahulu.
        </p>
      </div>
    );
  }

  const child =
    users.find((u) => u.id === activeUser.childId) ??
    users.find((u) => u.roleId === 'siswa');

  if (!child) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
        <p className="text-base font-semibold text-slate-900">Belum Terhubung ke Data Siswa</p>
        <p className="text-sm text-slate-600">
          Akun Orang Tua belum memiliki relasi anak yang terdaftar. Tambahkan siswa dan hubungkan pada Admin / Operator Sekolah.
        </p>
      </div>
    );
  }

  const childClass = classes.find((c) => c.id === child.classId);
  const childAttendances = attendances.filter((a) => a.studentId === child.id);
  const attStats = calculateAttendanceStats(childAttendances);
  const childNotifs = notifications.filter((n) => n.studentId === child.id);
  const unreadCount = childNotifs.filter((n) => !n.isRead).length;

  const childAssignments = assignments.filter((a) => a.classId === child.classId);
  const pendingTasks = childAssignments.filter(
    (a) => !submissions.some((s) => s.assignmentId === a.id && s.studentId === child.id)
  );

  if (activeTab === 'beranda') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Portal Orang Tua — {activeUser.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Memantau Ananda <span className="font-semibold text-slate-900">{child.name}</span> ·
            Kelas {childClass?.name ?? '-'} · NISN{' '}
            <span className="font-mono tabular-nums">{child.identifier}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Kehadiran Anak</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {attStats.total > 0 ? `${attStats.presentRate}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {attStats.H} hadir dari {attStats.total} sesi
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Ketidakhadiran</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700">
              {attStats.S + attStats.I + attStats.A}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              S:{attStats.S} · I:{attStats.I} · A:{attStats.A}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Notifikasi Baru</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-700">
              {unreadCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Laporan absen guru</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Tugas Belum Selesai</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-700">
              {pendingTasks.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Dari {childAssignments.length} tugas LMS</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Notifikasi Kehadiran Terbaru
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('notifikasi')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            {childNotifs.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Tidak ada catatan ketidakhadiran (Sakit/Izin/Alpa) untuk {child.name}.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {childNotifs.slice(0, 3).map((notif) => (
                  <div key={notif.id} className="py-3 text-xs">
                    <p className="font-semibold text-slate-900">
                      {notif.subjectName} · Status {notif.status}
                    </p>
                    <p className="mt-0.5 text-slate-600">{notif.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Tugas LMS Belum Dikerjakan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('tugas')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Detail Tugas
              </button>
            </div>
            {pendingTasks.length === 0 ? (
              <p className="text-xs text-emerald-700 py-3">
                Semua tugas LMS anak Anda telah dikumpulkan.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingTasks.map((t) => {
                  const sub = subjects.find((s) => s.id === t.subjectId);
                  return (
                    <div key={t.id} className="py-3 text-xs">
                      <p className="font-semibold text-slate-900">{t.title}</p>
                      <p className="mt-0.5 text-slate-500">
                        {sub?.name} · Tenggat {new Date(t.deadline).toLocaleDateString('id-ID')}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'notifikasi') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Notifikasi Ketidakhadiran Real-Time
          </h1>
          <p className="text-xs text-slate-600">
            Otomatis tercatat setiap kali guru menyimpan status Sakit (S), Izin (I), atau Alpa (A) untuk {child.name}.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-4 gap-2 text-center text-xs">
          <div>
            <p className="font-mono text-lg font-bold tabular-nums text-emerald-700">{attStats.H}</p>
            <p className="text-slate-500">Hadir</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold tabular-nums text-amber-700">{attStats.S}</p>
            <p className="text-slate-500">Sakit</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold tabular-nums text-blue-700">{attStats.I}</p>
            <p className="text-slate-500">Izin</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold tabular-nums text-red-700">{attStats.A}</p>
            <p className="text-slate-500">Alpa</p>
          </div>
        </div>

        {childNotifs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada notifikasi ketidakhadiran. {child.name} tercatat hadir penuh.
          </div>
        ) : (
          <div className="space-y-3">
            {childNotifs.map((notif) => (
              <div
                key={notif.id}
                className={`rounded-2xl border p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                  notif.isRead
                    ? 'border-slate-200 bg-white'
                    : 'border-amber-200 bg-amber-50/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 text-amber-700">
                    <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      {notif.date} · {notif.subjectName} ·{' '}
                      <span className="font-semibold text-amber-800">
                        Status {notif.status}
                      </span>
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900">{notif.message}</p>
                  </div>
                </div>
                {!notif.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(notif.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Tandai Dibaca</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'tugas') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pemantauan Tugas LMS — {child.name}</h1>
          <p className="text-xs text-slate-600">
            Pantau status pengumpulan dan nilai tugas mata pelajaran anak Anda.
          </p>
        </div>

        <div className="space-y-3">
          {childAssignments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Belum ada tugas LMS yang diberikan untuk kelas {childClass?.name ?? 'anak Anda'}.
            </div>
          ) : (
            childAssignments.map((asg) => {
              const subj = subjects.find((s) => s.id === asg.subjectId);
              const sub = submissions.find(
                (s) => s.assignmentId === asg.id && s.studentId === child.id
              );
              const status = sub?.status ?? 'Belum Dikumpulkan';

              return (
                <div
                  key={asg.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-xs text-slate-500">
                      {subj?.name} · Tenggat {new Date(asg.deadline).toLocaleDateString('id-ID')}
                    </p>
                    <h2 className="mt-1 text-sm font-semibold text-slate-900">{asg.title}</h2>
                    {sub?.attachmentUrl && /^https:\/\//i.test(sub.attachmentUrl) && (
                      <a
                        href={sub.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-block text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        Lihat Lampiran Google Drive{sub.attachmentName ? ` (${sub.attachmentName})` : ''} &rarr;
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-xs font-bold ${
                        status === 'Dinilai'
                          ? 'text-emerald-700'
                          : status === 'Terkumpul'
                          ? 'text-blue-700'
                          : 'text-red-700'
                      }`}
                    >
                      {status}
                    </span>
                    {typeof sub?.score === 'number' && (
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                        Nilai: {sub.score}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Rapor Anak
  return (
    <div className="space-y-5">
      <div className="no-print">
        <h1 className="text-xl font-bold text-slate-900">e-Rapor Anak — {child.name}</h1>
        <p className="text-xs text-slate-600">
          Laporan hasil belajar resmi Kurikulum Merdeka beserta capaian P5 dan kehadiran.
        </p>
      </div>
      <ReportCardPrintView studentId={child.id} />
    </div>
  );
};
