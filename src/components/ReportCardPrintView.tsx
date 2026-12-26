import React, { useState } from 'react';
import { Printer, User } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  calculateAttendanceStats,
  computeSubjectGrade,
  formatIndonesianDate,
} from '../utils/academicLogic';

interface ReportCardPrintViewProps {
  studentId: string;
  showPrintButton?: boolean;
}

type ReportDocMode = 'semua' | 'biodata' | 'nilai';

export const ReportCardPrintView: React.FC<ReportCardPrintViewProps> = ({
  studentId,
  showPrintButton = true,
}) => {
  const {
    users,
    classes,
    academicYears,
    subjects,
    tps,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    grades,
    weights,
    p5Assessments,
    extracurriculars,
    attendances,
    reportNotes,
    schoolProfile,
  } = useAcademic();

  const [docMode, setDocMode] = useState<ReportDocMode>('semua');

  const student = users.find((u) => u.id === studentId);
  if (!student) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
        Data siswa tidak ditemukan.
      </div>
    );
  }

  const studentClass = classes.find((c) => c.id === student.classId);
  const homeroomTeacher = users.find((u) => u.id === studentClass?.homeroomTeacherId);
  const principal = users.find((u) => u.roleId === 'kepsek');
  const activeYear = academicYears.find((ay) => ay.isActive) ?? academicYears[0];
  const classSubjects = subjects.filter((s) => !studentClass || s.classIds.includes(studentClass.id));

  const studentP5 = p5Assessments.filter((p) => p.studentId === student.id);
  const studentEkskul = extracurriculars.filter((e) => e.studentId === student.id);
  const attStats = calculateAttendanceStats(attendances, student.id);
  const note = reportNotes.find((r) => r.studentId === student.id);
  const bio = student.studentBiodata ?? {};

  const levelFullLabel =
    schoolProfile.educationLevel === 'SMK'
      ? 'SEKOLAH MENENGAH KEJURUAN'
      : schoolProfile.educationLevel === 'MA'
        ? 'MADRASAH ALIYAH'
        : 'SEKOLAH MENENGAH ATAS';
  const levelShortLabel = `( ${schoolProfile.educationLevel || 'SMA'} )`;

  const principalDisplayName =
    schoolProfile.principalName.trim() || principal?.name || '________________________';
  const principalDisplayNip = schoolProfile.principalNip.trim() || principal?.identifier || '-';

  const nisNisnCover = bio.nis ? `${student.identifier} / ${bio.nis}` : student.identifier;
  const indukNisnBiodata = bio.nis ? `${bio.nis} / ${student.identifier}` : student.identifier;
  const birthDateFormatted = formatIndonesianDate(bio.birthDate);
  const ttlDisplay =
    bio.birthPlace && birthDateFormatted
      ? `${bio.birthPlace}, ${birthDateFormatted}`
      : bio.birthPlace || birthDateFormatted || '-';

  const genderDisplay =
    student.gender === 'L' ? 'Laki-Laki' : student.gender === 'P' ? 'Perempuan' : '-';
  const acceptedDateFormatted = formatIndonesianDate(bio.acceptedDate);
  const citySignaturePrefix = (schoolProfile.city || 'BANDUNG BARAT')
    .replace(/^Kab\.\s*/i, '')
    .replace(/^Kota\s*/i, '')
    .toUpperCase();

  const ratingLabel: Record<'BB' | 'MB' | 'BSH' | 'SB', string> = {
    BB: 'Belum Berkembang',
    MB: 'Mulai Berkembang',
    BSH: 'Berkembang Sesuai Harapan',
    SB: 'Sangat Berkembang',
  };

  const showFrontPages = docMode === 'semua' || docMode === 'biodata';
  const showGradePage = docMode === 'semua' || docMode === 'nilai';

  const schoolIdentityRows = [
    { label: 'Nama Sekolah', value: schoolProfile.schoolName || '-' },
    { label: 'NPSN', value: schoolProfile.npsn || '-', mono: true },
    { label: 'NIS/NSS/NDS', value: schoolProfile.nisNssNds || '-', mono: true },
    { label: 'Alamat Sekolah', value: schoolProfile.address || '-' },
    { label: 'Kelurahan / Desa', value: schoolProfile.village || '-' },
    { label: 'Kecamatan', value: schoolProfile.district || '-' },
    { label: 'Kota/Kabupaten', value: schoolProfile.city || '-' },
    { label: 'Provinsi', value: schoolProfile.province || '-' },
    { label: 'Website', value: schoolProfile.website || '-' },
    { label: 'E-mail', value: schoolProfile.email || '-' },
  ];

  return (
    <div className="space-y-4">
      {showPrintButton && (
        <div className="no-print flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Pratinjau Rapor Resmi Kurikulum Merdeka
              </p>
              <p className="text-xs text-slate-600">
                Status Verifikasi:{' '}
                <span
                  className={
                    note?.verifiedByHomeroom
                      ? 'font-semibold text-emerald-700'
                      : 'font-semibold text-amber-700'
                  }
                >
                  {note?.verifiedByHomeroom
                    ? 'Terverifikasi Wali Kelas'
                    : 'Menunggu Verifikasi Wali Kelas'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak / Simpan PDF</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 self-start">
            {(
              [
                { id: 'semua', label: 'Lengkap (Biodata + Nilai)' },
                { id: 'biodata', label: 'Sampul & Biodata (Hal. 1–3)' },
                { id: 'nilai', label: 'Nilai & Capaian Semester' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDocMode(tab.id)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  docMode === tab.id
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showFrontPages && (
        <div className="space-y-4">
          {/* HALAMAN 1: SAMPUL RAPOR */}
          <section
            aria-label="Sampul Rapor Peserta Didik"
            className="print-only-container print-page-break flex min-h-[680px] flex-col items-center justify-between rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center text-slate-900 sm:px-12 sm:py-14"
          >
            <div className="space-y-5 flex flex-col items-center">
              {/* Lambang Pendidikan Nasional / Satuan Pendidikan */}
              <svg
                viewBox="0 0 96 96"
                className="h-20 w-20 text-slate-800"
                aria-hidden="true"
              >
                <path
                  d="M48 8 L82 22 V48 C82 69 66 82 48 89 C30 82 14 69 14 48 V22 Z"
                  fill="#f8fafc"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <circle cx="48" cy="40" r="13" fill="none" stroke="#1d4ed8" strokeWidth="2.5" />
                <path
                  d="M32 62 C38 56 58 56 64 62"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path d="M48 27 V53 M37 40 H59" stroke="#1d4ed8" strokeWidth="2" />
              </svg>

              <div>
                <h2 className="text-lg font-bold tracking-wide text-slate-900 sm:text-xl">
                  {levelFullLabel}
                </h2>
                <p className="mt-1 text-base font-bold tracking-wide text-slate-900 sm:text-lg">
                  {levelShortLabel}
                </p>
                {schoolProfile.schoolName && (
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    {schoolProfile.schoolName}
                  </p>
                )}
              </div>
            </div>

            <div className="w-full max-w-md space-y-6 py-8">
              <div>
                <p className="text-xs font-semibold text-slate-800 sm:text-sm">
                  Nama Peserta Didik
                </p>
                <div className="mt-2 border border-slate-800 px-4 py-2.5">
                  <p className="text-sm font-bold tracking-wide text-slate-900 sm:text-base">
                    {student.name.toUpperCase()}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-800 sm:text-sm">NISN / NIS</p>
                <div className="mt-2 border border-slate-800 px-4 py-2.5">
                  <p className="font-mono text-sm font-bold tabular-nums text-slate-900 sm:text-base">
                    {nisNisnCover}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-bold tracking-wide text-slate-900 sm:text-sm">
                KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH
              </p>
              <p className="text-xs font-bold tracking-wide text-slate-900 sm:text-sm">
                REPUBLIK INDONESIA
              </p>
            </div>
          </section>

          {/* HALAMAN 2: IDENTITAS SEKOLAH */}
          <section
            aria-label="Identitas Sekolah Rapor"
            className="print-only-container print-page-break rounded-2xl border border-slate-200 bg-white px-6 py-8 text-slate-900 sm:px-12 sm:py-12"
          >
            <div className="text-center">
              <h2 className="text-base font-bold tracking-wide text-slate-900 sm:text-lg">
                {levelFullLabel}
              </h2>
              <p className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base">
                {levelShortLabel}
              </p>
            </div>

            <div className="mx-auto mt-8 max-w-xl overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <tbody>
                  {schoolIdentityRows.map((row) => (
                    <tr key={row.label} className="align-top">
                      <td className="w-44 py-2 font-medium text-slate-800">{row.label}</td>
                      <td className="w-5 py-2 text-center font-medium text-slate-800">:</td>
                      <td
                        className={`py-2 text-slate-900 ${
                          row.mono ? 'font-mono tabular-nums' : ''
                        }`}
                      >
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* HALAMAN 3: IDENTITAS PESERTA DIDIK (17 BUTIR) */}
          <section
            aria-label="Identitas Peserta Didik 17 Butir"
            className={`print-only-container ${
              showGradePage ? 'print-page-break' : ''
            } rounded-2xl border border-slate-200 bg-white px-5 py-7 text-slate-900 sm:px-10 sm:py-10`}
          >
            <h2 className="text-center text-base font-bold tracking-wide text-slate-900 sm:text-lg">
              IDENTITAS PESERTA DIDIK
            </h2>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-xs sm:text-[13px]">
                <tbody>
                  <tr className="align-top">
                    <td className="w-7 py-1 text-slate-800 tabular-nums">1.</td>
                    <td className="w-56 py-1 text-slate-800">Nama Lengkap Peserta Didik</td>
                    <td className="w-4 py-1 text-center">:</td>
                    <td className="py-1 font-semibold text-slate-900">
                      {student.name.toUpperCase()}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">2.</td>
                    <td className="py-1 text-slate-800">Nomor Induk/NISN</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 font-mono tabular-nums text-slate-900">
                      {indukNisnBiodata}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">3.</td>
                    <td className="py-1 text-slate-800">Tempat ,Tanggal Lahir</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{ttlDisplay}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">4.</td>
                    <td className="py-1 text-slate-800">Jenis Kelamin</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{genderDisplay}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">5.</td>
                    <td className="py-1 text-slate-800">Agama</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.religion || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">6.</td>
                    <td className="py-1 text-slate-800">Status dalam Keluarga</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.familyStatus || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">7.</td>
                    <td className="py-1 text-slate-800">Anak ke</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 font-mono tabular-nums text-slate-900">
                      {bio.childOrder || '-'}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">8.</td>
                    <td className="py-1 text-slate-800">Alamat Peserta Didik</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.address || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">9.</td>
                    <td className="py-1 text-slate-800">Nomor Telepon Rumah</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 font-mono tabular-nums text-slate-900">
                      {bio.phone || '-'}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">10.</td>
                    <td className="py-1 text-slate-800">Sekolah Asal</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.previousSchool || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">11.</td>
                    <td className="py-1 text-slate-800">Diterima di sekolah ini</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1" />
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 pl-4 text-slate-800">Di kelas</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">
                      {bio.acceptedGrade || studentClass?.name || '-'}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 pl-4 text-slate-800">Pada tanggal</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{acceptedDateFormatted || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">12.</td>
                    <td className="py-1 text-slate-800">Nama Orang Tua</td>
                    <td />
                    <td />
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 pl-2 text-slate-800">a. Ayah</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.fatherName || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 pl-2 text-slate-800">b. Ibu</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.motherName || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">13.</td>
                    <td className="py-1 text-slate-800">Alamat Orang Tua</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.parentAddress || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 text-slate-800">Nomor Telepon Rumah</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 font-mono tabular-nums text-slate-900">
                      {bio.parentPhone || '-'}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">14.</td>
                    <td className="py-1 text-slate-800">Pekerjaan Orang Tua :</td>
                    <td />
                    <td />
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 pl-2 text-slate-800">a. Ayah</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.fatherOccupation || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 pl-2 text-slate-800">b. Ibu</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.motherOccupation || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">15.</td>
                    <td className="py-1 text-slate-800">Nama Wali Siswa</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.guardianName || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">16.</td>
                    <td className="py-1 text-slate-800">Alamat Wali Peserta Didik</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.guardianAddress || '-'}</td>
                  </tr>
                  <tr className="align-top">
                    <td />
                    <td className="py-1 text-slate-800">Nomor Telepon Rumah</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 font-mono tabular-nums text-slate-900">
                      {bio.guardianPhone || '-'}
                    </td>
                  </tr>
                  <tr className="align-top">
                    <td className="py-1 text-slate-800 tabular-nums">17.</td>
                    <td className="py-1 text-slate-800">Pekerjaan Wali Peserta Didik</td>
                    <td className="py-1 text-center">:</td>
                    <td className="py-1 text-slate-900">{bio.guardianOccupation || '-'}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Kotak Pas Foto 3x4 & Tanda Tangan Kepala Sekolah */}
            <div className="mt-8 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end sm:pl-28">
              <div className="flex h-32 w-24 flex-col items-center justify-center border border-slate-300 bg-slate-100 text-slate-500">
                <User className="h-10 w-10 text-slate-400" aria-hidden="true" />
                <span className="mt-1 text-[10px] font-medium">Foto 3 × 4</span>
              </div>

              <div className="text-xs sm:text-[13px] min-w-[230px]">
                <p className="text-slate-900">
                  {citySignaturePrefix}, {acceptedDateFormatted || new Date().toLocaleDateString('id-ID')}
                </p>
                <p className="text-slate-900">Kepala Sekolah</p>
                <div className="mt-14">
                  <p className="font-bold text-slate-900">{principalDisplayName}</p>
                  <p className="font-mono text-xs font-semibold tabular-nums text-slate-800">
                    NIP. {principalDisplayNip}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* HALAMAN NILAI & CAPAIAN SEMESTER */}
      {showGradePage && (
        <div className="print-only-container rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 text-slate-900">
          {/* Kop Rapor */}
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <p className="text-xs font-semibold tracking-wider text-slate-600">
              DINAS PENDIDIKAN · KURIKULUM MERDEKA
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              LAPORAN HASIL BELAJAR (e-RAPOR KURIKULUM MERDEKA)
            </h2>
            <p className="text-sm font-medium text-slate-700">
              {schoolProfile.schoolName
                ? `${schoolProfile.schoolName} (${schoolProfile.educationLevel})`
                : 'SATUAN PENDIDIKAN SMA / SMK / MA'}
            </p>
          </div>

          {/* Identitas Ringkas Peserta Didik */}
          <div className="mt-5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 sm:gap-x-8 sm:text-sm">
            <div className="flex justify-between border-b border-slate-100 py-1.5">
              <span className="text-slate-600">Nama Peserta Didik</span>
              <span className="font-semibold text-slate-900">{student.name}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1.5">
              <span className="text-slate-600">Kelas / Fase</span>
              <span className="font-semibold text-slate-900">
                {studentClass?.name ?? '-'} / Fase {activeYear?.phase ?? '-'}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1.5">
              <span className="text-slate-600">NISN / NIS</span>
              <span className="font-mono font-medium tabular-nums text-slate-900">
                {nisNisnCover}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1.5">
              <span className="text-slate-600">Semester / Tahun Ajaran</span>
              <span className="font-semibold text-slate-900">
                {activeYear ? `${activeYear.semester} · ${activeYear.yearLabel}` : '-'}
              </span>
            </div>
          </div>

          {/* A. Nilai Akademik */}
          <div className="mt-6">
            <h3 className="text-sm font-bold text-slate-900">
              A. Nilai Akademik & Capaian Kompetensi
            </h3>
            <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2.5 font-semibold w-10">No</th>
                    <th className="px-3 py-2.5 font-semibold min-w-[140px]">Mata Pelajaran</th>
                    <th className="px-3 py-2.5 font-semibold text-right w-20">Nilai Akhir</th>
                    <th className="px-3 py-2.5 font-semibold min-w-[260px]">Capaian Kompetensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {classSubjects.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-xs text-slate-500">
                        Belum ada mata pelajaran terdaftar untuk kelas ini.
                      </td>
                    </tr>
                  ) : (
                    classSubjects.map((subj, idx) => {
                      const subjTps = tps.filter((t) => t.subjectId === subj.id);
                      const gradeRec = grades.find(
                        (g) => g.studentId === student.id && g.subjectId === subj.id
                      );
                      const computed = computeSubjectGrade(
                        student.name,
                        subj.name,
                        subjTps,
                        assignments.filter((a) => a.subjectId === subj.id),
                        submissions,
                        quizzes.filter((q) => q.subjectId === subj.id),
                        quizAttempts,
                        gradeRec,
                        weights,
                        student.id
                      );
                      const finalDesc = gradeRec?.customDescription?.trim() || computed.autoDescription;

                      return (
                        <tr key={subj.id}>
                          <td className="px-3 py-2.5 align-top tabular-nums text-slate-600">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5 align-top">
                            <div className="font-semibold text-slate-900">{subj.name}</div>
                            <div className="text-[11px] text-slate-500">KKTP: {subj.kktp}</div>
                          </td>
                          <td className="px-3 py-2.5 align-top text-right font-mono font-bold tabular-nums text-slate-900">
                            {computed.finalScore}
                          </td>
                          <td className="px-3 py-2.5 align-top text-xs leading-relaxed text-slate-700">
                            {finalDesc}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* B. Capaian Projek Penguatan Profil Pelajar Pancasila (P5) */}
          <div className="mt-6">
            <h3 className="text-sm font-bold text-slate-900">
              B. Projek Penguatan Profil Pelajar Pancasila (P5)
            </h3>
            <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-semibold">Judul Projek & Dimensi</th>
                    <th className="px-3 py-2 font-semibold w-44">Capaian</th>
                    <th className="px-3 py-2 font-semibold">Catatan Proses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {studentP5.length > 0 ? (
                    studentP5.map((p5) => (
                      <tr key={p5.id}>
                        <td className="px-3 py-2.5 align-top">
                          <div className="font-semibold text-slate-900">{p5.projectTitle}</div>
                          <div className="text-xs text-slate-600">Dimensi: {p5.dimension}</div>
                        </td>
                        <td className="px-3 py-2.5 align-top font-medium text-blue-800">
                          {p5.rating} — {ratingLabel[p5.rating]}
                        </td>
                        <td className="px-3 py-2.5 align-top text-xs text-slate-700">{p5.note}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-xs text-slate-500">
                        Penilaian P5 semester ini belum diinput oleh Wali Kelas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* C. Ekstrakurikuler & Ketidakhadiran */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">C. Kegiatan Ekstrakurikuler</h3>
              <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700">
                    <tr className="border-b border-slate-200">
                      <th className="px-3 py-2 font-semibold">Kegiatan</th>
                      <th className="px-3 py-2 font-semibold">Predikat</th>
                      <th className="px-3 py-2 font-semibold">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {studentEkskul.length > 0 ? (
                      studentEkskul.map((ek) => (
                        <tr key={ek.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">{ek.activityName}</td>
                          <td className="px-3 py-2 font-semibold text-emerald-700">{ek.predicate}</td>
                          <td className="px-3 py-2 text-slate-600">{ek.description}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="px-3 py-3 text-center text-slate-500">
                          Belum ada data ekstrakurikuler.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900">D. Ketidakhadiran</h3>
              <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="px-3 py-2 text-slate-700">Sakit (S)</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {attStats.S} hari
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-slate-700">Izin (I)</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {attStats.I} hari
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-slate-700">Tanpa Keterangan / Alpa (A)</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {attStats.A} hari
                      </td>
                    </tr>
                    <tr className="bg-slate-50">
                      <td className="px-3 py-2 font-medium text-slate-900">Persentase Kehadiran</td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-700">
                        {attStats.total > 0 ? `${attStats.presentRate}%` : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* E. Catatan Wali Kelas */}
          <div className="mt-6">
            <h3 className="text-sm font-bold text-slate-900">E. Catatan Wali Kelas</h3>
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
              {note?.homeroomNote ||
                'Peserta didik mengikuti proses pembelajaran dengan baik dan diharapkan terus menjaga konsistensi belajar.'}
            </div>
          </div>

          {/* Tanda Tangan */}
          <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 text-xs sm:grid-cols-3">
            <div className="text-center sm:text-left">
              <p className="text-slate-600">Mengetahui,</p>
              <p className="font-semibold text-slate-900">Orang Tua / Wali</p>
              <div className="mt-12 border-b border-slate-400 w-40 mx-auto sm:mx-0" />
              <p className="mt-1 text-slate-500">Tanda tangan & nama terang</p>
            </div>
            <div className="text-center">
              <p className="text-slate-600">Mengetahui,</p>
              <p className="font-semibold text-slate-900">Kepala Sekolah</p>
              <p className="mt-12 font-semibold text-slate-900 underline">
                {principalDisplayName}
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                NIP. {principalDisplayNip}
              </p>
            </div>
            <div className="text-center sm:text-right">
              <p className="text-slate-600">Tanggal Cetak: {new Date().toLocaleDateString('id-ID')}</p>
              <p className="font-semibold text-slate-900">Wali Kelas {studentClass?.name ?? ''}</p>
              <p className="mt-12 font-semibold text-slate-900 underline">
                {homeroomTeacher?.name ?? '________________________'}
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                NIP. {homeroomTeacher?.identifier ?? '-'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
