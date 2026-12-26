import {
  AcademicUser,
  AttendanceRecord,
  GradeWeightConfig,
  LearningObjectiveTP,
  LmsAssignment,
  LmsMaterial,
  LmsQuiz,
  LmsSubmission,
  QuizAttempt,
  SchoolClass,
  SchoolProfile,
  StudentGradeRecord,
  Subject,
} from '../types/academic';
import { calculateAttendanceStats, computeSubjectGrade } from './academicLogic';

export function isSafeHttpsUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractSpreadsheetIdFromUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,})/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) return trimmed;
  return '';
}

export function buildDriveResourceType(mimeType: string): LmsMaterial['resourceType'] {
  const lower = mimeType.toLowerCase();
  if (lower === 'application/pdf') return 'Dokumen PDF';
  if (lower.startsWith('video/')) return 'Video';
  if (
    lower.includes('presentation') ||
    lower.includes('document') ||
    lower.includes('spreadsheet') ||
    lower.includes('folder')
  ) {
    return 'Tautan';
  }
  return 'Tautan';
}

export function buildStudentsExportRows(
  users: AcademicUser[],
  classes: SchoolClass[]
): (string | number)[][] {
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const header: (string | number)[] = [
    'Nama Lengkap',
    'NISN',
    'NIS',
    'Nama Panggilan',
    'Kelas',
    'Jenis Kelamin',
    'Tempat Lahir',
    'Tanggal Lahir',
    'Agama',
    'Status Keluarga',
    'Anak Ke',
    'Alamat Siswa',
    'No HP Siswa',
    'Sekolah Asal',
    'Diterima di Kelas',
    'Tanggal Diterima',
    'Nama Ayah',
    'Nama Ibu',
    'Alamat Orang Tua',
    'No HP Orang Tua',
    'Pekerjaan Ayah',
    'Pekerjaan Ibu',
    'Nama Wali',
    'Alamat Wali',
    'No HP Wali',
    'Pekerjaan Wali',
  ];

  const rows = users
    .filter((u) => u.roleId === 'siswa')
    .sort((a, b) => {
      const clsA = classMap.get(a.classId ?? '') ?? '';
      const clsB = classMap.get(b.classId ?? '') ?? '';
      if (clsA !== clsB) return clsA.localeCompare(clsB);
      return a.name.localeCompare(b.name);
    })
    .map((u) => {
      const bio = u.studentBiodata ?? {};
      return [
        u.name,
        u.identifier,
        bio.nis ?? '',
        u.nickname ?? '',
        classMap.get(u.classId ?? '') ?? '',
        u.gender ?? '',
        bio.birthPlace ?? '',
        bio.birthDate ?? '',
        bio.religion ?? '',
        bio.familyStatus ?? '',
        bio.childOrder ?? '',
        bio.address ?? '',
        bio.phone ?? '',
        bio.previousSchool ?? '',
        bio.acceptedGrade ?? '',
        bio.acceptedDate ?? '',
        bio.fatherName ?? '',
        bio.motherName ?? '',
        bio.parentAddress ?? '',
        bio.parentPhone ?? '',
        bio.fatherOccupation ?? '',
        bio.motherOccupation ?? '',
        bio.guardianName ?? '',
        bio.guardianAddress ?? '',
        bio.guardianPhone ?? '',
        bio.guardianOccupation ?? '',
      ];
    });

  return [header, ...rows];
}

export function buildAttendanceExportRows(
  attendances: AttendanceRecord[],
  users: AcademicUser[],
  classes: SchoolClass[],
  subjects: Subject[]
): { detailRows: (string | number)[][]; summaryRows: (string | number)[][] } {
  const userMap = new Map(users.map((u) => [u.id, u]));
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  const detailHeader: (string | number)[] = [
    'Tanggal',
    'Kelas',
    'Mata Pelajaran',
    'Nama Siswa',
    'NISN',
    'Status (H/S/I/A)',
    'Catatan',
    'Dicatat Oleh',
  ];

  const detailRows: (string | number)[][] = [
    detailHeader,
    ...[...attendances]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((rec) => {
        const student = userMap.get(rec.studentId);
        const recorder = userMap.get(rec.recordedBy);
        return [
          rec.date,
          classMap.get(rec.classId) ?? '',
          rec.subjectId ? subjectMap.get(rec.subjectId) ?? '' : 'Umum',
          student?.name ?? rec.studentId,
          student?.identifier ?? '',
          rec.status,
          rec.note ?? '',
          recorder?.name ?? rec.recordedBy,
        ];
      }),
  ];

  const summaryHeader: (string | number)[] = [
    'Nama Siswa',
    'NISN',
    'Kelas',
    'Hadir (H)',
    'Sakit (S)',
    'Izin (I)',
    'Alpa (A)',
    'Total Pertemuan',
    'Persentase Hadir (%)',
  ];

  const summaryRows: (string | number)[][] = [
    summaryHeader,
    ...users
      .filter((u) => u.roleId === 'siswa')
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((student) => {
        const stats = calculateAttendanceStats(attendances, student.id);
        return [
          student.name,
          student.identifier,
          classMap.get(student.classId ?? '') ?? '',
          stats.H,
          stats.S,
          stats.I,
          stats.A,
          stats.total,
          stats.presentRate,
        ];
      }),
  ];

  return { detailRows, summaryRows };
}

export function buildLegerExportRows(params: {
  users: AcademicUser[];
  classes: SchoolClass[];
  subjects: Subject[];
  tps: LearningObjectiveTP[];
  grades: StudentGradeRecord[];
  assignments: LmsAssignment[];
  submissions: LmsSubmission[];
  quizzes: LmsQuiz[];
  quizAttempts: QuizAttempt[];
  weights: GradeWeightConfig;
  classId?: string;
}): (string | number)[][] {
  const {
    users,
    classes,
    subjects,
    tps,
    grades,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    weights,
    classId,
  } = params;
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const filteredSubjects = classId
    ? subjects.filter((s) => s.classIds.length === 0 || s.classIds.includes(classId))
    : subjects;
  const filteredStudents = users
    .filter((u) => u.roleId === 'siswa' && (!classId || u.classId === classId))
    .sort((a, b) => a.name.localeCompare(b.name));

  const header: (string | number)[] = [
    'Nama Siswa',
    'NISN',
    'Kelas',
    ...filteredSubjects.map((s) => `${s.code} - ${s.name}`),
    'Rata-Rata',
  ];

  const rows: (string | number)[][] = filteredStudents.map((student) => {
    const scores = filteredSubjects.map((subject) => {
      const record = grades.find(
        (g) => g.studentId === student.id && g.subjectId === subject.id
      );
      const subjectTps = tps.filter((tp) => tp.subjectId === subject.id);
      const subjectAssignments = assignments.filter(
        (a) => a.subjectId === subject.id && a.classId === student.classId
      );
      const subjectQuizzes = quizzes.filter(
        (q) => q.subjectId === subject.id && q.classId === student.classId
      );
      const computed = computeSubjectGrade(
        student.name,
        subject.name,
        subjectTps,
        subjectAssignments,
        submissions,
        subjectQuizzes,
        quizAttempts,
        record,
        weights,
        student.id
      );
      return computed.finalScore;
    });

    const avg =
      scores.length > 0
        ? Math.round((scores.reduce((sum, v) => sum + v, 0) / scores.length) * 100) / 100
        : 0;

    return [
      student.name,
      student.identifier,
      classMap.get(student.classId ?? '') ?? '',
      ...scores,
      avg,
    ];
  });

  return [header, ...rows];
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReportArchiveHtml(params: {
  schoolProfile: SchoolProfile;
  student: AcademicUser;
  className: string;
  academicYearLabel: string;
  subjectRows: { name: string; score: number; predicate: string; description: string }[];
  attendance: { H: number; S: number; I: number; A: number; percentage: number };
  homeroomNote: string;
  decision: string;
}): string {
  const {
    schoolProfile,
    student,
    className,
    academicYearLabel,
    subjectRows,
    attendance,
    homeroomNote,
    decision,
  } = params;

  const rowsHtml = subjectRows
    .map(
      (r, idx) => `<tr>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(r.name)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;font-weight:bold;">${r.score}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(r.predicate)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;font-size:11px;">${escapeHtml(r.description)}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Arsip e-Rapor - ${escapeHtml(student.name)}</title>
</head>
<body style="font-family:Arial,sans-serif;color:#0f172a;max-width:820px;margin:24px auto;padding:16px;">
  <h2 style="margin:0;text-align:center;">${escapeHtml(schoolProfile.schoolName || 'SIAKAD Merdeka')}</h2>
  <p style="margin:4px 0 16px;text-align:center;font-size:12px;color:#475569;">
    Arsip Hasil Belajar (e-Rapor) · ${escapeHtml(academicYearLabel || 'Kurikulum Merdeka')}
  </p>
  <table style="width:100%;font-size:13px;margin-bottom:16px;">
    <tr>
      <td><strong>Nama Siswa:</strong> ${escapeHtml(student.name)}</td>
      <td><strong>Kelas:</strong> ${escapeHtml(className)}</td>
    </tr>
    <tr>
      <td><strong>NISN:</strong> ${escapeHtml(student.identifier)}</td>
      <td><strong>NIS:</strong> ${escapeHtml(student.studentBiodata?.nis ?? '-')}</td>
    </tr>
  </table>
  <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
    <thead>
      <tr style="background:#f1f5f9;">
        <th style="border:1px solid #cbd5e1;padding:6px;">No</th>
        <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Mata Pelajaran</th>
        <th style="border:1px solid #cbd5e1;padding:6px;">Nilai</th>
        <th style="border:1px solid #cbd5e1;padding:6px;">Status</th>
        <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Capaian Kompetensi</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <p style="font-size:12px;">
    <strong>Kehadiran:</strong> Hadir ${attendance.H}, Sakit ${attendance.S}, Izin ${attendance.I}, Alpa ${attendance.A} (${attendance.percentage}%)
  </p>
  <p style="font-size:12px;"><strong>Catatan Wali Kelas:</strong> ${escapeHtml(homeroomNote || '-')}</p>
  <p style="font-size:12px;"><strong>Keputusan:</strong> ${escapeHtml(decision)}</p>
  <p style="margin-top:24px;font-size:11px;color:#64748b;">
    Diarsipkan dari SIAKAD Merdeka pada ${escapeHtml(new Date().toLocaleDateString('id-ID'))}
  </p>
</body>
</html>`;
}
