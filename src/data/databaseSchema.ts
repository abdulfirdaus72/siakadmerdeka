export interface TableColumnDoc {
  name: string;
  type: string;
  key?: 'PK' | 'FK' | 'UQ';
  references?: string;
  note: string;
}

export interface TableSchemaDoc {
  name: string;
  module: 'Core & RBAC' | 'LMS' | 'Presensi' | 'e-Rapor Kurikulum Merdeka';
  summary: string;
  columns: TableColumnDoc[];
}

export const DATABASE_TABLES: TableSchemaDoc[] = [
  {
    name: 'roles',
    module: 'Core & RBAC',
    summary: 'Master 6 peran pengguna RBAC (Admin, Kepsek, Guru, Wali Kelas, Siswa, Orang Tua).',
    columns: [
      { name: 'id', type: 'SERIAL', key: 'PK', note: 'Primary key role' },
      { name: 'code', type: 'VARCHAR(32)', key: 'UQ', note: 'admin | kepsek | guru | walikelas | siswa | ortu' },
      { name: 'name', type: 'VARCHAR(80)', note: 'Nama peran lengkap' },
      { name: 'permissions_json', type: 'JSONB', note: 'Matriks izin akses per modul' },
    ],
  },
  {
    name: 'users',
    module: 'Core & RBAC',
    summary: 'Akun terpadu seluruh sivitas akademika dan orang tua.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key user' },
      { name: 'role_id', type: 'INT', key: 'FK', references: 'roles(id)', note: 'Relasi ke tabel roles' },
      { name: 'full_name', type: 'VARCHAR(120)', note: 'Nama lengkap dengan gelar jika guru' },
      { name: 'identity_number', type: 'VARCHAR(30)', key: 'UQ', note: 'NIP / NISN / NIK' },
      { name: 'email', type: 'VARCHAR(120)', key: 'UQ', note: 'Email login SSO/akun' },
      { name: 'password_hash', type: 'TEXT', note: 'Argon2id/bcrypt hash' },
      { name: 'is_active', type: 'BOOLEAN', note: 'Status aktif akun' },
      { name: 'created_at', type: 'TIMESTAMPTZ', note: 'Waktu registrasi' },
    ],
  },
  {
    name: 'academic_years',
    module: 'Core & RBAC',
    summary: 'Tahun ajaran dan semester aktif Kurikulum Merdeka (Fase E/F).',
    columns: [
      { name: 'id', type: 'SERIAL', key: 'PK', note: 'Primary key tahun ajaran' },
      { name: 'year_label', type: 'VARCHAR(20)', note: 'Contoh: 2026/2027' },
      { name: 'semester', type: 'VARCHAR(10)', note: 'Ganjil atau Genap' },
      { name: 'phase', type: 'CHAR(1)', note: 'Fase Kurikulum Merdeka (E / F)' },
      { name: 'is_active', type: 'BOOLEAN', note: 'Penanda tahun ajaran berjalan' },
    ],
  },
  {
    name: 'classes',
    module: 'Core & RBAC',
    summary: 'Rombongan belajar (rombel) beserta wali kelas penanggung jawab.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key kelas' },
      { name: 'academic_year_id', type: 'INT', key: 'FK', references: 'academic_years(id)', note: 'Tahun ajaran terkait' },
      { name: 'homeroom_teacher_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Wali kelas' },
      { name: 'name', type: 'VARCHAR(30)', note: 'Contoh: XI-IPA-1, XI-TKJ-1' },
      { name: 'grade_level', type: 'SMALLINT', note: 'Tingkat 10, 11, atau 12' },
    ],
  },
  {
    name: 'subjects',
    module: 'Core & RBAC',
    summary: 'Mata pelajaran, guru pengampu, dan ambang KKTP.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key mata pelajaran' },
      { name: 'code', type: 'VARCHAR(20)', key: 'UQ', note: 'Kode mapel (MAT-F11)' },
      { name: 'name', type: 'VARCHAR(100)', note: 'Nama mata pelajaran' },
      { name: 'teacher_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Guru pengampu' },
      { name: 'kktp_threshold', type: 'SMALLINT', note: 'Kriteria ketercapaian TP (default 75)' },
    ],
  },
  {
    name: 'student_parents',
    module: 'Core & RBAC',
    summary: 'Relasi many-to-many antara akun siswa dan akun orang tua/wali murid.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key relasi' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Referensi user siswa' },
      { name: 'parent_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Referensi user orang tua' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas siswa aktif' },
      { name: 'relationship', type: 'VARCHAR(30)', note: 'Ayah / Ibu / Wali' },
    ],
  },
  {
    name: 'learning_objectives_tp',
    module: 'e-Rapor Kurikulum Merdeka',
    summary: 'Tujuan Pembelajaran (TP) Kurikulum Merdeka per mapel yang menjadi jangkar LMS & e-Rapor.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key TP' },
      { name: 'subject_id', type: 'UUID', key: 'FK', references: 'subjects(id)', note: 'Mapel induk' },
      { name: 'code', type: 'VARCHAR(16)', note: 'Kode singkat (TP.1, TP.2)' },
      { name: 'description', type: 'TEXT', note: 'Rumusan kompetensi TP untuk deskripsi rapor' },
    ],
  },
  {
    name: 'lms_materials',
    module: 'LMS',
    summary: 'Materi pembelajaran (teks, PDF, tautan, video) yang dipublikasikan guru ke kelas.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key materi' },
      { name: 'subject_id', type: 'UUID', key: 'FK', references: 'subjects(id)', note: 'Mapel terkait' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas tujuan' },
      { name: 'tp_id', type: 'UUID', key: 'FK', references: 'learning_objectives_tp(id)', note: 'Pemetaan TP' },
      { name: 'teacher_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Pembuat materi' },
      { name: 'title', type: 'VARCHAR(180)', note: 'Judul materi' },
      { name: 'resource_type', type: 'VARCHAR(24)', note: 'Teks | Tautan | PDF | Video' },
      { name: 'resource_url', type: 'TEXT', note: 'URL lampiran atau video' },
      { name: 'published_at', type: 'TIMESTAMPTZ', note: 'Waktu publikasi' },
    ],
  },
  {
    name: 'lms_assignments',
    module: 'LMS',
    summary: 'Penugasan formatif dengan tenggat waktu dan bobot TP.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key tugas' },
      { name: 'subject_id', type: 'UUID', key: 'FK', references: 'subjects(id)', note: 'Mapel terkait' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas sasaran' },
      { name: 'tp_id', type: 'UUID', key: 'FK', references: 'learning_objectives_tp(id)', note: 'TP terkait untuk sinkronisasi nilai' },
      { name: 'teacher_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Guru pemberi tugas' },
      { name: 'title', type: 'VARCHAR(180)', note: 'Judul tugas' },
      { name: 'deadline', type: 'TIMESTAMPTZ', note: 'Batas waktu pengumpulan' },
      { name: 'max_score', type: 'SMALLINT', note: 'Skor maksimal (default 100)' },
    ],
  },
  {
    name: 'lms_submissions',
    module: 'LMS',
    summary: 'Pengumpulan tugas siswa beserta status ketepatan waktu dan penilaian guru.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key pengumpulan' },
      { name: 'assignment_id', type: 'UUID', key: 'FK', references: 'lms_assignments(id)', note: 'Tugas terkait' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Siswa pengumpul' },
      { name: 'answer_text', type: 'TEXT', note: 'Isian jawaban siswa' },
      { name: 'attachment_url', type: 'TEXT', note: 'Berkas lampiran' },
      { name: 'status', type: 'VARCHAR(24)', note: 'Terkumpul | Terlambat | Dinilai' },
      { name: 'score', type: 'NUMERIC(5,2)', note: 'Nilai dari guru' },
      { name: 'submitted_at', type: 'TIMESTAMPTZ', note: 'Waktu kirim' },
    ],
  },
  {
    name: 'lms_quizzes',
    module: 'LMS',
    summary: 'Kuis / ujian online pilihan ganda dengan timer dan penilaian otomatis.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key kuis' },
      { name: 'subject_id', type: 'UUID', key: 'FK', references: 'subjects(id)', note: 'Mapel terkait' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas sasaran' },
      { name: 'tp_id', type: 'UUID', key: 'FK', references: 'learning_objectives_tp(id)', note: 'TP terkait' },
      { name: 'title', type: 'VARCHAR(180)', note: 'Judul kuis/ujian' },
      { name: 'duration_minutes', type: 'SMALLINT', note: 'Durasi timer menit' },
      { name: 'questions_json', type: 'JSONB', note: 'Daftar butir soal & kunci jawaban' },
      { name: 'auto_score_result', type: 'JSONB', note: 'Log percobaan & skor otomatis per siswa' },
    ],
  },
  {
    name: 'attendances',
    module: 'Presensi',
    summary: 'Catatan kehadiran harian/per mapel (Hadir, Sakit, Izin, Alpa).',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key presensi' },
      { name: 'attendance_date', type: 'DATE', note: 'Tanggal pertemuan' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas' },
      { name: 'subject_id', type: 'UUID', key: 'FK', references: 'subjects(id)', note: 'Mapel (opsional jika harian)' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Siswa' },
      { name: 'status', type: 'CHAR(1)', note: 'H (Hadir), S (Sakit), I (Izin), A (Alpa)' },
      { name: 'recorded_by', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Guru pencatat' },
    ],
  },
  {
    name: 'parent_notifications',
    module: 'Presensi',
    summary: 'Log notifikasi otomatis ke Orang Tua saat siswa tercatat S/I/A.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key notifikasi' },
      { name: 'parent_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Orang tua penerima' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Siswa terkait' },
      { name: 'attendance_id', type: 'UUID', key: 'FK', references: 'attendances(id)', note: 'Pemicu catatan absen' },
      { name: 'message', type: 'TEXT', note: 'Pesan pemberitahuan ketidakhadiran' },
      { name: 'is_read', type: 'BOOLEAN', note: 'Status dibaca orang tua' },
      { name: 'created_at', type: 'TIMESTAMPTZ', note: 'Waktu notifikasi dibuat' },
    ],
  },
  {
    name: 'grades',
    module: 'e-Rapor Kurikulum Merdeka',
    summary: 'Rekap nilai akhir mapel hasil agregasi TP (Tugas + Kuis LMS + SAS) dan deskripsi capaian.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key nilai' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Siswa' },
      { name: 'subject_id', type: 'UUID', key: 'FK', references: 'subjects(id)', note: 'Mata pelajaran' },
      { name: 'academic_year_id', type: 'INT', key: 'FK', references: 'academic_years(id)', note: 'Semester' },
      { name: 'formative_avg', type: 'NUMERIC(5,2)', note: 'Rata-rata tugas LMS' },
      { name: 'quiz_avg', type: 'NUMERIC(5,2)', note: 'Rata-rata kuis LMS' },
      { name: 'sas_score', type: 'NUMERIC(5,2)', note: 'Nilai Sumatif Akhir Semester' },
      { name: 'final_score', type: 'NUMERIC(5,2)', note: 'Nilai Akhir terbobot (NA)' },
      { name: 'competency_description', type: 'TEXT', note: 'Deskripsi capaian kompetensi (auto-draft & editable)' },
    ],
  },
  {
    name: 'p5_assessments',
    module: 'e-Rapor Kurikulum Merdeka',
    summary: 'Penilaian Projek Penguatan Profil Pelajar Pancasila (dimensi & predikat BB/MB/BSH/SB).',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key penilaian P5' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Siswa' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas' },
      { name: 'project_title', type: 'VARCHAR(180)', note: 'Tema / judul projek P5' },
      { name: 'dimension', type: 'VARCHAR(100)', note: 'Dimensi Profil Pelajar Pancasila' },
      { name: 'rating', type: 'VARCHAR(4)', note: 'BB | MB | BSH | SB' },
      { name: 'process_note', type: 'TEXT', note: 'Catatan perkembangan projek' },
    ],
  },
  {
    name: 'extracurriculars',
    module: 'e-Rapor Kurikulum Merdeka',
    summary: 'Nilai dan deskripsi keikutsertaan kegiatan ekstrakurikuler siswa.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key ekskul' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Siswa' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas' },
      { name: 'activity_name', type: 'VARCHAR(100)', note: 'Nama ekstrakurikuler' },
      { name: 'predicate', type: 'VARCHAR(24)', note: 'Sangat Baik | Baik | Cukup' },
      { name: 'description', type: 'TEXT', note: 'Catatan capaian ekskul' },
    ],
  },
  {
    name: 'report_cards',
    module: 'e-Rapor Kurikulum Merdeka',
    summary: 'Header rapor resmi per siswa/semester, catatan wali kelas, status verifikasi & keputusan kenaikan.',
    columns: [
      { name: 'id', type: 'UUID', key: 'PK', note: 'Primary key rapor' },
      { name: 'student_id', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Siswa' },
      { name: 'class_id', type: 'UUID', key: 'FK', references: 'classes(id)', note: 'Kelas' },
      { name: 'academic_year_id', type: 'INT', key: 'FK', references: 'academic_years(id)', note: 'Tahun ajaran & semester' },
      { name: 'homeroom_note', type: 'TEXT', note: 'Catatan sikap & motivasi wali kelas' },
      { name: 'decision', type: 'VARCHAR(50)', note: 'Naik Kelas / Lulus / Proses' },
      { name: 'verified_by', type: 'UUID', key: 'FK', references: 'users(id)', note: 'Wali kelas pemverifikasi' },
      { name: 'verified_at', type: 'TIMESTAMPTZ', note: 'Tanggal pengesahan rapor' },
    ],
  },
];

export const FULL_SQL_DDL = `-- ============================================================================
-- SIAKAD MERDEKA (LMS, PRESENSI & E-RAPOR KURIKULUM MERDEKA)
-- Target Engine: PostgreSQL 15+ (Kompatibel MySQL 8 dengan penyesuaian UUID/JSONB)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. CORE & RBAC
CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) UNIQUE NOT NULL, -- admin, kepsek, guru, walikelas, siswa, ortu
  name VARCHAR(80) NOT NULL,
  permissions_json JSONB NOT NULL DEFAULT '{}'
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id INT NOT NULL REFERENCES roles(id),
  full_name VARCHAR(120) NOT NULL,
  identity_number VARCHAR(30) UNIQUE NOT NULL, -- NIP / NISN / NIK
  email VARCHAR(120) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE academic_years (
  id SERIAL PRIMARY KEY,
  year_label VARCHAR(20) NOT NULL, -- e.g. 2026/2027
  semester VARCHAR(10) NOT NULL CHECK (semester IN ('Ganjil', 'Genap')),
  phase CHAR(1) NOT NULL CHECK (phase IN ('E', 'F')),
  is_active BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id INT NOT NULL REFERENCES academic_years(id),
  homeroom_teacher_id UUID NOT NULL REFERENCES users(id),
  name VARCHAR(30) NOT NULL, -- e.g. XI-IPA-1, XI-TKJ-1
  grade_level SMALLINT NOT NULL CHECK (grade_level IN (10, 11, 12))
);

CREATE TABLE subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  teacher_id UUID NOT NULL REFERENCES users(id),
  kktp_threshold SMALLINT NOT NULL DEFAULT 75
);

CREATE TABLE student_parents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES classes(id),
  relationship VARCHAR(30) NOT NULL DEFAULT 'Orang Tua',
  UNIQUE (student_id, parent_id)
);

-- 2. TUJUAN PEMBELAJARAN (JANGKAR KURIKULUM MERDEKA)
CREATE TABLE learning_objectives_tp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  code VARCHAR(16) NOT NULL,
  description TEXT NOT NULL
);

-- 3. MODUL LMS
CREATE TABLE lms_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  tp_id UUID NOT NULL REFERENCES learning_objectives_tp(id),
  teacher_id UUID NOT NULL REFERENCES users(id),
  title VARCHAR(180) NOT NULL,
  summary TEXT,
  resource_type VARCHAR(24) NOT NULL,
  resource_url TEXT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE lms_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  tp_id UUID NOT NULL REFERENCES learning_objectives_tp(id),
  teacher_id UUID NOT NULL REFERENCES users(id),
  title VARCHAR(180) NOT NULL,
  instructions TEXT NOT NULL,
  deadline TIMESTAMPTZ NOT NULL,
  max_score SMALLINT NOT NULL DEFAULT 100
);

CREATE TABLE lms_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES lms_assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users(id),
  answer_text TEXT,
  attachment_url TEXT,
  status VARCHAR(24) NOT NULL CHECK (status IN ('Terkumpul', 'Terlambat', 'Dinilai')),
  score NUMERIC(5,2),
  feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assignment_id, student_id)
);

CREATE TABLE lms_quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  tp_id UUID NOT NULL REFERENCES learning_objectives_tp(id),
  title VARCHAR(180) NOT NULL,
  duration_minutes SMALLINT NOT NULL DEFAULT 15,
  questions_json JSONB NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. MODUL PRESENSI & NOTIFIKASI ORANG TUA
CREATE TABLE attendances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_date DATE NOT NULL,
  class_id UUID NOT NULL REFERENCES classes(id),
  subject_id UUID REFERENCES subjects(id),
  student_id UUID NOT NULL REFERENCES users(id),
  status CHAR(1) NOT NULL CHECK (status IN ('H', 'S', 'I', 'A')),
  note TEXT,
  recorded_by UUID NOT NULL REFERENCES users(id),
  UNIQUE (attendance_date, class_id, subject_id, student_id)
);

CREATE TABLE parent_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES users(id),
  student_id UUID NOT NULL REFERENCES users(id),
  attendance_id UUID NOT NULL REFERENCES attendances(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. MODUL E-RAPOR KURIKULUM MERDEKA
CREATE TABLE grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES users(id),
  subject_id UUID NOT NULL REFERENCES subjects(id),
  academic_year_id INT NOT NULL REFERENCES academic_years(id),
  formative_avg NUMERIC(5,2) NOT NULL DEFAULT 0,
  quiz_avg NUMERIC(5,2) NOT NULL DEFAULT 0,
  sas_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  final_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  competency_description TEXT NOT NULL,
  is_finalized BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (student_id, subject_id, academic_year_id)
);

CREATE TABLE p5_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES users(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  project_title VARCHAR(180) NOT NULL,
  dimension VARCHAR(100) NOT NULL,
  rating VARCHAR(4) NOT NULL CHECK (rating IN ('BB', 'MB', 'BSH', 'SB')),
  process_note TEXT NOT NULL
);

CREATE TABLE extracurriculars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES users(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  activity_name VARCHAR(100) NOT NULL,
  predicate VARCHAR(24) NOT NULL CHECK (predicate IN ('Sangat Baik', 'Baik', 'Cukup')),
  description TEXT NOT NULL
);

CREATE TABLE report_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES users(id),
  class_id UUID NOT NULL REFERENCES classes(id),
  academic_year_id INT NOT NULL REFERENCES academic_years(id),
  homeroom_note TEXT NOT NULL,
  decision VARCHAR(50) NOT NULL,
  verified_by UUID REFERENCES users(id),
  verified_at TIMESTAMPTZ,
  UNIQUE (student_id, academic_year_id)
);

-- INDEXES UNTUK PERFORMA KUERI REAL-TIME
CREATE INDEX idx_attendances_student_date ON attendances(student_id, attendance_date);
CREATE INDEX idx_parent_notif_unread ON parent_notifications(parent_id, is_read);
CREATE INDEX idx_grades_student_ay ON grades(student_id, academic_year_id);
`;
