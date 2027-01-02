-- ============================================================================
-- SIAKAD Merdeka — Skema Kuis & Hasil Kuis di Supabase (PostgreSQL)
-- Integrasi Login: Google / Firebase Auth (Third-Party Auth)
--
-- PENTING:
-- 1. Sebelum/sesudah menjalankan SQL ini, aktifkan Firebase Auth di Supabase:
--    Authentication -> Sign In / Providers -> Third-Party Auth -> Add Provider -> Firebase
--    Project ID: gen-lang-client-0912988546
-- 2. Firebase UID berbentuk string (bukan UUID), sehingga semua kolom owner_uid
--    memakai tipe TEXT dan aturan RLS memakai (auth.jwt() ->> 'sub'), BUKAN auth.uid().
-- ============================================================================

-- 1. Daftar email staf/guru/kepsek/admin yang berhak mengelola semua kuis & reset nilai
CREATE TABLE IF NOT EXISTS public.quiz_staff (
  email TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'guru',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed admin utama sekolah
INSERT INTO public.quiz_staff (email, role)
VALUES ('abdulfirdaus72@guru.sma.belajar.id', 'admin')
ON CONFLICT (email) DO UPDATE SET role = 'admin', updated_at = now();

-- 2. Tabel kuis (lms_quizzes)
CREATE TABLE IF NOT EXISTS public.lms_quizzes (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  subject_id TEXT NOT NULL CHECK (char_length(subject_id) BETWEEN 1 AND 128),
  class_id TEXT NOT NULL CHECK (char_length(class_id) BETWEEN 1 AND 128),
  tp_id TEXT NOT NULL DEFAULT '' CHECK (char_length(tp_id) <= 128),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  duration_minutes INTEGER NOT NULL DEFAULT 15 CHECK (duration_minutes BETWEEN 1 AND 180),
  questions JSONB NOT NULL CHECK (jsonb_typeof(questions) = 'array' AND jsonb_array_length(questions) BETWEEN 1 AND 100),
  is_published BOOLEAN NOT NULL DEFAULT true,
  is_open BOOLEAN NOT NULL DEFAULT false,
  penalty_per_violation INTEGER NOT NULL DEFAULT 10 CHECK (penalty_per_violation BETWEEN 0 AND 50),
  quiz_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  owner_uid TEXT NOT NULL CHECK (char_length(owner_uid) BETWEEN 1 AND 128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lms_quizzes_class_id ON public.lms_quizzes (class_id);
CREATE INDEX IF NOT EXISTS idx_lms_quizzes_subject_id ON public.lms_quizzes (subject_id);

-- 3. Tabel hasil pengerjaan kuis siswa (quiz_attempts)
--    UNIQUE (quiz_id, student_id) menjamin 1 siswa hanya bisa mengerjakan 1x
--    sampai guru menghapus baris tersebut lewat tombol Reset Nilai.
--    CHECK (score >= 0 AND score <= 100) menjamin nilai tidak pernah minus.
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  quiz_id TEXT NOT NULL REFERENCES public.lms_quizzes(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL CHECK (student_id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  answers JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(answers) = 'object'),
  score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  raw_score NUMERIC(5,2) CHECK (raw_score IS NULL OR (raw_score >= 0 AND raw_score <= 100)),
  correct_count INTEGER NOT NULL DEFAULT 0 CHECK (correct_count >= 0 AND correct_count <= 100),
  total_questions INTEGER NOT NULL DEFAULT 1 CHECK (total_questions BETWEEN 1 AND 100),
  violation_count INTEGER NOT NULL DEFAULT 0 CHECK (violation_count >= 0 AND violation_count <= 100),
  penalty_points NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (penalty_points >= 0 AND penalty_points <= 100),
  violation_log JSONB CHECK (violation_log IS NULL OR (jsonb_typeof(violation_log) = 'array' AND jsonb_array_length(violation_log) <= 20)),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  owner_uid TEXT NOT NULL CHECK (char_length(owner_uid) BETWEEN 1 AND 128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT quiz_attempts_one_per_student UNIQUE (quiz_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON public.quiz_attempts (quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student_id ON public.quiz_attempts (student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_owner_uid ON public.quiz_attempts (owner_uid);

-- 4. Fungsi helper identitas Firebase JWT (aman untuk Firebase UID non-UUID)
CREATE OR REPLACE FUNCTION public.fb_uid()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(auth.jwt() ->> 'sub', auth.jwt() ->> 'user_id', '');
$$;

CREATE OR REPLACE FUNCTION public.fb_email()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT lower(COALESCE(auth.jwt() ->> 'email', ''));
$$;

CREATE OR REPLACE FUNCTION public.fb_is_verified()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT public.fb_uid() <> ''
    AND lower(COALESCE(auth.jwt() ->> 'email_verified', 'false')) = 'true';
$$;

CREATE OR REPLACE FUNCTION public.fb_is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT public.fb_is_verified()
    AND public.fb_email() = 'abdulfirdaus72@guru.sma.belajar.id';
$$;

CREATE OR REPLACE FUNCTION public.fb_is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.fb_is_verified() AND (
    public.fb_is_admin()
    OR EXISTS (
      SELECT 1 FROM public.quiz_staff s
      WHERE lower(s.email) = public.fb_email()
    )
  );
$$;

-- 5. Aktifkan Row Level Security (RLS) & Table Grants
--    Catatan: Token Firebase Auth bawaan tidak selalu memuat claim role='authenticated',
--    sehingga PostgREST sering memetakan token Firebase valid ke role 'anon' sambil tetap
--    memverifikasi tanda tangan JWT dan mengisi auth.jwt() secara kriptografis.
--    Karena itu policy dipasang pada TO anon, authenticated namun TETAP wajib lolos
--    cek JWT Firebase terverifikasi (fb_is_verified / fb_is_staff / fb_is_admin).
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.quiz_staff TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lms_quizzes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.quiz_attempts TO anon, authenticated;

ALTER TABLE public.quiz_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

-- Policy: quiz_staff
DROP POLICY IF EXISTS quiz_staff_select ON public.quiz_staff;
CREATE POLICY quiz_staff_select ON public.quiz_staff
  FOR SELECT TO anon, authenticated
  USING (public.fb_is_verified() AND (public.fb_is_admin() OR lower(email) = public.fb_email()));

DROP POLICY IF EXISTS quiz_staff_admin_write ON public.quiz_staff;
CREATE POLICY quiz_staff_admin_write ON public.quiz_staff
  FOR ALL TO anon, authenticated
  USING (public.fb_is_admin())
  WITH CHECK (public.fb_is_admin());

-- Policy: lms_quizzes
DROP POLICY IF EXISTS lms_quizzes_select ON public.lms_quizzes;
CREATE POLICY lms_quizzes_select ON public.lms_quizzes
  FOR SELECT TO anon, authenticated
  USING (public.fb_is_verified());

DROP POLICY IF EXISTS lms_quizzes_insert ON public.lms_quizzes;
CREATE POLICY lms_quizzes_insert ON public.lms_quizzes
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.fb_is_staff()
    AND owner_uid = public.fb_uid()
  );

DROP POLICY IF EXISTS lms_quizzes_update ON public.lms_quizzes;
CREATE POLICY lms_quizzes_update ON public.lms_quizzes
  FOR UPDATE TO anon, authenticated
  USING (public.fb_is_staff() OR (public.fb_is_verified() AND owner_uid = public.fb_uid()))
  WITH CHECK (public.fb_is_staff() OR (public.fb_is_verified() AND owner_uid = public.fb_uid()));

DROP POLICY IF EXISTS lms_quizzes_delete ON public.lms_quizzes;
CREATE POLICY lms_quizzes_delete ON public.lms_quizzes
  FOR DELETE TO anon, authenticated
  USING (public.fb_is_staff() OR (public.fb_is_verified() AND owner_uid = public.fb_uid()));

-- Policy: quiz_attempts
DROP POLICY IF EXISTS quiz_attempts_select ON public.quiz_attempts;
CREATE POLICY quiz_attempts_select ON public.quiz_attempts
  FOR SELECT TO anon, authenticated
  USING (
    public.fb_is_verified() AND (
      public.fb_is_staff()
      OR owner_uid = public.fb_uid()
      OR EXISTS (
        SELECT 1 FROM public.lms_quizzes q
        WHERE q.id = quiz_attempts.quiz_id AND q.owner_uid = public.fb_uid()
      )
    )
  );

-- Siswa (dan guru) dapat menyimpan hasil kuis miliknya sendiri (score otomatis >= 0, max 1x per quiz_id + student_id)
DROP POLICY IF EXISTS quiz_attempts_insert ON public.quiz_attempts;
CREATE POLICY quiz_attempts_insert ON public.quiz_attempts
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.fb_is_verified()
    AND owner_uid = public.fb_uid()
    AND score >= 0 AND score <= 100
    AND EXISTS (SELECT 1 FROM public.lms_quizzes q WHERE q.id = quiz_attempts.quiz_id)
  );

-- Hanya staf/admin/pembuat kuis yang boleh mengubah atau menghapus (Reset Nilai)
DROP POLICY IF EXISTS quiz_attempts_update ON public.quiz_attempts;
CREATE POLICY quiz_attempts_update ON public.quiz_attempts
  FOR UPDATE TO anon, authenticated
  USING (
    public.fb_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.lms_quizzes q
      WHERE q.id = quiz_attempts.quiz_id AND q.owner_uid = public.fb_uid()
    )
  )
  WITH CHECK (
    public.fb_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.lms_quizzes q
      WHERE q.id = quiz_attempts.quiz_id AND q.owner_uid = public.fb_uid()
    )
  );

DROP POLICY IF EXISTS quiz_attempts_delete ON public.quiz_attempts;
CREATE POLICY quiz_attempts_delete ON public.quiz_attempts
  FOR DELETE TO anon, authenticated
  USING (
    public.fb_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.lms_quizzes q
      WHERE q.id = quiz_attempts.quiz_id AND q.owner_uid = public.fb_uid()
    )
  );

-- 2b. Tabel tugas (lms_assignments)
CREATE TABLE IF NOT EXISTS public.lms_assignments (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  subject_id TEXT NOT NULL CHECK (char_length(subject_id) BETWEEN 1 AND 128),
  class_id TEXT NOT NULL CHECK (char_length(class_id) BETWEEN 1 AND 128),
  teacher_id TEXT NOT NULL DEFAULT '' CHECK (char_length(teacher_id) <= 128),
  tp_id TEXT NOT NULL DEFAULT '' CHECK (char_length(tp_id) <= 128),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  instructions TEXT NOT NULL CHECK (char_length(instructions) BETWEEN 1 AND 4000),
  deadline TEXT NOT NULL DEFAULT '' CHECK (char_length(deadline) <= 64),
  max_score NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (max_score >= 1 AND max_score <= 100),
  interactive_url TEXT NOT NULL DEFAULT '' CHECK (char_length(interactive_url) <= 500),
  interactive_title TEXT NOT NULL DEFAULT '' CHECK (char_length(interactive_title) <= 200),
  single_attempt BOOLEAN NOT NULL DEFAULT false,
  assignment_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  owner_uid TEXT NOT NULL CHECK (char_length(owner_uid) BETWEEN 1 AND 128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lms_assignments_class_id ON public.lms_assignments (class_id);
CREATE INDEX IF NOT EXISTS idx_lms_assignments_subject_id ON public.lms_assignments (subject_id);

-- 3b. Tabel pengumpulan tugas siswa (lms_submissions)
--     UNIQUE (assignment_id, student_id) menjamin 1x pengumpulan per tugas
--     sampai guru menghapus baris tersebut lewat tombol Reset.
--     ON DELETE CASCADE otomatis menghapus semua pengumpulan saat tugas dihapus.
CREATE TABLE IF NOT EXISTS public.lms_submissions (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  assignment_id TEXT NOT NULL REFERENCES public.lms_assignments(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL CHECK (student_id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  answer_text TEXT NOT NULL CHECK (char_length(answer_text) BETWEEN 1 AND 4000),
  attachment_name TEXT CHECK (attachment_name IS NULL OR char_length(attachment_name) <= 200),
  attachment_url TEXT CHECK (attachment_url IS NULL OR char_length(attachment_url) <= 500),
  status TEXT NOT NULL DEFAULT 'Terkumpul' CHECK (status IN ('Terkumpul', 'Terlambat', 'Dinilai')),
  score NUMERIC(5,2) CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  feedback TEXT CHECK (feedback IS NULL OR char_length(feedback) <= 1000),
  owner_uid TEXT NOT NULL CHECK (char_length(owner_uid) BETWEEN 1 AND 128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT lms_submissions_one_per_student UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_submissions_assignment_id ON public.lms_submissions (assignment_id);
CREATE INDEX IF NOT EXISTS idx_lms_submissions_student_id ON public.lms_submissions (student_id);
CREATE INDEX IF NOT EXISTS idx_lms_submissions_owner_uid ON public.lms_submissions (owner_uid);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lms_assignments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lms_submissions TO anon, authenticated;

ALTER TABLE public.lms_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_submissions ENABLE ROW LEVEL SECURITY;

-- Policy: lms_assignments
DROP POLICY IF EXISTS lms_assignments_select ON public.lms_assignments;
CREATE POLICY lms_assignments_select ON public.lms_assignments
  FOR SELECT TO anon, authenticated
  USING (public.fb_is_verified());

DROP POLICY IF EXISTS lms_assignments_insert ON public.lms_assignments;
CREATE POLICY lms_assignments_insert ON public.lms_assignments
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.fb_is_staff()
    AND owner_uid = public.fb_uid()
  );

DROP POLICY IF EXISTS lms_assignments_update ON public.lms_assignments;
CREATE POLICY lms_assignments_update ON public.lms_assignments
  FOR UPDATE TO anon, authenticated
  USING (public.fb_is_staff() OR (public.fb_is_verified() AND owner_uid = public.fb_uid()))
  WITH CHECK (public.fb_is_staff() OR (public.fb_is_verified() AND owner_uid = public.fb_uid()));

DROP POLICY IF EXISTS lms_assignments_delete ON public.lms_assignments;
CREATE POLICY lms_assignments_delete ON public.lms_assignments
  FOR DELETE TO anon, authenticated
  USING (public.fb_is_staff() OR (public.fb_is_verified() AND owner_uid = public.fb_uid()));

-- Policy: lms_submissions
DROP POLICY IF EXISTS lms_submissions_select ON public.lms_submissions;
CREATE POLICY lms_submissions_select ON public.lms_submissions
  FOR SELECT TO anon, authenticated
  USING (
    public.fb_is_verified() AND (
      public.fb_is_staff()
      OR owner_uid = public.fb_uid()
      OR EXISTS (
        SELECT 1 FROM public.lms_assignments a
        WHERE a.id = lms_submissions.assignment_id AND a.owner_uid = public.fb_uid()
      )
    )
  );

DROP POLICY IF EXISTS lms_submissions_insert ON public.lms_submissions;
CREATE POLICY lms_submissions_insert ON public.lms_submissions
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.fb_is_verified()
    AND owner_uid = public.fb_uid()
    AND (score IS NULL OR (score >= 0 AND score <= 100))
    AND EXISTS (SELECT 1 FROM public.lms_assignments a WHERE a.id = lms_submissions.assignment_id)
    AND (
      public.fb_is_staff()
      OR (score IS NULL AND status IN ('Terkumpul', 'Terlambat'))
      OR EXISTS (
        SELECT 1 FROM public.lms_assignments a
        WHERE a.id = lms_submissions.assignment_id
          AND char_length(trim(a.interactive_url)) > 0
          AND (score IS NULL OR score <= a.max_score)
      )
    )
  );

DROP POLICY IF EXISTS lms_submissions_update ON public.lms_submissions;
CREATE POLICY lms_submissions_update ON public.lms_submissions
  FOR UPDATE TO anon, authenticated
  USING (
    public.fb_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.lms_assignments a
      WHERE a.id = lms_submissions.assignment_id AND a.owner_uid = public.fb_uid()
    )
  )
  WITH CHECK (
    public.fb_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.lms_assignments a
      WHERE a.id = lms_submissions.assignment_id AND a.owner_uid = public.fb_uid()
    )
  );

DROP POLICY IF EXISTS lms_submissions_delete ON public.lms_submissions;
CREATE POLICY lms_submissions_delete ON public.lms_submissions
  FOR DELETE TO anon, authenticated
  USING (
    public.fb_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.lms_assignments a
      WHERE a.id = lms_submissions.assignment_id AND a.owner_uid = public.fb_uid()
    )
  );

-- 6. Aktifkan Realtime agar tugas, pengumpulan, tombol Mulai / Pause & hasil kuis sinkron cepat
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.lms_quizzes;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_attempts;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.lms_assignments;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.lms_submissions;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
