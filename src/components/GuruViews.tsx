import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FolderOpen,
  GraduationCap,
  Mail,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  AttendanceStatus,
  LearningObjectiveTP,
  LmsAssignment,
  LmsMaterial,
  LmsQuiz,
  QuizQuestion,
} from '../types/academic';
import {
  getEssayAnswerKey,
  getSk1KktpStatus,
  resolveQuizKktp,
  SK1_FORMATIVE_QUIZ_PRESET,
} from '../data/sk1FormativeQuiz';
import {
  createEmptyMcqQuestion,
  QuizQuestionsEditor,
  validateQuizQuestions,
} from './QuizQuestionsEditor';
import {
  computeSubjectGrade,
  normalizeTargetClassIds,
  normalizeTPInput,
  sortLearningObjectives,
} from '../utils/academicLogic';
import { isSafeHttpsUrl } from '../utils/workspaceExport';
import {
  getStudentSingleTpSummary,
  isSafeInteractiveUrl,
  LAB_SK1_VIRTUAL_PATH,
  LAB_SK1_VIRTUAL_TITLE,
  parseLabSummaryFromText,
} from '../utils/interactiveLab';
import {
  buildAssignmentCalendarEvent,
  buildAssignmentReminderEmail,
  buildAttendanceAlertEmail,
  buildQuizCalendarEvent,
  CalendarEventInput,
} from '../utils/workspaceComm';
import { createCalendarEvent, ensureWorkspaceToken } from '../lib/googleWorkspace';
import { ClassroomFormsPanel } from './ClassroomFormsPanel';
import { DriveFilePickerModal } from './DriveFilePickerModal';
import { GmailComposeModal } from './GmailComposeModal';
import { TargetClassesSelector } from './TargetClassesSelector';

interface GuruViewsProps {
  activeTab: string;
  onNavigateTab: (tab: string) => void;
}

export const GuruViews: React.FC<GuruViewsProps> = ({ activeTab, onNavigateTab }) => {
  const {
    activeUser,
    hasRegisteredUserForActiveRole,
    classes,
    subjects,
    users,
    tps,
    materials,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    attendances,
    grades,
    weights,
    schoolProfile,
    addTP,
    updateTP,
    deleteTP,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    addAssignment,
    updateAssignment,
    deleteAssignment,
    addQuiz,
    updateQuiz,
    toggleQuizOpen,
    deleteQuiz,
    clearAllAssignmentsAndQuizzes,
    resetQuizAttempts,
    supabaseQuizNotice,
    legacyFirestoreQuizCount,
    importLegacyFirestoreQuizzes,
    supabaseAssignmentNotice,
    legacyFirestoreAssignmentCount,
    importLegacyFirestoreAssignments,
    gradeSubmission,
    deleteSubmission,
    saveAttendanceBatch,
    deleteAttendancesBatch,
    updateStudentGrade,
  } = useAcademic();
  const [importingLegacyQuizzes, setImportingLegacyQuizzes] = useState(false);
  const [importingLegacyAssignments, setImportingLegacyAssignments] = useState(false);
  const [confirmClearAllLms, setConfirmClearAllLms] = useState(false);
  const [isClearingAllLms, setIsClearingAllLms] = useState(false);

  const teacherSubjects = subjects.filter((s) => s.teacherId === activeUser.id);
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    teacherSubjects[0]?.id ?? subjects[0]?.id ?? ''
  );
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? '');

  // LMS state
  const [lmsSubTab, setLmsSubTab] = useState<'materi' | 'tugas' | 'kuis' | 'tp'>('materi');
  const [showNewForm, setShowNewForm] = useState(false);

  // TP CRUD state
  const [editingTpId, setEditingTpId] = useState<string | null>(null);
  const [tpCodeInput, setTpCodeInput] = useState('');
  const [tpDescInput, setTpDescInput] = useState('');
  const [confirmDeleteTpId, setConfirmDeleteTpId] = useState<string | null>(null);
  const [isSavingTp, setIsSavingTp] = useState(false);

  // Material form
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [confirmDeleteMaterialId, setConfirmDeleteMaterialId] = useState<string | null>(null);
  const [isSavingMaterial, setIsSavingMaterial] = useState(false);
  const [matTitle, setMatTitle] = useState('');
  const [matSummary, setMatSummary] = useState('');
  const [matType, setMatType] = useState<'Teks' | 'Tautan' | 'Dokumen PDF' | 'Video'>('Teks');
  const [matTpId, setMatTpId] = useState('');
  const [matResourceUrl, setMatResourceUrl] = useState('');
  const [matAttachmentName, setMatAttachmentName] = useState('');
  const [drivePickerOpen, setDrivePickerOpen] = useState(false);
  const [targetClassIds, setTargetClassIds] = useState<string[]>(
    classes[0]?.id ? [classes[0].id] : []
  );

  // Assignment form
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [confirmDeleteAssignmentId, setConfirmDeleteAssignmentId] = useState<string | null>(null);
  const [isSavingAssignment, setIsSavingAssignment] = useState(false);
  const [asgTitle, setAsgTitle] = useState('');
  const [asgInstructions, setAsgInstructions] = useState('');
  const [asgDeadline, setAsgDeadline] = useState('2026-12-24');
  const [asgMaxScore, setAsgMaxScore] = useState(100);
  const [asgTpId, setAsgTpId] = useState('');
  const [asgInteractiveUrl, setAsgInteractiveUrl] = useState('');
  const [asgInteractiveTitle, setAsgInteractiveTitle] = useState('');
  const [asgSingleAttempt, setAsgSingleAttempt] = useState(true);
  const [confirmResetSubId, setConfirmResetSubId] = useState<string | null>(null);
  const [resettingSubId, setResettingSubId] = useState<string | null>(null);

  // Quiz form
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [confirmDeleteQuizId, setConfirmDeleteQuizId] = useState<string | null>(null);
  const [isSavingQuiz, setIsSavingQuiz] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDuration, setQuizDuration] = useState(15);
  const [quizTpId, setQuizTpId] = useState('');
  const [quizPublished, setQuizPublished] = useState(true);
  const [quizPenalty, setQuizPenalty] = useState(10);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(() => [
    createEmptyMcqQuestion(1),
  ]);
  const [quizEditorVersion, setQuizEditorVersion] = useState(0);
  const [expandedQuizAttemptsId, setExpandedQuizAttemptsId] = useState<string | null>(null);
  const [confirmResetAttemptId, setConfirmResetAttemptId] = useState<string | null>(null);
  const [confirmResetAllQuizId, setConfirmResetAllQuizId] = useState<string | null>(null);
  const [togglingQuizId, setTogglingQuizId] = useState<string | null>(null);
  const [resettingAttempt, setResettingAttempt] = useState(false);
  const [expandedAttemptDetailId, setExpandedAttemptDetailId] = useState<string | null>(null);

  // Grading modal/inline
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [scoreInput, setScoreInput] = useState(85);
  const [feedbackInput, setFeedbackInput] = useState('');

  // Attendance state
  const [attDate, setAttDate] = useState('2026-12-15');
  const [attDraft, setAttDraft] = useState<Record<string, { status: AttendanceStatus; note: string }>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [gmailDraft, setGmailDraft] = useState<{
    title: string;
    to: string[];
    bcc: string[];
    subject: string;
    bodyText: string;
  } | null>(null);
  const [pendingCal, setPendingCal] = useState<{
    itemKey: string;
    input: CalendarEventInput;
    isQuiz?: boolean;
  } | null>(null);
  const [calSaving, setCalSaving] = useState(false);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [lastAttAlertEmails, setLastAttAlertEmails] = useState<{
    count: number;
    to: string[];
    subject: string;
    bodyText: string;
  } | null>(null);
  const [confirmDeleteMeetingAtt, setConfirmDeleteMeetingAtt] = useState(false);
  const [isDeletingAtt, setIsDeletingAtt] = useState(false);

  const currentSubject = subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0];
  const subjectTps = sortLearningObjectives(
    tps.filter((t) => t.subjectId === currentSubject?.id)
  );
  const classStudents = users.filter((u) => u.roleId === 'siswa' && u.classId === selectedClassId);

  // Sync default subject/class selection when master data is added or activeUser changes
  useEffect(() => {
    if ((!selectedSubjectId || !subjects.some((s) => s.id === selectedSubjectId)) && subjects.length > 0) {
      setSelectedSubjectId(teacherSubjects[0]?.id ?? subjects[0].id);
    }
  }, [subjects, activeUser.id, selectedSubjectId]);

  useEffect(() => {
    if ((!selectedClassId || !classes.some((c) => c.id === selectedClassId)) && classes.length > 0) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  // Sync TP default when subject changes without overriding an active valid selection
  useEffect(() => {
    const firstId = subjectTps[0]?.id ?? '';
    setMatTpId((prev) => (subjectTps.some((t) => t.id === prev) ? prev : firstId));
    setAsgTpId((prev) => (subjectTps.some((t) => t.id === prev) ? prev : firstId));
    setQuizTpId((prev) => (subjectTps.some((t) => t.id === prev) ? prev : firstId));
  }, [selectedSubjectId, tps.length]);

  useEffect(() => {
    setEditingTpId(null);
    setTpCodeInput('');
    setTpDescInput('');
    setConfirmDeleteTpId(null);
  }, [selectedSubjectId]);

  useEffect(() => {
    setEditingMaterialId(null);
    setConfirmDeleteMaterialId(null);
    setMatTitle('');
    setMatSummary('');
    setMatResourceUrl('');
    setMatAttachmentName('');
    setEditingAssignmentId(null);
    setConfirmDeleteAssignmentId(null);
    setAsgTitle('');
    setAsgInstructions('');
    setAsgMaxScore(100);
    setEditingQuizId(null);
    setConfirmDeleteQuizId(null);
    setQuizTitle('');
    setQuizDuration(15);
    setQuizPublished(true);
    setQuizQuestions([createEmptyMcqQuestion(1)]);
    setQuizEditorVersion((v) => v + 1);
    setTargetClassIds(selectedClassId ? [selectedClassId] : []);
  }, [selectedSubjectId, selectedClassId]);

  // Populate attendance draft when date/class/subject changes
  useEffect(() => {
    const initial: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const stu of classStudents) {
      const existing = attendances.find(
        (a) =>
          a.date === attDate &&
          a.classId === selectedClassId &&
          a.subjectId === selectedSubjectId &&
          a.studentId === stu.id
      );
      initial[stu.id] = {
        status: existing?.status ?? 'H',
        note: existing?.note ?? '',
      };
    }
    setAttDraft(initial);
  }, [attDate, selectedClassId, selectedSubjectId, users.length]);

  const showToast = (msg: string) => {
    setFormError(null);
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  if (activeTab === 'beranda') {
    const myMaterials = materials.filter((m) => m.teacherId === activeUser.id);
    const myAssignments = assignments.filter((a) => a.teacherId === activeUser.id);
    const pendingGrading = submissions.filter(
      (s) =>
        s.status !== 'Dinilai' &&
        myAssignments.some((a) => a.id === s.assignmentId)
    );

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Selamat Mengajar, {activeUser.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {!hasRegisteredUserForActiveRole
              ? 'Belum ada akun Guru terdaftar. Silakan tambahkan data Guru di menu Admin / Operator Sekolah.'
              : teacherSubjects.length > 0
              ? `Pengampu: ${teacherSubjects.map((s) => s.name).join(' · ')}`
              : 'Belum ada mata pelajaran yang ditugaskan ke akun guru ini.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Materi Terbit</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {myMaterials.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">{classes.length} rombongan belajar</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Tugas Aktif</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-700">
              {myAssignments.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Terhubung TP Rapor</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Perlu Dinilai</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700">
              {pendingGrading.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Kiriman tugas siswa</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Kuis Online</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {quizzes.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Penilaian otomatis aktif</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigateTab('lms')}
            className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-blue-300 transition-colors"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Kelola LMS & Kuis</p>
              <p className="mt-1 text-xs text-slate-600">
                Posting materi, tugas berjangka, kuis online, dan beri nilai kiriman siswa.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('presensi')}
            className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-emerald-300 transition-colors"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Input Presensi Cepat</p>
              <p className="mt-1 text-xs text-slate-600">
                Tandai H/S/I/A satu sentuhan. Status S/I/A otomatis mengirim notifikasi ke Orang Tua.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('erapor')}
            className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left hover:border-blue-300 transition-colors"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Pengolahan e-Rapor</p>
              <p className="mt-1 text-xs text-slate-600">
                Nilai tugas & kuis otomatis ditarik per TP beserta draf deskripsi kompetensi.
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  // Selector bar for Class & Subject across LMS, Presensi, e-Rapor
  const FilterBar = (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-3.5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 flex-1">
        <div>
          <label className="block text-[11px] font-medium text-slate-500">Mata Pelajaran</label>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="mt-0.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500">Kelas</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="mt-0.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );

  if (subjects.length === 0 || classes.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
        <p className="text-base font-semibold text-slate-900">
          Data Mata Pelajaran atau Kelas Belum Tersedia
        </p>
        <p className="text-sm text-slate-600">
          Tambahkan data Kelas, Mata Pelajaran, dan Siswa pada peran Admin / Operator Sekolah untuk mulai mengelola LMS, Presensi, dan e-Rapor.
        </p>
      </div>
    );
  }

  if (activeTab === 'lms') {
    const classMaterials = materials.filter(
      (m) => m.subjectId === selectedSubjectId && m.classId === selectedClassId
    );
    const classAssignments = assignments.filter(
      (a) => a.subjectId === selectedSubjectId && a.classId === selectedClassId
    );
    const classQuizzes = quizzes.filter(
      (q) => q.subjectId === selectedSubjectId && q.classId === selectedClassId
    );

    const resetTpForm = () => {
      setEditingTpId(null);
      setTpCodeInput('');
      setTpDescInput('');
      setFormError(null);
    };

    const startEditTp = (tp: LearningObjectiveTP) => {
      setEditingTpId(tp.id);
      setTpCodeInput(tp.code);
      setTpDescInput(tp.description);
      setConfirmDeleteTpId(null);
      setShowNewForm(true);
      setFormError(null);
    };

    const handleSubmitTp = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!currentSubject) {
        setFormError('Pilih mata pelajaran terlebih dahulu.');
        return;
      }
      const validated = normalizeTPInput({
        subjectId: currentSubject.id,
        code: tpCodeInput,
        description: tpDescInput,
      });
      if (!validated.ok) {
        setFormError(validated.error);
        return;
      }
      const duplicate = subjectTps.some(
        (t) =>
          t.id !== editingTpId &&
          t.code.trim().toLowerCase() === validated.data.code.toLowerCase()
      );
      if (duplicate) {
        setFormError(`Kode TP "${validated.data.code}" sudah digunakan pada mapel ini.`);
        return;
      }

      setIsSavingTp(true);
      setFormError(null);
      try {
        if (editingTpId) {
          await updateTP(editingTpId, validated.data.code, validated.data.description);
          resetTpForm();
          setShowNewForm(false);
          showToast(`Tujuan Pembelajaran ${validated.data.code} berhasil diperbarui.`);
        } else {
          await addTP(validated.data.subjectId, validated.data.code, validated.data.description);
          resetTpForm();
          setShowNewForm(false);
          showToast(`Tujuan Pembelajaran ${validated.data.code} berhasil ditambahkan.`);
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan Tujuan Pembelajaran.');
      } finally {
        setIsSavingTp(false);
      }
    };

    const handleDeleteTp = async (tp: LearningObjectiveTP) => {
      setIsSavingTp(true);
      setFormError(null);
      try {
        await deleteTP(tp.id);
        if (editingTpId === tp.id) {
          resetTpForm();
          setShowNewForm(false);
        }
        setConfirmDeleteTpId(null);
        showToast(`Tujuan Pembelajaran ${tp.code} berhasil dihapus.`);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menghapus Tujuan Pembelajaran.');
      } finally {
        setIsSavingTp(false);
      }
    };

    const nextSuggestedTpCode = `TP.${subjectTps.length + 1}`;

    const resetMaterialForm = () => {
      setEditingMaterialId(null);
      setMatTitle('');
      setMatSummary('');
      setMatType('Teks');
      setMatTpId(subjectTps[0]?.id ?? '');
      setMatResourceUrl('');
      setMatAttachmentName('');
      setFormError(null);
    };

    const startEditMaterial = (mat: LmsMaterial) => {
      setEditingMaterialId(mat.id);
      setMatTitle(mat.title);
      setMatSummary(mat.summary);
      setMatType(mat.resourceType);
      setMatTpId(mat.tpId || subjectTps[0]?.id || '');
      setMatResourceUrl(mat.resourceUrl ?? '');
      setMatAttachmentName(mat.attachmentName ?? '');
      setConfirmDeleteMaterialId(null);
      setShowNewForm(true);
      setFormError(null);
    };

    const handleSubmitMaterial = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!matTitle.trim() || !matSummary.trim()) {
        setFormError('Judul dan ringkasan materi wajib diisi.');
        return;
      }
      const nextAttachment =
        matType === 'Dokumen PDF'
          ? matAttachmentName.trim() || 'Lampiran_Materi.pdf'
          : undefined;
      const nextUrl =
        matType === 'Tautan' || matType === 'Video'
          ? matResourceUrl.trim() || 'https://belajar.kemdikbud.go.id'
          : matType === 'Dokumen PDF' && isSafeHttpsUrl(matResourceUrl)
            ? matResourceUrl.trim()
            : undefined;

      setIsSavingMaterial(true);
      setFormError(null);
      try {
        if (editingMaterialId) {
          await updateMaterial(editingMaterialId, {
            title: matTitle.trim(),
            summary: matSummary.trim(),
            resourceType: matType,
            tpId: matTpId || subjectTps[0]?.id || '',
            attachmentName: nextAttachment,
            resourceUrl: nextUrl,
          });
          resetMaterialForm();
          setShowNewForm(false);
          showToast('Perubahan materi berhasil disimpan.');
        } else {
          const validTargets = normalizeTargetClassIds(
            targetClassIds,
            classes.map((c) => c.id)
          );
          if (validTargets.length === 0) {
            setFormError('Pilih minimal 1 kelas tujuan untuk mempublikasikan materi.');
            return;
          }
          for (const clsId of validTargets) {
            addMaterial({
              subjectId: selectedSubjectId,
              classId: clsId,
              teacherId: activeUser.id,
              tpId: matTpId || subjectTps[0]?.id || '',
              title: matTitle.trim(),
              summary: matSummary.trim(),
              resourceType: matType,
              attachmentName: nextAttachment,
              resourceUrl: nextUrl,
            });
          }
          const classNames = validTargets
            .map((id) => classes.find((c) => c.id === id)?.name)
            .filter(Boolean)
            .join(', ');
          resetMaterialForm();
          setTargetClassIds(selectedClassId ? [selectedClassId] : []);
          setShowNewForm(false);
          showToast(
            validTargets.length > 1
              ? `Materi baru berhasil dipublikasikan ke ${validTargets.length} kelas (${classNames}).`
              : `Materi baru berhasil dipublikasikan ke kelas ${classNames || 'terpilih'}.`
          );
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan materi.');
      } finally {
        setIsSavingMaterial(false);
      }
    };

    const handleDeleteMaterial = async (mat: LmsMaterial) => {
      setIsSavingMaterial(true);
      setFormError(null);
      try {
        await deleteMaterial(mat.id);
        if (editingMaterialId === mat.id) {
          resetMaterialForm();
          setShowNewForm(false);
        }
        setConfirmDeleteMaterialId(null);
        showToast(`Materi "${mat.title}" berhasil dihapus.`);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menghapus materi.');
      } finally {
        setIsSavingMaterial(false);
      }
    };

    const resetAssignmentForm = () => {
      setEditingAssignmentId(null);
      setAsgTitle('');
      setAsgInstructions('');
      setAsgDeadline('2026-12-24');
      setAsgMaxScore(100);
      setAsgTpId(subjectTps[0]?.id ?? '');
      setAsgInteractiveUrl('');
      setAsgInteractiveTitle('');
      setAsgSingleAttempt(true);
      setFormError(null);
    };

    const startEditAssignment = (asg: LmsAssignment) => {
      setEditingAssignmentId(asg.id);
      setAsgTitle(asg.title);
      setAsgInstructions(asg.instructions);
      const dateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(asg.deadline);
      setAsgDeadline(dateMatch ? dateMatch[1] : '2026-12-24');
      setAsgMaxScore(asg.maxScore || 100);
      setAsgTpId(asg.tpId || subjectTps[0]?.id || '');
      setAsgInteractiveUrl(asg.interactiveUrl ?? '');
      setAsgInteractiveTitle(asg.interactiveTitle ?? '');
      setAsgSingleAttempt(asg.singleAttempt ?? true);
      setConfirmDeleteAssignmentId(null);
      setShowNewForm(true);
      setFormError(null);
    };

    const handleSubmitAssignment = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!asgTitle.trim() || !asgInstructions.trim()) {
        setFormError('Judul tugas dan instruksi wajib diisi.');
        return;
      }
      const cleanInteractiveUrl = asgInteractiveUrl.trim();
      if (cleanInteractiveUrl && !isSafeInteractiveUrl(cleanInteractiveUrl)) {
        setFormError('Tautan simulasi harus berupa file /assets/... atau URL https:// yang aman.');
        return;
      }
      const nextDeadline = `${asgDeadline || '2026-12-24'}T23:59:00Z`;
      const nextMaxScore = Math.max(1, Math.min(100, Math.round(asgMaxScore || 100)));

      setIsSavingAssignment(true);
      setFormError(null);
      try {
        if (editingAssignmentId) {
          await updateAssignment(editingAssignmentId, {
            title: asgTitle.trim(),
            instructions: asgInstructions.trim(),
            deadline: nextDeadline,
            maxScore: nextMaxScore,
            tpId: asgTpId || subjectTps[0]?.id || '',
            interactiveUrl: cleanInteractiveUrl || undefined,
            interactiveTitle: cleanInteractiveUrl
              ? asgInteractiveTitle.trim() || 'Simulasi Interaktif'
              : undefined,
            singleAttempt: cleanInteractiveUrl ? asgSingleAttempt : false,
          });
          resetAssignmentForm();
          setShowNewForm(false);
          showToast('Perubahan tugas berhasil disimpan.');
        } else {
          const validTargets = normalizeTargetClassIds(
            targetClassIds,
            classes.map((c) => c.id)
          );
          if (validTargets.length === 0) {
            setFormError('Pilih minimal 1 kelas tujuan untuk menerbitkan tugas.');
            return;
          }
          for (const clsId of validTargets) {
            addAssignment({
              subjectId: selectedSubjectId,
              classId: clsId,
              teacherId: activeUser.id,
              tpId: asgTpId || subjectTps[0]?.id || '',
              title: asgTitle.trim(),
              instructions: asgInstructions.trim(),
              deadline: nextDeadline,
              maxScore: nextMaxScore,
              interactiveUrl: cleanInteractiveUrl || undefined,
              interactiveTitle: cleanInteractiveUrl
                ? asgInteractiveTitle.trim() || 'Simulasi Interaktif'
                : undefined,
              singleAttempt: cleanInteractiveUrl ? asgSingleAttempt : undefined,
            });
          }
          const classNames = validTargets
            .map((id) => classes.find((c) => c.id === id)?.name)
            .filter(Boolean)
            .join(', ');
          resetAssignmentForm();
          setTargetClassIds(selectedClassId ? [selectedClassId] : []);
          setShowNewForm(false);
          showToast(
            validTargets.length > 1
              ? `Tugas baru berhasil diterbitkan ke ${validTargets.length} kelas (${classNames}).`
              : `Tugas baru ditambahkan ke kelas ${classNames || 'terpilih'} dan siap dikerjakan siswa.`
          );
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan tugas.');
      } finally {
        setIsSavingAssignment(false);
      }
    };

    const handleDeleteAssignment = async (asg: LmsAssignment) => {
      setIsSavingAssignment(true);
      setFormError(null);
      try {
        await deleteAssignment(asg.id);
        if (editingAssignmentId === asg.id) {
          resetAssignmentForm();
          setShowNewForm(false);
        }
        setConfirmDeleteAssignmentId(null);
        showToast(`Tugas "${asg.title}" berhasil dihapus.`);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menghapus tugas.');
      } finally {
        setIsSavingAssignment(false);
      }
    };

    const resetQuizForm = () => {
      setEditingQuizId(null);
      setQuizTitle('');
      setQuizDuration(15);
      setQuizTpId(subjectTps[0]?.id ?? '');
      setQuizPublished(true);
      setQuizPenalty(10);
      setQuizQuestions([createEmptyMcqQuestion(1)]);
      setQuizEditorVersion((v) => v + 1);
      setFormError(null);
    };

    const handleLoadSk1Preset = () => {
      const matchedTp = subjectTps.find((tp) => {
        const hay = `${tp.code} ${tp.description}`.toUpperCase();
        return hay.includes('SK.1') || hay.includes('SK1') || hay.includes('SISTEM KOMPUTER');
      });
      setQuizTitle(SK1_FORMATIVE_QUIZ_PRESET.title);
      setQuizDuration(SK1_FORMATIVE_QUIZ_PRESET.durationMinutes);
      setQuizPenalty(SK1_FORMATIVE_QUIZ_PRESET.penaltyPerViolation);
      setQuizPublished(true);
      if (matchedTp) {
        setQuizTpId(matchedTp.id);
      }
      // Clone preset questions so editing in the editor never mutates the constant
      const cloned = SK1_FORMATIVE_QUIZ_PRESET.questions.map((q) => ({
        ...q,
        options: [...q.options],
        essayParts: q.essayParts
          ? q.essayParts.map((p) => ({
              ...p,
              rubricKeywords: p.rubricKeywords ? [...p.rubricKeywords] : undefined,
            }))
          : undefined,
      }));
      setQuizQuestions(cloned);
      setQuizEditorVersion((v) => v + 1);
      setFormError(null);
      showToast(
        'Paket soal Formatif TP SK.1 (8 PG + 1 Uraian Auto-Nilai, KKTP 73) dimuat. Anda dapat menambah, mengedit, atau menghapus soal sebelum menerbitkan.'
      );
    };

    const startEditQuiz = (qz: LmsQuiz) => {
      setEditingQuizId(qz.id);
      setQuizTitle(qz.title);
      setQuizDuration(qz.durationMinutes || 15);
      setQuizTpId(qz.tpId || subjectTps[0]?.id || '');
      setQuizPublished(qz.isPublished);
      setQuizPenalty(typeof qz.penaltyPerViolation === 'number' ? qz.penaltyPerViolation : 10);
      const cloned: QuizQuestion[] =
        qz.questions.length > 0
          ? qz.questions.map((q) => ({
              ...q,
              options: Array.isArray(q.options) ? [...q.options] : [],
              essayParts: q.essayParts
                ? q.essayParts.map((p) => ({
                    ...p,
                    rubricKeywords: p.rubricKeywords ? [...p.rubricKeywords] : undefined,
                  }))
                : undefined,
            }))
          : [createEmptyMcqQuestion(1)];
      setQuizQuestions(cloned);
      setQuizEditorVersion((v) => v + 1);
      setConfirmDeleteQuizId(null);
      setShowNewForm(true);
      setFormError(null);
    };

    const handleSubmitQuiz = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!quizTitle.trim()) {
        setFormError('Judul kuis wajib diisi.');
        return;
      }
      const validationError = validateQuizQuestions(quizQuestions);
      if (validationError) {
        setFormError(validationError);
        return;
      }
      const nextDuration = Math.max(1, Math.min(180, Math.round(quizDuration || 15)));
      const nextPenalty = Math.max(0, Math.min(50, Math.round(Number.isFinite(quizPenalty) ? quizPenalty : 10)));
      const nextQuestions: QuizQuestion[] = quizQuestions.map((q) => {
        if (q.type === 'essay') {
          const cleanParts = (q.essayParts ?? []).map((p) => ({
            ...p,
            label: p.label.trim(),
            prompt: p.prompt.trim(),
            maxPoints: Math.max(1, Math.min(100, Math.round(Number(p.maxPoints) || 1))),
            placeholder: p.placeholder?.trim() || undefined,
            rubricKeywords: p.rubricKeywords?.map((k) => k.trim()).filter(Boolean),
          }));
          const partSum = cleanParts.reduce((s, p) => s + p.maxPoints, 0);
          return {
            ...q,
            question: q.question.trim(),
            iktp: q.iktp?.trim() || undefined,
            explanation: q.explanation?.trim() || undefined,
            options: [],
            correctIndex: 0,
            points:
              typeof q.points === 'number' && q.points > 0 ? Math.round(q.points) : Math.max(1, partSum),
            essayParts: cleanParts,
          };
        }
        const cleanedOpts = q.options.map((o) => o.trim());
        // Preserve index alignment while trimming trailing empties
        const nonEmptyOpts: string[] = [];
        let mappedCorrect = 0;
        cleanedOpts.forEach((opt, idx) => {
          if (opt.length > 0) {
            if (idx === q.correctIndex) mappedCorrect = nonEmptyOpts.length;
            nonEmptyOpts.push(opt);
          }
        });
        return {
          ...q,
          type: 'mcq',
          question: q.question.trim(),
          iktp: q.iktp?.trim() || undefined,
          explanation: q.explanation?.trim() || undefined,
          options: nonEmptyOpts,
          correctIndex: mappedCorrect,
          points: typeof q.points === 'number' && q.points > 0 ? Math.round(q.points) : 10,
        };
      });

      setIsSavingQuiz(true);
      setFormError(null);
      try {
        if (editingQuizId) {
          await updateQuiz(editingQuizId, {
            title: quizTitle.trim(),
            tpId: quizTpId || subjectTps[0]?.id || '',
            durationMinutes: nextDuration,
            isPublished: quizPublished,
            penaltyPerViolation: nextPenalty,
            questions: nextQuestions,
          });
          resetQuizForm();
          setShowNewForm(false);
          showToast('Perubahan kuis online berhasil disimpan.');
        } else {
          const validTargets = normalizeTargetClassIds(
            targetClassIds,
            classes.map((c) => c.id)
          );
          if (validTargets.length === 0) {
            setFormError('Pilih minimal 1 kelas tujuan untuk menerbitkan kuis online.');
            return;
          }
          for (const clsId of validTargets) {
            addQuiz({
              subjectId: selectedSubjectId,
              classId: clsId,
              tpId: quizTpId || subjectTps[0]?.id || '',
              title: quizTitle.trim(),
              durationMinutes: nextDuration,
              isPublished: quizPublished,
              isOpen: false,
              penaltyPerViolation: nextPenalty,
              questions: nextQuestions,
            });
          }
          const classNames = validTargets
            .map((id) => classes.find((c) => c.id === id)?.name)
            .filter(Boolean)
            .join(', ');
          resetQuizForm();
          setTargetClassIds(selectedClassId ? [selectedClassId] : []);
          setShowNewForm(false);
          showToast(
            validTargets.length > 1
              ? `Kuis online berhasil dibuat untuk ${validTargets.length} kelas (${classNames}) dengan status Dijeda.`
              : `Kuis online berhasil dibuat untuk kelas ${classNames || 'terpilih'} (status Dijeda). Klik "Mulai" saat siswa siap mengerjakan.`
          );
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menyimpan kuis.');
      } finally {
        setIsSavingQuiz(false);
      }
    };

    const handleDeleteQuiz = async (qz: LmsQuiz) => {
      setIsSavingQuiz(true);
      setFormError(null);
      try {
        await deleteQuiz(qz.id);
        if (editingQuizId === qz.id) {
          resetQuizForm();
          setShowNewForm(false);
        }
        setConfirmDeleteQuizId(null);
        showToast(`Kuis "${qz.title}" berhasil dihapus.`);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menghapus kuis.');
      } finally {
        setIsSavingQuiz(false);
      }
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Manajemen Kelas LMS</h1>
            <p className="text-xs text-slate-600">
              Materi, Penugasan, Kuis Online, dan Tujuan Pembelajaran (TP) per mata pelajaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(assignments.length > 0 ||
              submissions.length > 0 ||
              quizzes.length > 0 ||
              quizAttempts.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setConfirmClearAllLms((prev) => !prev);
                  setFormError(null);
                }}
                disabled={isClearingAllLms}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                  confirmClearAllLms
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'border-red-200 bg-white text-red-700 hover:bg-red-50'
                }`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Kosongkan Tugas &amp; Kuis</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowImportPanel((prev) => !prev)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                showImportPanel
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-800'
              }`}
            >
              <GraduationCap className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>{showImportPanel ? 'Tutup Sinkron' : 'Classroom / Forms'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (showNewForm) {
                  setShowNewForm(false);
                  if (lmsSubTab === 'tp') resetTpForm();
                  if (lmsSubTab === 'materi') resetMaterialForm();
                  if (lmsSubTab === 'tugas') resetAssignmentForm();
                  if (lmsSubTab === 'kuis') resetQuizForm();
                } else {
                  if (lmsSubTab === 'tp' && !editingTpId) {
                    setTpCodeInput(nextSuggestedTpCode);
                    setTpDescInput('');
                  }
                  if (lmsSubTab === 'materi' && !editingMaterialId) {
                    resetMaterialForm();
                  }
                  if (lmsSubTab === 'tugas' && !editingAssignmentId) {
                    resetAssignmentForm();
                  }
                  if (lmsSubTab === 'kuis' && !editingQuizId) {
                    resetQuizForm();
                  }
                  setShowNewForm(true);
                }
                setFormError(null);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>
                {showNewForm
                  ? 'Tutup Form'
                  : `Tambah ${lmsSubTab === 'materi' ? 'Materi' : lmsSubTab === 'tugas' ? 'Tugas' : lmsSubTab === 'kuis' ? 'Kuis' : 'TP'}`}
              </span>
            </button>
          </div>
        </div>

        {confirmClearAllLms && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-red-950">
                Kosongkan seluruh database Tugas dan Kuis Online?
              </p>
              <p className="text-xs text-red-900">
                Tindakan ini akan menghapus permanen{' '}
                <span className="font-mono font-bold">{assignments.length}</span> tugas,{' '}
                <span className="font-mono font-bold">{submissions.length}</span> pengumpulan siswa,{' '}
                <span className="font-mono font-bold">{quizzes.length}</span> kuis online, dan{' '}
                <span className="font-mono font-bold">{quizAttempts.length}</span> hasil kuis di semua kelas.
                Data materi dan TP tetap aman.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClearAllLms(false)}
                disabled={isClearingAllLms}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-red-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isClearingAllLms}
                onClick={() => {
                  void (async () => {
                    setIsClearingAllLms(true);
                    setFormError(null);
                    try {
                      const res = await clearAllAssignmentsAndQuizzes();
                      setConfirmClearAllLms(false);
                      setEditingAssignmentId(null);
                      setConfirmDeleteAssignmentId(null);
                      setEditingQuizId(null);
                      setConfirmDeleteQuizId(null);
                      setExpandedQuizAttemptsId(null);
                      setShowNewForm(false);
                      showToast(
                        `Database berhasil dikosongkan: ${res.deletedAssignments} tugas, ${res.deletedSubmissions} pengumpulan, ${res.deletedQuizzes} kuis online, dan ${res.deletedAttempts} hasil kuis telah dihapus.`
                      );
                    } catch (err) {
                      setFormError(
                        err instanceof Error
                          ? err.message
                          : 'Gagal mengosongkan database tugas dan kuis online.'
                      );
                    } finally {
                      setIsClearingAllLms(false);
                    }
                  })();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isClearingAllLms ? 'Mengosongkan...' : 'Ya, Kosongkan Semua'}</span>
              </button>
            </div>
          </div>
        )}

        {FilterBar}

        {showImportPanel && (
          <ClassroomFormsPanel
            mode="lms"
            subjectId={currentSubject?.id ?? selectedSubjectId}
            classId={selectedClassId}
            teacherId={activeUser.id}
            tpId={subjectTps[0]?.id ?? ''}
            subjectName={currentSubject?.name}
            className={classes.find((c) => c.id === selectedClassId)?.name}
            onImportAssignment={(asg) => {
              addAssignment(asg);
              setLmsSubTab('tugas');
              showToast(`Tugas "${asg.title}" berhasil diimpor ke LMS.`);
            }}
            onImportQuiz={(qz) => {
              const targetTpId = subjectTps[0]?.id ?? '';
              if (!targetTpId) {
                setFormError('Buat minimal 1 Tujuan Pembelajaran (TP) terlebih dahulu.');
                return;
              }
              addQuiz({
                subjectId: currentSubject?.id ?? selectedSubjectId,
                classId: selectedClassId,
                tpId: targetTpId,
                title: qz.title,
                durationMinutes: qz.durationMinutes,
                questions: qz.questions,
                isPublished: false,
              });
              setLmsSubTab('kuis');
              showToast(`Kuis "${qz.title}" (${qz.questions.length} soal) disimpan sebagai draf.`);
            }}
          />
        )}

        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}
        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {formError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 w-full sm:w-fit">
          {([
            { id: 'materi', label: `Materi (${classMaterials.length})` },
            { id: 'tugas', label: `Tugas (${classAssignments.length})` },
            { id: 'kuis', label: `Kuis Online (${classQuizzes.length})` },
            { id: 'tp', label: `Tujuan Pembelajaran (${subjectTps.length})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setLmsSubTab(t.id);
                setShowNewForm(false);
                setConfirmDeleteTpId(null);
                setEditingTpId(null);
                setConfirmDeleteMaterialId(null);
                setEditingMaterialId(null);
                setConfirmDeleteAssignmentId(null);
                setEditingAssignmentId(null);
                setConfirmDeleteQuizId(null);
                setEditingQuizId(null);
                setFormError(null);
              }}
              className={`min-h-[40px] flex-1 sm:flex-initial rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                lmsSubTab === t.id
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {showNewForm && lmsSubTab === 'tp' && (
          <form
            onSubmit={handleSubmitTp}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingTpId
                  ? `Edit Tujuan Pembelajaran — ${currentSubject?.name ?? ''}`
                  : `Tambah Tujuan Pembelajaran — ${currentSubject?.name ?? ''}`}
              </h2>
              {editingTpId && (
                <button
                  type="button"
                  onClick={() => {
                    resetTpForm();
                    setShowNewForm(false);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Batal</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="tp-code-input" className="block text-xs font-medium text-slate-700">
                  Kode TP *
                </label>
                <input
                  id="tp-code-input"
                  type="text"
                  maxLength={24}
                  value={tpCodeInput}
                  onChange={(e) => setTpCodeInput(e.target.value)}
                  placeholder="Contoh: TP.1"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="tp-desc-input" className="block text-xs font-medium text-slate-700">
                  Deskripsi Tujuan Pembelajaran *
                </label>
                <textarea
                  id="tp-desc-input"
                  rows={2}
                  maxLength={400}
                  value={tpDescInput}
                  onChange={(e) => setTpDescInput(e.target.value)}
                  placeholder="Contoh: Menganalisis hubungan antar konsep serta menerapkannya dalam pemecahan masalah nyata."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
                <p className="mt-1 text-right text-[11px] text-slate-500 tabular-nums">
                  {tpDescInput.length}/400 karakter
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={isSavingTp}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSavingTp
                    ? 'Menyimpan...'
                    : editingTpId
                      ? 'Simpan Perubahan TP'
                      : 'Simpan TP Baru'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetTpForm();
                  setShowNewForm(false);
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {/* Creation / Edit Forms */}
        {showNewForm && lmsSubTab === 'materi' && (
          <form
            onSubmit={handleSubmitMaterial}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingMaterialId ? 'Edit Materi Pembelajaran' : 'Posting Materi Baru'}
              </h2>
              {editingMaterialId && (
                <button
                  type="button"
                  onClick={() => {
                    resetMaterialForm();
                    setShowNewForm(false);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Batal</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Judul Materi</label>
                <input
                  type="text"
                  maxLength={200}
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  placeholder="Contoh: Latihan Soal Transformasi Matriks"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Tipe Materi</label>
                <select
                  value={matType}
                  onChange={(e) => setMatType(e.target.value as typeof matType)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="Teks">Teks</option>
                  <option value="Dokumen PDF">Dokumen PDF</option>
                  <option value="Video">Video</option>
                  <option value="Tautan">Tautan</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tujuan Pembelajaran (TP)
              </label>
              <select
                value={matTpId}
                onChange={(e) => setMatTpId(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                {subjectTps.length === 0 ? (
                  <option value="">Umum (Tanpa TP)</option>
                ) : (
                  subjectTps.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.code} — {tp.description}
                    </option>
                  ))
                )}
              </select>
              {(() => {
                const selectedMatTp = subjectTps.find((t) => t.id === matTpId);
                if (!selectedMatTp) return null;
                return (
                  <p className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
                    <span className="font-mono font-semibold text-blue-700">
                      {selectedMatTp.code}
                    </span>{' '}
                    — {selectedMatTp.description}
                  </p>
                );
              })()}
            </div>
            {(matType === 'Tautan' || matType === 'Video') && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Tautan / URL {matType}
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={matResourceUrl}
                  onChange={(e) => setMatResourceUrl(e.target.value)}
                  placeholder="https://belajar.kemdikbud.go.id"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
            )}
            {matType === 'Dokumen PDF' && (
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Nama File Lampiran PDF
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={matAttachmentName}
                    onChange={(e) => setMatAttachmentName(e.target.value)}
                    placeholder="Contoh: Modul_Matriks_Kelas_XI.pdf"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                {matResourceUrl && isSafeHttpsUrl(matResourceUrl) && (
                  <p className="text-[11px] text-emerald-700 break-all">
                    Tautan Google Drive terlampir: {matResourceUrl}
                  </p>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDrivePickerOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pilih File dari Google Drive</span>
              </button>
              <span className="text-[11px] text-slate-500">
                Otomatis mengisi lampiran PDF, video, atau tautan presentasi.
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Ringkasan Materi</label>
              <textarea
                rows={3}
                maxLength={4000}
                value={matSummary}
                onChange={(e) => setMatSummary(e.target.value)}
                placeholder="Tuliskan inti materi atau petunjuk belajar bagi siswa..."
                className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>
            {!editingMaterialId && (
              <TargetClassesSelector
                classes={classes}
                subjectClassIds={currentSubject?.classIds}
                selectedClassIds={targetClassIds}
                currentClassId={selectedClassId}
                onChange={setTargetClassIds}
                label="Terbitkan Materi ke Kelas"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={isSavingMaterial}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {editingMaterialId ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{isSavingMaterial ? 'Menyimpan...' : 'Simpan Perubahan Materi'}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {targetClassIds.length > 1
                        ? `Publikasikan Materi (${targetClassIds.length} Kelas)`
                        : 'Publikasikan Materi'}
                    </span>
                  </>
                )}
              </button>
              {editingMaterialId && (
                <button
                  type="button"
                  onClick={() => {
                    resetMaterialForm();
                    setShowNewForm(false);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        )}

        {showNewForm && lmsSubTab === 'tugas' && (
          <form
            onSubmit={handleSubmitAssignment}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingAssignmentId ? 'Edit Tugas' : 'Buat Tugas Baru'}
              </h2>
              {editingAssignmentId && (
                <button
                  type="button"
                  onClick={() => {
                    resetAssignmentForm();
                    setShowNewForm(false);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Batal</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Judul Tugas</label>
                <input
                  type="text"
                  maxLength={200}
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  placeholder="Contoh: Tugas 3 — Aplikasi Invers Matriks"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Tenggat (Deadline)</label>
                <input
                  type="date"
                  value={asgDeadline}
                  onChange={(e) => setAsgDeadline(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Skor Maks.</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={asgMaxScore}
                  onChange={(e) => setAsgMaxScore(Number(e.target.value))}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Tujuan Pembelajaran (TP)</label>
              <select
                value={asgTpId}
                onChange={(e) => setAsgTpId(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                {subjectTps.length === 0 ? (
                  <option value="">Umum (Tanpa TP)</option>
                ) : (
                  subjectTps.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.code} — {tp.description}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Instruksi Pengerjaan</label>
              <textarea
                rows={3}
                maxLength={4000}
                value={asgInstructions}
                onChange={(e) => setAsgInstructions(e.target.value)}
                placeholder="Jelaskan langkah tugas yang harus dikumpulkan siswa..."
                className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold text-blue-950">
                    Lampiran Simulasi Interaktif (Opsional · 1x Pengerjaan)
                  </p>
                  <p className="text-[11px] text-blue-900/80">
                    Nilai siswa otomatis tersimpan & digabung dengan Kuis Online pada TP yang sama.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAsgInteractiveUrl(LAB_SK1_VIRTUAL_PATH);
                      setAsgInteractiveTitle(LAB_SK1_VIRTUAL_TITLE);
                      setAsgSingleAttempt(true);
                      if (!asgTitle.trim()) {
                        setAsgTitle('Praktikum Lab Komputer Virtual SK.1');
                      }
                      if (!asgInstructions.trim()) {
                        setAsgInstructions(
                          'Kerjakan seluruh 3 tahap simulasi (Eksplorasi, Klasifikasi, dan Kasus & Perbaikan). Hanya dapat dikerjakan 1 kali; nilai otomatis tersimpan ke Tugas dan digabung dengan Kuis Online pada TP yang sama.'
                        );
                      }
                      const sk1Tp = subjectTps.find((t) =>
                        /sk\.?\s*1/i.test(`${t.code} ${t.description}`)
                      );
                      if (sk1Tp) setAsgTpId(sk1Tp.id);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sematkan Lab SK.1</span>
                  </button>
                  {asgInteractiveUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAsgInteractiveUrl('');
                        setAsgInteractiveTitle('');
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Lepas</span>
                    </button>
                  )}
                </div>
              </div>

              {asgInteractiveUrl && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Label Simulasi
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={asgInteractiveTitle}
                      onChange={(e) => setAsgInteractiveTitle(e.target.value)}
                      placeholder="Contoh: Lab Komputer Virtual SK.1"
                      className="mt-1 h-10 w-full rounded-lg border border-blue-200 bg-white px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Jalur / URL Simulasi
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={asgInteractiveUrl}
                      onChange={(e) => setAsgInteractiveUrl(e.target.value)}
                      placeholder="/assets/... atau https://..."
                      className="mt-1 h-10 w-full rounded-lg border border-blue-200 bg-white px-3 font-mono text-[11px]"
                    />
                  </div>
                  <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={asgSingleAttempt}
                      onChange={(e) => setAsgSingleAttempt(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700"
                    />
                    <span>Batasi pengerjaan hanya 1 kali per siswa (guru dapat mereset bila perlu)</span>
                  </label>
                </div>
              )}
            </div>

            {!editingAssignmentId && (
              <TargetClassesSelector
                classes={classes}
                subjectClassIds={currentSubject?.classIds}
                selectedClassIds={targetClassIds}
                currentClassId={selectedClassId}
                onChange={setTargetClassIds}
                label="Terbitkan Tugas ke Kelas"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={isSavingAssignment}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {editingAssignmentId ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{isSavingAssignment ? 'Menyimpan...' : 'Simpan Perubahan Tugas'}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {targetClassIds.length > 1
                        ? `Terbitkan Tugas (${targetClassIds.length} Kelas)`
                        : 'Terbitkan Tugas'}
                    </span>
                  </>
                )}
              </button>
              {editingAssignmentId && (
                <button
                  type="button"
                  onClick={() => {
                    resetAssignmentForm();
                    setShowNewForm(false);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        )}

        {showNewForm && lmsSubTab === 'kuis' && (
          <form
            onSubmit={handleSubmitQuiz}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingQuizId ? 'Edit Kuis Online' : 'Buat Kuis Online (Auto-Grading)'}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {!editingQuizId && (
                  <button
                    type="button"
                    onClick={handleLoadSk1Preset}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Muat Soal Formatif TP SK.1 (8 PG + 1 Uraian)</span>
                  </button>
                )}
                {editingQuizId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetQuizForm();
                      setShowNewForm(false);
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">Judul Kuis</label>
                <input
                  type="text"
                  maxLength={200}
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Kuis Harian 2: Fungsi Komposisi"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Durasi (Menit)</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={quizDuration}
                  onChange={(e) => setQuizDuration(Number(e.target.value))}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">TP Terkait</label>
                <select
                  value={quizTpId}
                  onChange={(e) => setQuizTpId(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  {subjectTps.length === 0 ? (
                    <option value="">Umum (Tanpa TP)</option>
                  ) : (
                    subjectTps.map((tp) => (
                      <option key={tp.id} value={tp.id}>
                        {tp.code} — {tp.description}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Status Publikasi</label>
                <select
                  value={quizPublished ? 'published' : 'draft'}
                  onChange={(e) => setQuizPublished(e.target.value === 'published')}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="published">Terbit (Aktif)</option>
                  <option value="draft">Draf (Disembunyikan)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Penalti / Pelanggaran
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={quizPenalty}
                  onChange={(e) => setQuizPenalty(Number(e.target.value))}
                  aria-label="Pengurangan poin per pelanggaran"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Nilai akhir minimal otomatis 0 (tidak pernah minus).
                </p>
              </div>
            </div>
            <QuizQuestionsEditor
              key={`q-editor-${editingQuizId ?? 'new'}-${quizEditorVersion}`}
              questions={quizQuestions}
              onChange={setQuizQuestions}
              kktp={resolveQuizKktp(
                classes.find((c) => c.id === (editingQuizId ? selectedClassId : targetClassIds[0] ?? selectedClassId))?.gradeLevel,
                currentSubject?.kktp
              )}
            />
            {!editingQuizId && (
              <TargetClassesSelector
                classes={classes}
                subjectClassIds={currentSubject?.classIds}
                selectedClassIds={targetClassIds}
                currentClassId={selectedClassId}
                onChange={setTargetClassIds}
                label="Terbitkan Kuis Online ke Kelas"
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={isSavingQuiz}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {editingQuizId ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{isSavingQuiz ? 'Menyimpan...' : 'Simpan Perubahan Kuis'}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {targetClassIds.length > 1
                        ? `Terbitkan Kuis (${targetClassIds.length} Kelas)`
                        : 'Terbitkan Kuis'}
                    </span>
                  </>
                )}
              </button>
              {editingQuizId && (
                <button
                  type="button"
                  onClick={() => {
                    resetQuizForm();
                    setShowNewForm(false);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        )}

        {/* Lists */}
        {lmsSubTab === 'tp' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
              <span className="font-semibold">Mapel {currentSubject?.name}:</span> TP berlaku untuk semua kelas pada mata pelajaran ini dan otomatis dipakai saat membuat Materi, Tugas, Kuis, serta deskripsi capaian e-Rapor.
            </div>
            {subjectTps.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
                <Target className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                <p className="text-sm text-slate-600">
                  Belum ada Tujuan Pembelajaran (TP) untuk mata pelajaran ini.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTpCodeInput('TP.1');
                    setTpDescInput('');
                    setEditingTpId(null);
                    setShowNewForm(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tambah TP Pertama</span>
                </button>
              </div>
            ) : (
              subjectTps.map((tp) => {
                const matCount = materials.filter((m) => m.tpId === tp.id).length;
                const asgCount = assignments.filter((a) => a.tpId === tp.id).length;
                const quizCount = quizzes.filter((q) => q.tpId === tp.id).length;
                const totalUsed = matCount + asgCount + quizCount;
                const isConfirming = confirmDeleteTpId === tp.id;
                const isEditing = editingTpId === tp.id;
                return (
                  <div
                    key={tp.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
                      isConfirming
                        ? 'border-red-200 bg-red-50/50'
                        : isEditing
                          ? 'border-blue-300 bg-blue-50/40'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-blue-700">
                            {tp.code}
                          </span>
                          <span className="text-xs text-slate-500">
                            Dipakai: {matCount} materi · {asgCount} tugas · {quizCount} kuis
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 leading-relaxed">{tp.description}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditTp(tp)}
                          aria-label={`Edit ${tp.code}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTpId(isConfirming ? null : tp.id)}
                          disabled={isSavingTp}
                          aria-label={`Hapus ${tp.code}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-300 hover:bg-red-50 disabled:opacity-50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    {isConfirming && (
                      <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs font-medium text-red-900">
                          Hapus <span className="font-bold">{tp.code}</span>?
                          {totalUsed > 0
                            ? ` Saat ini masih terhubung ke ${totalUsed} item LMS (materi/tugas/kuis).`
                            : ' Tindakan ini tidak dapat dibatalkan.'}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTpId(null)}
                            disabled={isSavingTp}
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTp(tp)}
                            disabled={isSavingTp}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isSavingTp ? 'Menghapus...' : 'Ya, Hapus'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {lmsSubTab === 'materi' && (
          <div className="space-y-3">
            {classMaterials.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada materi yang dipublikasikan untuk kelas dan mapel ini.
              </div>
            ) : (
              classMaterials.map((mat) => {
                const tp = tps.find((t) => t.id === mat.tpId);
                const isEditing = editingMaterialId === mat.id;
                const isConfirming = confirmDeleteMaterialId === mat.id;
                return (
                  <div
                    key={mat.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
                      isConfirming
                        ? 'border-red-200 bg-red-50/50'
                        : isEditing
                          ? 'border-blue-300 bg-blue-50/40'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-500">
                          {mat.resourceType} · {tp?.code ?? 'TP'} · Terbit{' '}
                          {new Date(mat.publishedAt).toLocaleDateString('id-ID')}
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-slate-900">{mat.title}</h3>
                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{mat.summary}</p>
                        {mat.attachmentName && (
                          <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs text-blue-700">
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{mat.attachmentName}</span>
                          </p>
                        )}
                        {mat.resourceUrl && (
                          isSafeHttpsUrl(mat.resourceUrl) ? (
                            <a
                              href={mat.resourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline break-all"
                            >
                              <span>{mat.resourceUrl}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                            </a>
                          ) : (
                            <p className="mt-1 text-xs text-blue-700 break-all">{mat.resourceUrl}</p>
                          )
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditMaterial(mat)}
                          aria-label={`Edit materi ${mat.title}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMaterialId(isConfirming ? null : mat.id)}
                          disabled={isSavingMaterial}
                          aria-label={`Hapus materi ${mat.title}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-300 hover:bg-red-50 disabled:opacity-50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    {isConfirming && (
                      <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs font-medium text-red-900">
                          Hapus materi <span className="font-bold">{mat.title}</span>? Tindakan ini tidak dapat dibatalkan.
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMaterialId(null)}
                            disabled={isSavingMaterial}
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMaterial(mat)}
                            disabled={isSavingMaterial}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isSavingMaterial ? 'Menghapus...' : 'Ya, Hapus'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {lmsSubTab === 'tugas' && (
          <div className="space-y-4">
            {supabaseAssignmentNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                {supabaseAssignmentNotice}
              </div>
            )}
            {legacyFirestoreAssignmentCount > 0 && !supabaseAssignmentNotice && (
              <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-blue-900">
                  Ditemukan <span className="font-mono font-bold">{legacyFirestoreAssignmentCount}</span> tugas lama di database sebelumnya yang belum disalin ke Supabase.
                </p>
                <button
                  type="button"
                  disabled={importingLegacyAssignments}
                  onClick={async () => {
                    setImportingLegacyAssignments(true);
                    setFormError(null);
                    try {
                      const count = await importLegacyFirestoreAssignments();
                      showToast(`${count} tugas lama berhasil disalin ke Supabase.`);
                    } catch (err) {
                      setFormError(
                        err instanceof Error ? err.message : 'Gagal menyalin tugas lama.'
                      );
                    } finally {
                      setImportingLegacyAssignments(false);
                    }
                  }}
                  className="min-h-[38px] shrink-0 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {importingLegacyAssignments
                    ? 'Menyalin...'
                    : `Salin ${legacyFirestoreAssignmentCount} Tugas Lama`}
                </button>
              </div>
            )}
            {classAssignments.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada tugas untuk kelas dan mapel ini.
              </div>
            ) : (
              classAssignments.map((asg) => {
                const tp = tps.find((t) => t.id === asg.tpId);
                const asgSubs = submissions.filter((s) => s.assignmentId === asg.id);
                const isEditingAsg = editingAssignmentId === asg.id;
                const isConfirmingAsg = confirmDeleteAssignmentId === asg.id;
                return (
                  <div
                    key={asg.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
                      isConfirmingAsg
                        ? 'border-red-200 bg-red-50/50'
                        : isEditingAsg
                          ? 'border-blue-300 bg-blue-50/40'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {tp?.code ?? 'TP'} · Tenggat{' '}
                          {new Date(asg.deadline).toLocaleDateString('id-ID')} · Skor maks. {asg.maxScore} · {asgSubs.length} kiriman
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-slate-900">{asg.title}</h3>
                          {isSafeInteractiveUrl(asg.interactiveUrl) && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>{asg.interactiveTitle || 'Simulasi Interaktif'} · 1x</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{asg.instructions}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const clsName = classes.find((c) => c.id === asg.classId)?.name ?? 'Kelas';
                            setPendingCal({
                              itemKey: `asg-${asg.id}`,
                              input: buildAssignmentCalendarEvent(
                                asg,
                                currentSubject?.name ?? 'Mapel',
                                clsName
                              ),
                            });
                          }}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          <Calendar className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                          <span>Kalender</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const clsName = classes.find((c) => c.id === asg.classId)?.name ?? 'Kelas';
                            const studentEmails = classStudents
                              .map((s) => s.email?.trim() ?? '')
                              .filter((e) => e.includes('@'));
                            const msg = buildAssignmentReminderEmail({
                              title: asg.title,
                              subjectName: currentSubject?.name ?? 'Mapel',
                              className: clsName,
                              deadline: asg.deadline,
                              instructions: asg.instructions,
                              schoolName: schoolProfile.schoolName,
                              teacherName: activeUser.name,
                            });
                            setGmailDraft({
                              title: `Ingatkan Tugas via Gmail (${clsName})`,
                              to: [],
                              bcc: studentEmails,
                              subject: msg.subject,
                              bodyText: msg.bodyText,
                            });
                          }}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-300 hover:text-red-700 transition-colors"
                        >
                          <Mail className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          <span>Ingatkan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditAssignment(asg)}
                          aria-label={`Edit tugas ${asg.title}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAssignmentId(isConfirmingAsg ? null : asg.id)}
                          disabled={isSavingAssignment}
                          aria-label={`Hapus tugas ${asg.title}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-300 hover:bg-red-50 disabled:opacity-50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    {pendingCal?.itemKey === `asg-${asg.id}` && (
                      <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-xs text-blue-950">
                          <span className="font-bold">Tambahkan tenggat tugas ke Google Calendar?</span>{' '}
                          <span>({pendingCal.input.date})</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={calSaving}
                            onClick={() => setPendingCal(null)}
                            className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={calSaving}
                            onClick={() => {
                              void (async () => {
                                setCalSaving(true);
                                setFormError(null);
                                try {
                                  await ensureWorkspaceToken();
                                  await createCalendarEvent(pendingCal.input);
                                  showToast(`Tenggat "${asg.title}" disimpan ke Google Calendar.`);
                                  setPendingCal(null);
                                } catch (err) {
                                  setFormError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Gagal menyimpan agenda ke Google Calendar.'
                                  );
                                } finally {
                                  setCalSaving(false);
                                }
                              })();
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                          >
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{calSaving ? 'Menyimpan...' : 'Simpan'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {isConfirmingAsg && (
                      <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs font-medium text-red-900">
                          Hapus tugas <span className="font-bold">{asg.title}</span>?
                          {asgSubs.length > 0
                            ? ` Seluruh ${asgSubs.length} data pengumpulan siswa juga akan ikut terhapus permanen dari database.`
                            : ' Tugas beserta seluruh data pengumpulan siswanya di database akan dihapus permanen.'}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAssignmentId(null)}
                            disabled={isSavingAssignment}
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAssignment(asg)}
                            disabled={isSavingAssignment}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isSavingAssignment ? 'Menghapus...' : 'Ya, Hapus'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {asgSubs.length > 0 && (
                      <div className="border-t border-slate-100 pt-3 space-y-2">
                        <p className="text-xs font-semibold text-slate-700">Daftar Pengumpulan Siswa</p>
                        {asgSubs.map((sub) => {
                          const stu = users.find((u) => u.id === sub.studentId);
                          const stuClass = classes.find((c) => c.id === stu?.classId);
                          const parsedLab = parseLabSummaryFromText(sub.answerText);
                          const stuTpSummary = getStudentSingleTpSummary({
                            tp,
                            assignments: assignments.filter((a) => a.subjectId === asg.subjectId),
                            submissions,
                            quizzes: quizzes.filter((q) => q.subjectId === asg.subjectId),
                            quizAttempts,
                            studentId: sub.studentId,
                          });
                          const isEditing = gradingId === sub.id;
                          const isConfirmReset = confirmResetSubId === sub.id;
                          return (
                            <div
                              key={sub.id}
                              className="rounded-xl bg-slate-50 p-3 space-y-2"
                            >
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0 space-y-1">
                                  <p className="text-xs font-semibold text-slate-900">
                                    {stu?.name ?? 'Siswa'}
                                    {stuClass ? ` (${stuClass.name})` : ''}
                                    {stu?.identifier ? (
                                      <span className="font-mono font-normal text-slate-500">
                                        {' '}
                                        · NISN {stu.identifier}
                                      </span>
                                    ) : null}
                                    {' '}
                                    ·{' '}
                                    <span
                                      className={
                                        sub.status === 'Dinilai'
                                          ? 'text-emerald-700'
                                          : sub.status === 'Terlambat'
                                          ? 'text-red-700'
                                          : 'text-blue-700'
                                      }
                                    >
                                      {sub.status}
                                    </span>
                                    {typeof sub.score === 'number' && (
                                      <span className="font-mono font-bold text-slate-900">
                                        {' '}
                                        · Nilai {sub.score}
                                      </span>
                                    )}
                                  </p>

                                  {parsedLab ? (
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700">
                                      <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200 font-mono">
                                        T1: {parsedLab.eksplorasi ?? '-'}
                                      </span>
                                      <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200 font-mono">
                                        T2: {parsedLab.skorKlasifikasi ?? '-'}
                                      </span>
                                      <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200 font-mono">
                                        T3: {parsedLab.skorKasus ?? '-'}
                                      </span>
                                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 border border-emerald-200 font-semibold text-emerald-800">
                                        IKTP: {parsedLab.iktpTercapai || '-'}
                                      </span>
                                      {parsedLab.durasi && (
                                        <span className="text-slate-500">
                                          Durasi {parsedLab.durasi}
                                          {typeof parsedLab.salah === 'number'
                                            ? ` · Salah ${parsedLab.salah}x`
                                            : ''}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-600 whitespace-pre-line break-words line-clamp-3">
                                      {sub.answerText}
                                    </p>
                                  )}

                                  {stuTpSummary && (
                                    <p className="text-[11px] font-medium text-blue-900">
                                      Rekap {stuTpSummary.code}: Tugas{' '}
                                      <span className="font-mono font-bold">
                                        {stuTpSummary.assignmentAvg ?? '—'}
                                      </span>{' '}
                                      · Kuis{' '}
                                      <span className="font-mono font-bold">
                                        {stuTpSummary.quizAvg ?? '—'}
                                      </span>{' '}
                                      &rarr; Nilai TP:{' '}
                                      <span className="font-mono font-bold text-blue-700">
                                        {stuTpSummary.effectiveScore || '—'}
                                      </span>
                                    </p>
                                  )}

                                  {(sub.attachmentName || isSafeHttpsUrl(sub.attachmentUrl)) && (
                                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                      {sub.attachmentName && (
                                        <span className="font-mono text-slate-700">
                                          {sub.attachmentName}
                                        </span>
                                      )}
                                      {isSafeHttpsUrl(sub.attachmentUrl) && (
                                        <a
                                          href={sub.attachmentUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="font-semibold text-blue-700 hover:underline"
                                        >
                                          Buka Lampiran Google Drive &rarr;
                                        </a>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {!isEditing ? (
                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setGradingId(sub.id);
                                        setScoreInput(sub.score ?? 85);
                                        setFeedbackInput(sub.feedback ?? 'Pekerjaan baik, pertahankan.');
                                      }}
                                      className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                                    >
                                      {sub.status === 'Dinilai' ? 'Ubah Nilai' : 'Beri Nilai'}
                                    </button>
                                    {isSafeInteractiveUrl(asg.interactiveUrl) && (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmResetSubId(isConfirmReset ? null : sub.id)}
                                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 whitespace-nowrap"
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>Reset</span>
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      aria-label="Nilai tugas"
                                      value={scoreInput}
                                      onChange={(e) => setScoreInput(Number(e.target.value))}
                                      className="h-9 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                                    />
                                    <input
                                      type="text"
                                      aria-label="Catatan guru"
                                      value={feedbackInput}
                                      onChange={(e) => setFeedbackInput(e.target.value)}
                                      placeholder="Catatan singkat"
                                      className="h-9 w-40 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        gradeSubmission(sub.id, scoreInput, feedbackInput);
                                        setGradingId(null);
                                        showToast('Nilai tugas disimpan dan otomatis tersinkron ke e-Rapor.');
                                      }}
                                      className="h-9 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                                    >
                                      Simpan
                                    </button>
                                  </div>
                                )}
                              </div>

                              {isConfirmReset && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                                  <span>
                                    Reset hasil simulasi <strong>{stu?.name ?? 'siswa'}</strong> agar dapat mengerjakan ulang 1x?
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmResetSubId(null)}
                                      className="min-h-[30px] rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      disabled={resettingSubId === sub.id}
                                      onClick={() => {
                                        void (async () => {
                                          setResettingSubId(sub.id);
                                          try {
                                            await deleteSubmission(sub.id);
                                            setConfirmResetSubId(null);
                                            showToast(`Hasil simulasi ${stu?.name ?? 'siswa'} berhasil direset.`);
                                          } catch (err) {
                                            setFormError(
                                              err instanceof Error ? err.message : 'Gagal mereset hasil simulasi.'
                                            );
                                          } finally {
                                            setResettingSubId(null);
                                          }
                                        })();
                                      }}
                                      className="min-h-[30px] rounded-md bg-amber-600 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                                    >
                                      {resettingSubId === sub.id ? 'Mereset...' : 'Ya, Reset'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {lmsSubTab === 'kuis' && (
          <div className="space-y-3">
            {supabaseQuizNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                {supabaseQuizNotice}
              </div>
            )}
            {legacyFirestoreQuizCount > 0 && !supabaseQuizNotice && (
              <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-blue-900">
                  Ditemukan <span className="font-mono font-bold">{legacyFirestoreQuizCount}</span> kuis lama di database sebelumnya yang belum disalin ke Supabase.
                </p>
                <button
                  type="button"
                  disabled={importingLegacyQuizzes}
                  onClick={async () => {
                    setImportingLegacyQuizzes(true);
                    setFormError(null);
                    try {
                      const count = await importLegacyFirestoreQuizzes();
                      showToast(`${count} kuis lama berhasil disalin ke Supabase.`);
                    } catch (err) {
                      setFormError(err instanceof Error ? err.message : 'Gagal menyalin kuis lama.');
                    } finally {
                      setImportingLegacyQuizzes(false);
                    }
                  }}
                  className="min-h-[38px] shrink-0 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {importingLegacyQuizzes ? 'Menyalin...' : `Salin ${legacyFirestoreQuizCount} Kuis Lama`}
                </button>
              </div>
            )}
            {classQuizzes.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada kuis online untuk kelas dan mapel ini.
              </div>
            ) : (
              classQuizzes.map((qz) => {
                const tp = tps.find((t) => t.id === qz.tpId);
                const attempts = quizAttempts.filter((qa) => qa.quizId === qz.id);
                const isEditingQz = editingQuizId === qz.id;
                const isConfirmingQz = confirmDeleteQuizId === qz.id;
                return (
                  <div
                    key={qz.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
                      isConfirmingQz
                        ? 'border-red-200 bg-red-50/50'
                        : isEditingQz
                          ? 'border-blue-300 bg-blue-50/40'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {tp?.code ?? 'TP'} ·{' '}
                          {qz.questions.some((q) => q.type === 'essay')
                            ? `${qz.questions.filter((q) => q.type !== 'essay').length} PG + ${qz.questions.filter((q) => q.type === 'essay').length} Uraian Auto-Nilai`
                            : `${qz.questions.length} butir soal`}{' '}
                          · Durasi {qz.durationMinutes} menit ·{' '}
                          <span className={qz.isPublished ? 'text-slate-700 font-medium' : 'text-slate-500 font-medium'}>
                            {qz.isPublished ? 'Terbit' : 'Draf'}
                          </span>
                          {' · '}
                          <span className={qz.isOpen ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                            {qz.isOpen ? 'Dibuka (Siswa Bisa Mulai)' : 'Dijeda Guru'}
                          </span>
                          {' · '}
                          <span>Penalti -{qz.penaltyPerViolation ?? 10} poin/pelanggaran</span>
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-slate-900">{qz.title}</h3>
                        <p className="mt-2 text-xs text-slate-600">
                          Telah dikerjakan oleh <span className="font-mono font-bold">{attempts.length}</span> siswa
                          {attempts.length > 0 && (
                            <span>
                              {' '}
                              (Rata-rata skor:{' '}
                              <span className="font-mono font-semibold text-blue-700">
                                {Math.round(attempts.reduce((a, b) => a + b.score, 0) / attempts.length)}
                              </span>
                              )
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={togglingQuizId === qz.id}
                          onClick={() => {
                            const nextOpen = !qz.isOpen;
                            void (async () => {
                              setTogglingQuizId(qz.id);
                              setFormError(null);
                              try {
                                await toggleQuizOpen(qz.id, nextOpen);
                                showToast(
                                  nextOpen
                                    ? `Kuis "${qz.title}" dibuka — siswa sekarang dapat mulai mengerjakan.`
                                    : `Kuis "${qz.title}" dijeda — siswa sementara tidak dapat memulai atau melanjutkan.`
                                );
                              } catch (err) {
                                setFormError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Gagal mengubah status kuis.'
                                );
                              } finally {
                                setTogglingQuizId(null);
                              }
                            })();
                          }}
                          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                            qz.isOpen
                              ? 'bg-amber-500 text-white hover:bg-amber-600'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {qz.isOpen ? (
                            <>
                              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{togglingQuizId === qz.id ? '...' : 'Pause'}</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{togglingQuizId === qz.id ? '...' : 'Mulai'}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const clsName = classes.find((c) => c.id === qz.classId)?.name ?? 'Kelas';
                            setPendingCal({
                              itemKey: `qz-${qz.id}`,
                              isQuiz: true,
                              input: buildQuizCalendarEvent(
                                qz,
                                currentSubject?.name ?? 'Mapel',
                                clsName
                              ),
                            });
                          }}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          <Calendar className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                          <span>Kalender</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditQuiz(qz)}
                          aria-label={`Edit kuis ${qz.title}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteQuizId(isConfirmingQz ? null : qz.id)}
                          disabled={isSavingQuiz}
                          aria-label={`Hapus kuis ${qz.title}`}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-300 hover:bg-red-50 disabled:opacity-50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    {attempts.length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedQuizAttemptsId((prev) => (prev === qz.id ? null : qz.id))
                            }
                            className="text-xs font-semibold text-blue-700 hover:underline"
                          >
                            {expandedQuizAttemptsId === qz.id
                              ? 'Sembunyikan Hasil & Pelanggaran'
                              : `Lihat Hasil & Reset Nilai (${attempts.length})`}
                          </button>
                          {expandedQuizAttemptsId === qz.id && attempts.length > 1 && (
                            confirmResetAllQuizId === qz.id ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-medium text-red-800">
                                  Reset semua {attempts.length} hasil?
                                </span>
                                <button
                                  type="button"
                                  disabled={resettingAttempt}
                                  onClick={() => {
                                    void (async () => {
                                      setResettingAttempt(true);
                                      setFormError(null);
                                      try {
                                        const count = await resetQuizAttempts(attempts.map((a) => a.id));
                                        setConfirmResetAllQuizId(null);
                                        setConfirmResetAttemptId(null);
                                        showToast(
                                          `Berhasil mereset ${count} hasil kuis. Siswa dapat mengerjakan kembali saat kuis dibuka.`
                                        );
                                      } catch (err) {
                                        setFormError(
                                          err instanceof Error ? err.message : 'Gagal mereset hasil kuis.'
                                        );
                                      } finally {
                                        setResettingAttempt(false);
                                      }
                                    })();
                                  }}
                                  className="inline-flex min-h-[28px] items-center rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                  Ya, Reset Semua
                                </button>
                                <button
                                  type="button"
                                  disabled={resettingAttempt}
                                  onClick={() => setConfirmResetAllQuizId(null)}
                                  className="inline-flex min-h-[28px] items-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmResetAllQuizId(qz.id)}
                                className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                <span>Reset Semua</span>
                              </button>
                            )
                          )}
                        </div>

                        {expandedQuizAttemptsId === qz.id && (
                          <div className="divide-y divide-slate-200 border-t border-slate-200 bg-white">
                            {attempts.map((att) => {
                              const stu = users.find((u) => u.id === att.studentId);
                              const violations = att.violationCount ?? 0;
                              const penalty = att.penaltyPoints ?? 0;
                              const isConfirmingReset = confirmResetAttemptId === att.id;
                              return (
                                <div key={att.id} className="px-3.5 py-2.5 space-y-1.5">
                                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0 text-xs">
                                      <p className="font-semibold text-slate-900 truncate">
                                        {stu?.name ?? att.studentId}{' '}
                                        {stu?.identifier ? (
                                          <span className="font-mono font-normal text-slate-500">
                                            ({stu.identifier})
                                          </span>
                                        ) : null}
                                      </p>
                                      <p className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                                        <span>
                                          Skor Akhir:{' '}
                                          <span className="font-mono font-bold text-slate-900">
                                            {att.score}
                                          </span>
                                        </span>
                                        {typeof att.essayMaxScore === 'number' && att.essayMaxScore > 0 ? (
                                          <span>
                                            (PG {att.mcqScore ?? 0}/{att.mcqMaxScore ?? 80} · {att.correctCount}/{att.mcqTotalQuestions ?? 8} benar · Uraian {att.essayScore ?? 0}/{att.essayMaxScore})
                                          </span>
                                        ) : (
                                          <span>
                                            ({att.correctCount}/{att.totalQuestions} benar)
                                          </span>
                                        )}
                                        {(() => {
                                          const quizCls = classes.find((c) => c.id === qz.classId);
                                          const quizKktp = resolveQuizKktp(quizCls?.gradeLevel, currentSubject?.kktp);
                                          const statusInfo = getSk1KktpStatus(att.score, quizKktp);
                                          return (
                                            <span
                                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${statusInfo.badgeClass}`}
                                            >
                                              {statusInfo.category} · {statusInfo.status}
                                            </span>
                                          );
                                        })()}
                                        {violations > 0 && (
                                          <span className="font-medium text-red-700 inline-flex items-center gap-0.5">
                                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                            {violations} pelanggaran
                                            {penalty > 0
                                              ? ` (-${penalty} poin dari ${att.rawScore ?? att.score + penalty})`
                                              : ''}
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {att.essayGrading && Object.keys(att.essayGrading).length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedAttemptDetailId((prev) =>
                                              prev === att.id ? null : att.id
                                            )
                                          }
                                          className="inline-flex min-h-[30px] items-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                                        >
                                          {expandedAttemptDetailId === att.id
                                            ? 'Tutup Rincian'
                                            : 'Rincian Uraian'}
                                        </button>
                                      )}
                                      {isConfirmingReset ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={resettingAttempt}
                                            onClick={() => {
                                              void (async () => {
                                                setResettingAttempt(true);
                                                setFormError(null);
                                                try {
                                                  await resetQuizAttempts([att.id]);
                                                  setConfirmResetAttemptId(null);
                                                  showToast(
                                                    `Nilai kuis ${stu?.name ?? 'siswa'} direset. Siswa dapat mengerjakan ulang.`
                                                  );
                                                } catch (err) {
                                                  setFormError(
                                                    err instanceof Error
                                                      ? err.message
                                                      : 'Gagal mereset nilai kuis.'
                                                  );
                                                } finally {
                                                  setResettingAttempt(false);
                                                }
                                              })();
                                            }}
                                            className="inline-flex min-h-[30px] items-center rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                          >
                                            {resettingAttempt ? '...' : 'Ya, Reset'}
                                          </button>
                                          <button
                                            type="button"
                                            disabled={resettingAttempt}
                                            onClick={() => setConfirmResetAttemptId(null)}
                                            className="inline-flex min-h-[30px] items-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700"
                                          >
                                            Batal
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmResetAttemptId(att.id)}
                                          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 transition-colors"
                                        >
                                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                          <span>Reset Nilai</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  {expandedAttemptDetailId === att.id && att.essayGrading && (
                                    <div className="mt-2 space-y-2 rounded-lg border border-blue-200 bg-blue-50/50 p-3 text-[11px]">
                                      {Object.entries(att.essayGrading).map(([qId, grade]) => (
                                        <div key={qId} className="space-y-2">
                                          <p className="font-semibold text-blue-950">
                                            Penilaian Otomatis Uraian ({grade.totalScore}/{grade.maxScore} poin)
                                          </p>
                                          <div className="space-y-1.5">
                                            {grade.parts.map((part) => {
                                              const studentAns =
                                                att.essayAnswers?.[getEssayAnswerKey(qId, part.partId)] ?? '';
                                              return (
                                                <div
                                                  key={part.partId}
                                                  className="rounded-lg border border-slate-200 bg-white p-2 space-y-1"
                                                >
                                                  <div className="flex items-center justify-between gap-2">
                                                    <span className="font-semibold text-slate-900">
                                                      {part.label}
                                                    </span>
                                                    <span className="font-mono font-bold text-blue-800 shrink-0">
                                                      {part.score}/{part.maxPoints}
                                                    </span>
                                                  </div>
                                                  <p className="text-slate-700 whitespace-pre-wrap break-words">
                                                    {studentAns.trim() ? studentAns : <em className="text-slate-400">Tidak dijawab</em>}
                                                  </p>
                                                  <p className="text-[10px] text-emerald-800">
                                                    Catatan sistem: {part.feedback}
                                                  </p>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  {att.violationLog && att.violationLog.length > 0 && (
                                    <div className="rounded-lg bg-red-50/70 px-2.5 py-1.5 text-[11px] text-red-900">
                                      <p className="font-semibold">Riwayat Pelanggaran:</p>
                                      <ul className="mt-0.5 list-disc pl-4 space-y-0.5">
                                        {att.violationLog.map((entry, idx) => (
                                          <li key={idx}>{entry}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {pendingCal?.itemKey === `qz-${qz.id}` && (
                      <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-blue-950">
                          <span className="font-bold">Jadwalkan kuis di Google Calendar:</span>
                          <input
                            type="date"
                            value={pendingCal.input.date}
                            onChange={(e) =>
                              setPendingCal((prev) =>
                                prev
                                  ? { ...prev, input: { ...prev.input, date: e.target.value } }
                                  : prev
                              )
                            }
                            className="min-h-[30px] rounded-lg border border-blue-200 bg-white px-2 text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={calSaving}
                            onClick={() => setPendingCal(null)}
                            className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={calSaving}
                            onClick={() => {
                              void (async () => {
                                setCalSaving(true);
                                setFormError(null);
                                try {
                                  await ensureWorkspaceToken();
                                  await createCalendarEvent(pendingCal.input);
                                  showToast(`Jadwal kuis "${qz.title}" disimpan ke Google Calendar.`);
                                  setPendingCal(null);
                                } catch (err) {
                                  setFormError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Gagal menyimpan jadwal kuis ke Google Calendar.'
                                  );
                                } finally {
                                  setCalSaving(false);
                                }
                              })();
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                          >
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{calSaving ? 'Menyimpan...' : 'Simpan'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {isConfirmingQz && (
                      <div className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs font-medium text-red-900">
                          Hapus kuis <span className="font-bold">{qz.title}</span>?
                          {attempts.length > 0
                            ? ` Seluruh ${attempts.length} data hasil pengerjaan siswa juga akan ikut terhapus permanen dari database.`
                            : ' Kuis beserta seluruh data hasil pengerjaannya di database akan dihapus permanen.'}
                        </p>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteQuizId(null)}
                            disabled={isSavingQuiz}
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuiz(qz)}
                            disabled={isSavingQuiz}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isSavingQuiz ? 'Menghapus...' : 'Ya, Hapus'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        <GmailComposeModal
          open={Boolean(gmailDraft)}
          onClose={() => setGmailDraft(null)}
          title={gmailDraft?.title ?? 'Kirim Email via Gmail'}
          initialTo={gmailDraft?.to ?? []}
          initialBcc={gmailDraft?.bcc ?? []}
          initialSubject={gmailDraft?.subject ?? ''}
          initialBody={gmailDraft?.bodyText ?? ''}
          onSent={(msg) => showToast(msg)}
        />
      </div>
    );
  }

  if (activeTab === 'presensi') {
    const statusButtons: { code: AttendanceStatus; label: string; activeClass: string }[] = [
      { code: 'H', label: 'H', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
      { code: 'S', label: 'S', activeClass: 'bg-amber-500 text-white border-amber-500' },
      { code: 'I', label: 'I', activeClass: 'bg-blue-600 text-white border-blue-600' },
      { code: 'A', label: 'A', activeClass: 'bg-red-600 text-white border-red-600' },
    ];
    const savedMeetingRecords = attendances.filter(
      (a) =>
        a.date === attDate &&
        a.classId === selectedClassId &&
        a.subjectId === selectedSubjectId
    );

    const handleDeleteMeetingAttendances = async () => {
      if (savedMeetingRecords.length === 0) return;
      setIsDeletingAtt(true);
      setFormError(null);
      try {
        const { deletedCount, deletedNotifCount } = await deleteAttendancesBatch(
          savedMeetingRecords.map((r) => r.id)
        );
        setConfirmDeleteMeetingAtt(false);
        setLastAttAlertEmails(null);
        const resetDraft: Record<string, { status: AttendanceStatus; note: string }> = {};
        classStudents.forEach((s) => {
          resetDraft[s.id] = { status: 'H', note: '' };
        });
        setAttDraft(resetDraft);
        showToast(
          `${deletedCount} catatan presensi tanggal ${attDate} berhasil dihapus${
            deletedNotifCount > 0 ? ` (${deletedNotifCount} notifikasi orang tua ikut dihapus).` : '.'
          }`
        );
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal menghapus presensi pertemuan ini.');
      } finally {
        setIsDeletingAtt(false);
      }
    };

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Presensi Cepat & Notifikasi Orang Tua</h1>
          <p className="text-xs text-slate-600">
            Pilih status Hadir (H), Sakit (S), Izin (I), atau Alpa (A). Status S/I/A otomatis mengirim notifikasi ke akun Orang Tua.
          </p>
        </div>

        {FilterBar}

        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <label htmlFor="att-date" className="text-xs font-semibold text-slate-700">
              Tanggal Pertemuan:
            </label>
            <input
              id="att-date"
              type="date"
              value={attDate}
              onChange={(e) => {
                setAttDate(e.target.value);
                setConfirmDeleteMeetingAtt(false);
              }}
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-mono"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const allPresent: Record<string, { status: AttendanceStatus; note: string }> = {};
                classStudents.forEach((s) => {
                  allPresent[s.id] = { status: 'H', note: '' };
                });
                setAttDraft(allPresent);
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Tandai Semua Hadir (H)
            </button>
            {savedMeetingRecords.length > 0 && !confirmDeleteMeetingAtt && (
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteMeetingAtt(true);
                }}
                disabled={isDeletingAtt}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Presensi ({savedMeetingRecords.length})</span>
              </button>
            )}
          </div>
        </div>

        {confirmDeleteMeetingAtt && savedMeetingRecords.length > 0 && (
          <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-red-900">
              Hapus semua <span className="font-bold">{savedMeetingRecords.length}</span> data presensi
              pada tanggal <span className="font-mono font-semibold">{attDate}</span> untuk kelas &amp;
              mata pelajaran ini? Notifikasi orang tua yang terkait juga akan dihapus.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDeleteMeetingAtt(false)}
                disabled={isDeletingAtt}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteMeetingAttendances()}
                disabled={isDeletingAtt}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isDeletingAtt ? 'Menghapus...' : 'Ya, Hapus Semua'}</span>
              </button>
            </div>
          </div>
        )}

        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {toast}
          </div>
        )}
        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {formError}
          </div>
        )}

        {classStudents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada siswa terdaftar di kelas ini.
          </div>
        ) : (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {classStudents.map((stu) => {
                const current = attDraft[stu.id] ?? { status: 'H', note: '' };
                const savedRecord = savedMeetingRecords.find((r) => r.studentId === stu.id);
                return (
                  <div
                    key={stu.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {stu.name}
                        {stu.nickname ? (
                          <span className="font-normal text-slate-500"> ({stu.nickname})</span>
                        ) : null}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        NISN {stu.identifier}
                        {savedRecord ? (
                          <span className="ml-2 font-sans font-medium text-emerald-700">
                            · Tersimpan ({savedRecord.status})
                          </span>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={`Status absen ${stu.name}`}>
                        {statusButtons.map((btn) => {
                          const isActive = current.status === btn.code;
                          return (
                            <button
                              key={btn.code}
                              type="button"
                              onClick={() =>
                                setAttDraft((prev) => ({
                                  ...prev,
                                  [stu.id]: { ...current, status: btn.code },
                                }))
                              }
                              aria-label={`${btn.code} untuk ${stu.name}`}
                              className={`min-h-[44px] min-w-[46px] rounded-xl border text-xs font-bold transition-colors ${
                                isActive
                                  ? btn.activeClass
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {btn.label}
                            </button>
                          );
                        })}
                      </div>
                      {current.status !== 'H' && (
                        <input
                          type="text"
                          value={current.note}
                          onChange={(e) =>
                            setAttDraft((prev) => ({
                              ...prev,
                              [stu.id]: { ...current, note: e.target.value },
                            }))
                          }
                          placeholder="Keterangan (opsional)"
                          aria-label={`Keterangan ketidakhadiran ${stu.name}`}
                          className="h-11 rounded-xl border border-slate-200 px-3 text-xs sm:w-44"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const entries = classStudents.map((s) => ({
                  studentId: s.id,
                  status: attDraft[s.id]?.status ?? 'H',
                  note: attDraft[s.id]?.note,
                }));
                const { notifiedCount } = saveAttendanceBatch(
                  attDate,
                  selectedClassId,
                  selectedSubjectId,
                  entries,
                  activeUser.id
                );
                const nonPresent = entries.filter((e) => e.status !== 'H');
                const nonPresentCount = nonPresent.length;
                if (nonPresentCount > 0) {
                  const first = nonPresent[0];
                  const firstStu = classStudents.find((s) => s.id === first.studentId);
                  const clsName = classes.find((c) => c.id === selectedClassId)?.name ?? 'Kelas';
                  const emails = nonPresent
                    .map((np) => {
                      const parent = users.find((u) => u.roleId === 'ortu' && u.childId === np.studentId);
                      const stu = classStudents.find((s) => s.id === np.studentId);
                      return parent?.email || stu?.email || '';
                    })
                    .filter((e) => e.includes('@'));
                  const alert = buildAttendanceAlertEmail({
                    studentName:
                      nonPresentCount === 1
                        ? firstStu?.name ?? 'Siswa'
                        : `${nonPresentCount} siswa (${nonPresent
                            .map((np) => classStudents.find((s) => s.id === np.studentId)?.name ?? 'Siswa')
                            .join(', ')})`,
                    className: clsName,
                    date: attDate,
                    status: first.status,
                    subjectName: currentSubject?.name,
                    schoolName: schoolProfile.schoolName,
                    note: first.note,
                  });
                  setLastAttAlertEmails({
                    count: nonPresentCount,
                    to: nonPresentCount === 1 ? emails.slice(0, 1) : [],
                    subject: alert.subject,
                    bodyText: alert.bodyText,
                  });
                } else {
                  setLastAttAlertEmails(null);
                }
                showToast(
                  `Presensi tanggal ${attDate} tersimpan. ${
                    nonPresentCount > 0
                      ? `${nonPresentCount} siswa S/I/A tercatat (${notifiedCount} notifikasi dikirim ke Orang Tua).`
                      : 'Semua siswa hadir.'
                  }`
                );
              }}
              className="flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Presensi & Kirim Notifikasi</span>
            </button>

            {lastAttAlertEmails && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                <span>
                  Tercatat <strong>{lastAttAlertEmails.count} siswa</strong> berstatus S/I/A. Ingin
                  kirim pemberitahuan resmi melalui Gmail?
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setGmailDraft({
                      title: 'Kirim Pemberitahuan Presensi (Gmail)',
                      to: lastAttAlertEmails.to,
                      bcc: [],
                      subject: lastAttAlertEmails.subject,
                      bodyText: lastAttAlertEmails.bodyText,
                    })
                  }
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kirim via Gmail</span>
                </button>
              </div>
            )}
          </>
        )}

        <GmailComposeModal
          open={Boolean(gmailDraft)}
          onClose={() => setGmailDraft(null)}
          title={gmailDraft?.title ?? 'Kirim Email via Gmail'}
          initialTo={gmailDraft?.to ?? []}
          initialBcc={gmailDraft?.bcc ?? []}
          initialSubject={gmailDraft?.subject ?? ''}
          initialBody={gmailDraft?.bodyText ?? ''}
          onSent={(msg) => showToast(msg)}
        />
      </div>
    );
  }

  // e-Rapor Mapel Guru
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengolahan Nilai e-Rapor (Kurikulum Merdeka)</h1>
        <p className="text-xs text-slate-600">
          Nilai tugas ({weights.assignmentWeight}%) dan kuis LMS ({weights.quizWeight}%) ditarik otomatis per Tujuan Pembelajaran, lalu digabung dengan SAS ({weights.examWeight}%).
        </p>
      </div>

      {FilterBar}

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      <div className="space-y-3">
        {classStudents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada siswa terdaftar di kelas ini untuk pengolahan nilai e-Rapor.
          </div>
        ) : (
          classStudents.map((stu) => {
          const gradeRec = grades.find(
            (g) => g.studentId === stu.id && g.subjectId === selectedSubjectId
          );
          const computed = computeSubjectGrade(
            stu.name,
            currentSubject?.name ?? '',
            subjectTps,
            assignments.filter((a) => a.subjectId === selectedSubjectId),
            submissions,
            quizzes.filter((q) => q.subjectId === selectedSubjectId),
            quizAttempts,
            gradeRec,
            weights,
            stu.id
          );
          const descValue = gradeRec?.customDescription ?? computed.autoDescription;

          return (
            <div key={stu.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{stu.name}</h2>
                  <p className="text-xs text-slate-500">
                    NISN <span className="font-mono">{stu.identifier}</span> · Formatif LMS:{' '}
                    <span className="font-mono font-semibold text-slate-800">{computed.formativeAvg}</span> · Kuis LMS:{' '}
                    <span className="font-mono font-semibold text-slate-800">{computed.quizAvg}</span>
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Nilai Akhir (NA)</p>
                    <p className="font-mono text-2xl font-bold tabular-nums text-blue-700">
                      {computed.finalScore}{' '}
                      <span className="text-sm font-semibold text-slate-600">({computed.predicate})</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* TP breakdown + SAS input */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <div className="md:col-span-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {computed.tpSummaries.map((tp) => (
                    <div key={tp.tpId} className="rounded-xl bg-slate-50 p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-slate-800">{tp.code}</span>
                        <span className="font-mono font-bold tabular-nums text-blue-700">
                          {tp.effectiveScore || '—'}
                        </span>
                      </div>
                      <p className="text-[10.5px] font-medium text-slate-600">
                        Tugas:{' '}
                        <span className="font-mono font-semibold text-slate-800">
                          {tp.assignmentAvg ?? '—'}
                        </span>{' '}
                        · Kuis:{' '}
                        <span className="font-mono font-semibold text-slate-800">
                          {tp.quizAvg ?? '—'}
                        </span>
                      </p>
                      <p className="line-clamp-2 text-[11px] text-slate-500">{tp.description}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nilai SAS (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradeRec?.sasScore ?? computed.sasScore}
                    onChange={(e) =>
                      updateStudentGrade(stu.id, selectedSubjectId, selectedClassId, {
                        sasScore: Math.max(0, Math.min(100, Number(e.target.value))),
                      })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              {/* Editable Auto-Generated Competency Description */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Deskripsi Capaian Kompetensi (Otomatis & Dapat Diedit)</span>
                  </label>
                  {gradeRec?.customDescription && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStudentGrade(stu.id, selectedSubjectId, selectedClassId, {
                          customDescription: undefined,
                        })
                      }
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      Reset ke Draf Otomatis
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={descValue}
                  onChange={(e) =>
                    updateStudentGrade(stu.id, selectedSubjectId, selectedClassId, {
                      customDescription: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs font-medium text-slate-600">
                  Status:{' '}
                  <span className={gradeRec?.isFinalized ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                    {gradeRec?.isFinalized ? 'Sudah Difinalisasi ke Wali Kelas' : 'Draf'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    updateStudentGrade(stu.id, selectedSubjectId, selectedClassId, {
                      isFinalized: !gradeRec?.isFinalized,
                    });
                    showToast(
                      `Nilai ${stu.name} (${currentSubject?.name}) ${
                        !gradeRec?.isFinalized ? 'difinalisasi' : 'dibuka kembali sebagai draf'
                      }.`
                    );
                  }}
                  className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                    gradeRec?.isFinalized
                      ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {gradeRec?.isFinalized ? 'Buka Draf' : 'Finalisasi Nilai Rapor'}
                </button>
              </div>
            </div>
          );
        })
        )}
      </div>
      <DriveFilePickerModal
        open={drivePickerOpen}
        onClose={() => setDrivePickerOpen(false)}
        onSelect={(picked) => {
          if (!matTitle.trim()) setMatTitle(picked.title);
          setMatType(picked.resourceType);
          setMatResourceUrl(picked.resourceUrl);
          setMatAttachmentName(picked.attachmentName);
        }}
      />
    </div>
  );
};
