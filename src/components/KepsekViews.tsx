import React, { useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Users } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { calculateAttendanceStats, computeSubjectGrade } from '../utils/academicLogic';

interface KepsekViewsProps {
  activeTab: string;
}

export const KepsekViews: React.FC<KepsekViewsProps> = ({ activeTab }) => {
  const {
    users,
    academicYears,
    classes,
    subjects,
    tps,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    grades,
    weights,
    attendances,
    reportNotes,
  } = useAcademic();

  const activeYear = academicYears.find((ay) => ay.isActive) ?? academicYears[0];
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('semua');

  const students = users.filter((u) => u.roleId === 'siswa');
  const teachers = users.filter((u) => u.roleId === 'guru' || u.roleId === 'walikelas');
  const overallAttendance = calculateAttendanceStats(attendances);

  // Compute daily attendance trends grouped by date
  const dates = Array.from(new Set(attendances.map((a) => a.date))).sort();
  const dailyTrend = dates.map((d) => {
    const dayRecords = attendances.filter((a) => a.date === d);
    const stats = calculateAttendanceStats(dayRecords);
    return { date: d, ...stats };
  });

  // Compute subject averages across students
  const subjectStats = subjects.map((subj) => {
    const subjTps = tps.filter((t) => t.subjectId === subj.id);
    const targetStudents = students.filter(
      (st) =>
        (selectedClassFilter === 'semua' || st.classId === selectedClassFilter) &&
        (!st.classId || subj.classIds.includes(st.classId))
    );

    const scores = targetStudents.map((st) => {
      const gradeRec = grades.find((g) => g.studentId === st.id && g.subjectId === subj.id);
      return computeSubjectGrade(
        st.name,
        subj.name,
        subjTps,
        assignments.filter((a) => a.subjectId === subj.id),
        submissions,
        quizzes.filter((q) => q.subjectId === subj.id),
        quizAttempts,
        gradeRec,
        weights,
        st.id
      ).finalScore;
    });

    const validScores = scores.filter((s) => s > 0);
    const average =
      validScores.length > 0
        ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)
        : 0;

    const finalizedCount = targetStudents.filter((st) =>
      grades.some((g) => g.studentId === st.id && g.subjectId === subj.id && g.isFinalized)
    ).length;

    const teacher = users.find((u) => u.id === subj.teacherId);

    return {
      subject: subj,
      teacherName: teacher?.name ?? '-',
      average,
      finalizedCount,
      totalStudents: targetStudents.length,
      progressPct:
        targetStudents.length > 0 ? Math.round((finalizedCount / targetStudents.length) * 100) : 0,
    };
  });

  const schoolAvg =
    subjectStats.filter((s) => s.average > 0).length > 0
      ? Math.round(
          subjectStats.filter((s) => s.average > 0).reduce((a, b) => a + b.average, 0) /
            subjectStats.filter((s) => s.average > 0).length
        )
      : 0;

  const verifiedRaporCount = reportNotes.filter((r) => r.verifiedByHomeroom).length;

  if (activeTab === 'kehadiran') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Monitoring Kehadiran Harian Sekolah
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Rekapitulasi tren kehadiran siswa per tanggal dan per rombongan belajar.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Grafik Kehadiran Harian (%)</h2>
          {dailyTrend.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              Belum ada data presensi harian yang tercatat.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {dailyTrend.map((day) => (
                <div key={day.date} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium text-slate-700">{day.date}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {day.presentRate}% Hadir ({day.H}/{day.total} · S:{day.S} · I:{day.I} · A:{day.A})
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${day.presentRate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {classes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada rombongan belajar terdaftar.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {classes.map((cls) => {
              const clsRecords = attendances.filter((a) => a.classId === cls.id);
              const clsStats = calculateAttendanceStats(clsRecords);
              const wali = users.find((u) => u.id === cls.homeroomTeacherId);
              return (
                <div key={cls.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{cls.name}</h3>
                      <p className="text-xs text-slate-500">Wali Kelas: {wali?.name ?? '-'}</p>
                    </div>
                    <span className="font-mono text-2xl font-bold tabular-nums text-emerald-700">
                      {clsStats.total > 0 ? `${clsStats.presentRate}%` : '—'}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-800">
                      <div className="font-mono font-bold tabular-nums">{clsStats.H}</div>
                      <div>Hadir</div>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2.5 text-amber-800">
                      <div className="font-mono font-bold tabular-nums">{clsStats.S}</div>
                      <div>Sakit</div>
                    </div>
                    <div className="rounded-xl bg-blue-50 p-2.5 text-blue-800">
                      <div className="font-mono font-bold tabular-nums">{clsStats.I}</div>
                      <div>Izin</div>
                    </div>
                    <div className="rounded-xl bg-red-50 p-2.5 text-red-800">
                      <div className="font-mono font-bold tabular-nums">{clsStats.A}</div>
                      <div>Alpa</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'progres') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Progres Pengisian e-Rapor Guru
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Pemantauan finalisasi nilai akhir mapel dan rata-rata capaian sekolah.
            </p>
          </div>
          <select
            aria-label="Filter kelas"
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800"
          >
            <option value="semua">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Mata Pelajaran</th>
                  <th className="px-4 py-3 font-semibold">Guru Pengampu</th>
                  <th className="px-4 py-3 font-semibold text-right">Rata-rata Nilai</th>
                  <th className="px-4 py-3 font-semibold text-right">Progres Finalisasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectStats.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">
                      Belum ada mata pelajaran terdaftar.
                    </td>
                  </tr>
                ) : (
                  subjectStats.map((row) => (
                    <tr key={row.subject.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {row.subject.name}
                        <div className="font-mono text-[11px] font-normal text-slate-500">
                          {row.subject.code}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{row.teacherName}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-blue-700">
                        {row.average > 0 ? row.average : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-blue-700"
                              style={{ width: `${row.progressPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
                            {row.progressPct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Ringkasan Eksekutif (default)
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Dashboard Eksekutif Kepala Sekolah
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Ikhtisar mutu akademik, kedisiplinan kehadiran, dan kesiapan penerbitan e-Rapor sekolah.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Kehadiran Sekolah</span>
            <Users className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {overallAttendance.total > 0 ? `${overallAttendance.presentRate}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overallAttendance.H} dari {overallAttendance.total} sesi hadir
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Rata-Rata Nilai</span>
            <BarChart3 className="h-4 w-4 text-blue-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-700">
            {schoolAvg > 0 ? schoolAvg : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Skala 0–100 · {subjects.length} mapel</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Rapor Terverifikasi</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {verifiedRaporCount}/{students.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Disahkan Wali Kelas</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Guru Aktif LMS</span>
            <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {teachers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeYear ? `${activeYear.semester} ${activeYear.yearLabel}` : 'Belum ada tahun ajaran'}
          </p>
        </div>
      </div>

      {/* Grafik Batang SVG Statistik Nilai Rata-Rata Sekolah */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Statistik Rata-Rata Nilai per Mata Pelajaran
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Perbandingan capaian nilai akhir terhadap standar KKTP (75).
          </p>
          {subjectStats.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">
              Belum ada mata pelajaran atau nilai yang dapat ditampilkan.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {subjectStats.map((item) => (
                <div key={item.subject.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{item.subject.name}</span>
                    <span className="font-mono font-bold tabular-nums text-slate-900">
                      {item.average > 0 ? item.average : '—'}
                    </span>
                  </div>
                  <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        item.average >= item.subject.kktp ? 'bg-blue-700' : 'bg-amber-600'
                      }`}
                      style={{ width: `${Math.min(100, item.average)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Tren Kehadiran Harian Sekolah
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Visualisasi persentase siswa hadir pada hari efektif terakhir.
          </p>
          <div className="mt-4">
            {dailyTrend.length === 0 ? (
              <p className="mt-6 text-sm text-slate-500">
                Belum ada catatan presensi siswa untuk divisualisasikan.
              </p>
            ) : (
              (() => {
                const visibleDays = dailyTrend.slice(-6);
                const count = Math.max(1, visibleDays.length);
                const chartWidth = 360;
                const padX = 24;
                const usableWidth = chartWidth - padX * 2;
                const slotWidth = usableWidth / count;
                const barWidth = Math.min(48, Math.max(24, slotWidth * 0.6));

                return (
                  <svg viewBox="0 0 360 150" className="w-full h-40" role="img" aria-label="Grafik kehadiran harian">
                    <line x1="20" y1="120" x2="344" y2="120" stroke="#e2e8f0" strokeWidth="1" />
                    <line x1="20" y1="70" x2="344" y2="70" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                    <line x1="20" y1="20" x2="344" y2="20" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="4 4" />
                    {visibleDays.map((d, idx) => {
                      const x = padX + idx * slotWidth + (slotWidth - barWidth) / 2;
                      const barHeight = Math.round((d.presentRate / 100) * 100);
                      const y = 120 - barHeight;
                      return (
                        <g key={d.date}>
                          <rect
                            x={x}
                            y={y}
                            width={barWidth}
                            height={barHeight}
                            rx="8"
                            fill="#059669"
                          />
                          <text
                            x={x + barWidth / 2}
                            y={Math.max(12, y - 6)}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="700"
                            fill="#0f172a"
                          >
                            {d.presentRate}%
                          </text>
                          <text
                            x={x + barWidth / 2}
                            y="138"
                            textAnchor="middle"
                            fontSize="10"
                            fill="#64748b"
                          >
                            {d.date.slice(5)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                );
              })()
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
