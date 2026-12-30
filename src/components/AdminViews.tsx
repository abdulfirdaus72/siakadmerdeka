import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Mail,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  AcademicUser,
  RoleId,
  SchoolClass,
  SchoolProfile,
  StudentBiodata,
  Subject,
} from '../types/academic';
import {
  matchSchoolClass,
  normalizeClassInput,
  normalizeSchoolProfileInput,
  normalizeStudentBiodata,
  normalizeSubjectInput,
  parseStudentEmailImportRows,
  parseStudentImportRows,
  parseStudentNicknameImportRows,
} from '../utils/academicLogic';
import {
  downloadStudentEmailTemplate,
  downloadStudentNicknameTemplate,
  downloadStudentTemplate,
  ExcelSheetData,
  pickDefaultEmailSheet,
  pickDefaultNicknameSheet,
  pickDefaultStudentSheet,
  readStudentExcelSheets,
} from '../utils/studentExcel';
import { AccountAccessManager } from './AccountAccessManager';
import { ClassroomFormsPanel } from './ClassroomFormsPanel';
import { GmailComposeModal } from './GmailComposeModal';
import { GoogleCalendarPanel } from './GoogleCalendarPanel';
import { GoogleWorkspacePanel } from './GoogleWorkspacePanel';
import { StudentBiodataFields } from './StudentBiodataFields';
import {
  DriveFileItem,
  ensureWorkspaceToken,
  getSpreadsheetMetadata,
  listDriveSpreadsheets,
  readSpreadsheetValues,
  SpreadsheetMetadata,
} from '../lib/googleWorkspace';
import { extractSpreadsheetIdFromUrl } from '../utils/workspaceExport';

interface AdminViewsProps {
  activeTab: string;
  onNavigateTab: (tab: string) => void;
}

export const AdminViews: React.FC<AdminViewsProps> = ({ activeTab, onNavigateTab }) => {
  const {
    academicYears,
    classes,
    subjects,
    users,
    weights,
    schoolProfile,
    pendingAccountCount,
    addAcademicYear,
    setActiveAcademicYear,
    addClass,
    updateClass,
    addSubject,
    updateSubject,
    addUser,
    updateUser,
    addUsersBatch,
    updateStudentEmailsBatch,
    updateStudentNicknamesBatch,
    deleteUser,
    deleteUsersBatch,
    updateSchoolProfile,
    updateWeights,
  } = useAcademic();

  // Master Data forms
  const [masterSection, setMasterSection] = useState<'sekolah' | 'tahun' | 'kelas' | 'mapel'>(
    'tahun'
  );
  const [announceModalOpen, setAnnounceModalOpen] = useState(false);
  const [schoolForm, setSchoolForm] = useState<SchoolProfile>(schoolProfile);
  const [newYearLabel, setNewYearLabel] = useState('');
  const [newSemester, setNewSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [newPhase, setNewPhase] = useState<'E' | 'F'>('F');

  const classFormRef = useRef<HTMLFormElement | null>(null);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [newClassName, setNewClassName] = useState('');
  const [newGradeLevel, setNewGradeLevel] = useState<10 | 11 | 12>(11);
  const [newProgram, setNewProgram] = useState<SchoolClass['program']>('STEM');
  const [newHomeroomId, setNewHomeroomId] = useState('');
  const [newClassYearId, setNewClassYearId] = useState('');

  const subjectFormRef = useRef<HTMLFormElement | null>(null);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubTeacherId, setNewSubTeacherId] = useState('');
  const [newSubKktp, setNewSubKktp] = useState(75);
  const [newSubHours, setNewSubHours] = useState(4);
  const [newSubClassIds, setNewSubClassIds] = useState<string[]>([]);

  // User form & bulk Excel import
  const userFormRef = useRef<HTMLFormElement | null>(null);
  const [penggunaSection, setPenggunaSection] = useState<'direktori' | 'akun'>('direktori');
  const [userEntryMode, setUserEntryMode] = useState<
    'manual' | 'import' | 'email_import' | 'nickname_import'
  >('manual');
  const [userFilterRole, setUserFilterRole] = useState<'semua' | RoleId>('semua');
  const [userFilterClassId, setUserFilterClassId] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [isDeletingUsers, setIsDeletingUsers] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<RoleId>('siswa');
  const [newUserIdentifier, setNewUserIdentifier] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserNickname, setNewUserNickname] = useState('');
  const [newUserClassId, setNewUserClassId] = useState('');
  const [newUserChildId, setNewUserChildId] = useState('');
  const [newUserGender, setNewUserGender] = useState<'L' | 'P' | ''>('');
  const [newUserBiodata, setNewUserBiodata] = useState<StudentBiodata>({});
  const [showBiodataFields, setShowBiodataFields] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importDefaultClassId, setImportDefaultClassId] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [importSheets, setImportSheets] = useState<ExcelSheetData[]>([]);
  const [importSelectedSheetName, setImportSelectedSheetName] = useState('');
  const [importRawRows, setImportRawRows] = useState<unknown[][] | null>(null);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [isReadingExcel, setIsReadingExcel] = useState(false);
  const [isImportingStudents, setIsImportingStudents] = useState(false);
  const [driveSheetsList, setDriveSheetsList] = useState<DriveFileItem[]>([]);
  const [sheetsUrlInput, setSheetsUrlInput] = useState('');
  const [activeSheetMeta, setActiveSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [loadingDriveSheets, setLoadingDriveSheets] = useState(false);

  const emailFileInputRef = useRef<HTMLInputElement | null>(null);
  const [emailImportFileName, setEmailImportFileName] = useState('');
  const [emailImportSheets, setEmailImportSheets] = useState<ExcelSheetData[]>([]);
  const [emailImportSelectedSheetName, setEmailImportSelectedSheetName] = useState('');
  const [emailImportRawRows, setEmailImportRawRows] = useState<unknown[][] | null>(null);
  const [emailOverwriteExisting, setEmailOverwriteExisting] = useState(true);
  const [isDownloadingEmailTemplate, setIsDownloadingEmailTemplate] = useState(false);
  const [isReadingEmailExcel, setIsReadingEmailExcel] = useState(false);
  const [isApplyingEmails, setIsApplyingEmails] = useState(false);

  const nicknameFileInputRef = useRef<HTMLInputElement | null>(null);
  const [nicknameImportFileName, setNicknameImportFileName] = useState('');
  const [nicknameImportSheets, setNicknameImportSheets] = useState<ExcelSheetData[]>([]);
  const [nicknameImportSelectedSheetName, setNicknameImportSelectedSheetName] = useState('');
  const [nicknameImportRawRows, setNicknameImportRawRows] = useState<unknown[][] | null>(null);
  const [nicknameOverwriteExisting, setNicknameOverwriteExisting] = useState(true);
  const [isDownloadingNicknameTemplate, setIsDownloadingNicknameTemplate] = useState(false);
  const [isReadingNicknameExcel, setIsReadingNicknameExcel] = useState(false);
  const [isApplyingNicknames, setIsApplyingNicknames] = useState(false);

  // Weights form
  const [wAssignment, setWAssignment] = useState(weights.assignmentWeight);
  const [wQuiz, setWQuiz] = useState(weights.quizWeight);
  const [wExam, setWExam] = useState(weights.examWeight);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const teachers = users.filter((u) => u.roleId === 'guru' || u.roleId === 'walikelas');
  const students = users.filter((u) => u.roleId === 'siswa');
  const parents = users.filter((u) => u.roleId === 'ortu');
  const activeYear = academicYears.find((ay) => ay.isActive) ?? academicYears[0];

  useEffect(() => {
    setSchoolForm(schoolProfile);
  }, [schoolProfile]);

  useEffect(() => {
    if (!newHomeroomId && teachers[0]) setNewHomeroomId(teachers[0].id);
    if (!newSubTeacherId && teachers[0]) setNewSubTeacherId(teachers[0].id);
    if (!newUserClassId && classes[0]) setNewUserClassId(classes[0].id);
    if (!newUserChildId && students[0]) setNewUserChildId(students[0].id);
    if (!newClassYearId && activeYear) setNewClassYearId(activeYear.id);
    if (!editingSubjectId && newSubClassIds.length === 0 && classes.length > 0) {
      setNewSubClassIds(classes.map((c) => c.id));
    }
  }, [teachers.length, classes.length, students.length, activeYear?.id]);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  const resetClassForm = () => {
    setEditingClassId(null);
    setNewClassName('');
    setNewGradeLevel(11);
    setNewProgram('STEM');
    setNewHomeroomId(teachers[0]?.id ?? '');
    setNewClassYearId(activeYear?.id ?? '');
    setErrorMsg(null);
  };

  const startEditClass = (cls: SchoolClass) => {
    setEditingClassId(cls.id);
    setNewClassName(cls.name);
    setNewGradeLevel(cls.gradeLevel);
    setNewProgram(cls.program);
    setNewHomeroomId(cls.homeroomTeacherId);
    setNewClassYearId(cls.academicYearId || activeYear?.id || '');
    setErrorMsg(null);
    classFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const resetSubjectForm = () => {
    setEditingSubjectId(null);
    setNewSubCode('');
    setNewSubName('');
    setNewSubTeacherId(teachers[0]?.id ?? '');
    setNewSubKktp(75);
    setNewSubHours(4);
    setNewSubClassIds(classes.map((c) => c.id));
    setErrorMsg(null);
  };

  const startEditSubject = (sub: Subject) => {
    setEditingSubjectId(sub.id);
    setNewSubCode(sub.code);
    setNewSubName(sub.name);
    setNewSubTeacherId(sub.teacherId);
    setNewSubKktp(sub.kktp);
    setNewSubHours(sub.hoursPerWeek);
    setNewSubClassIds(sub.classIds);
    setErrorMsg(null);
    subjectFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const toggleSubjectClass = (classId: string) => {
    setNewSubClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const importPreview = useMemo(() => {
    if (!importRawRows) return null;
    return parseStudentImportRows(importRawRows, classes, users, importDefaultClassId);
  }, [importRawRows, classes, users, importDefaultClassId]);

  const importClassSummary = useMemo(() => {
    if (!importPreview || importPreview.validRows.length === 0) return [];
    const counts = new Map<string, number>();
    for (const row of importPreview.validRows) {
      const label = row.className || 'Tanpa Kelas';
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [importPreview]);

  const applySelectedSheet = (sheet: ExcelSheetData, autoMatchClass: boolean) => {
    setImportSelectedSheetName(sheet.name);
    setImportRawRows(sheet.rows);
    if (autoMatchClass) {
      const matched = matchSchoolClass(sheet.name, classes);
      if (matched) {
        setImportDefaultClassId(matched.id);
      }
    }
  };

  const handleLoadDriveSpreadsheets = async () => {
    setLoadingDriveSheets(true);
    setErrorMsg(null);
    try {
      await ensureWorkspaceToken();
      const list = await listDriveSpreadsheets();
      setDriveSheetsList(list);
      if (list.length === 0) {
        setErrorMsg('Belum ada file Google Sheets yang ditemukan di Google Drive Anda.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar Google Sheets.');
    } finally {
      setLoadingDriveSheets(false);
    }
  };

  const handleOpenGoogleSpreadsheet = async (rawIdOrUrl: string) => {
    const spreadsheetId = extractSpreadsheetIdFromUrl(rawIdOrUrl);
    if (!spreadsheetId) {
      setErrorMsg('Tautan atau ID Google Sheets tidak valid.');
      return;
    }
    setLoadingDriveSheets(true);
    setErrorMsg(null);
    try {
      await ensureWorkspaceToken();
      const meta = await getSpreadsheetMetadata(spreadsheetId);
      setActiveSheetMeta(meta);
      if (meta.sheetTitles.length > 0) {
        const firstTab = meta.sheetTitles[0];
        const rows = await readSpreadsheetValues(meta.spreadsheetId, firstTab);
        setImportFileName(`Google Sheets: ${meta.title}`);
        setImportSheets([{ name: firstTab, rows }]);
        applySelectedSheet({ name: firstTab, rows }, true);
        notify(`Google Sheet "${meta.title}" tab "${firstTab}" berhasil dibaca.`);
      } else {
        setErrorMsg('Spreadsheet tidak memiliki tab yang dapat dibaca.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca Google Sheets.');
    } finally {
      setLoadingDriveSheets(false);
    }
  };

  const handleSelectGoogleSheetTab = async (tabTitle: string) => {
    if (!activeSheetMeta) return;
    setLoadingDriveSheets(true);
    setErrorMsg(null);
    try {
      const rows = await readSpreadsheetValues(activeSheetMeta.spreadsheetId, tabTitle);
      setImportSheets([{ name: tabTitle, rows }]);
      applySelectedSheet({ name: tabTitle, rows }, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca tab Google Sheets.');
    } finally {
      setLoadingDriveSheets(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setIsDownloadingTemplate(true);
    setErrorMsg(null);
    try {
      await downloadStudentTemplate(classes);
      notify('Format Excel import siswa berhasil diunduh.');
    } catch {
      setErrorMsg('Gagal membuat file format Excel.');
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setErrorMsg(
        'Format file harus .xlsx. Jika file berupa .xls atau .csv, buka di Excel/Google Sheets lalu Simpan Sebagai (.xlsx).'
      );
      return;
    }

    setIsReadingExcel(true);
    setErrorMsg(null);
    try {
      const sheets = await readStudentExcelSheets(file);
      if (sheets.length === 0) {
        setImportFileName('');
        setImportSheets([]);
        setImportSelectedSheetName('');
        setImportRawRows(null);
        setErrorMsg('File Excel tidak memiliki sheet yang dapat dibaca.');
        return;
      }
      const preferredClassName = classes.find((c) => c.id === importDefaultClassId)?.name;
      const picked = pickDefaultStudentSheet(sheets, preferredClassName) ?? sheets[0];
      setImportFileName(file.name);
      setImportSheets(sheets);
      applySelectedSheet(picked, !importDefaultClassId);
    } catch (err) {
      setImportFileName('');
      setImportSheets([]);
      setImportSelectedSheetName('');
      setImportRawRows(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'File Excel tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.'
      );
    } finally {
      setIsReadingExcel(false);
    }
  };

  const clearImportState = () => {
    setImportFileName('');
    setImportSheets([]);
    setImportSelectedSheetName('');
    setImportRawRows(null);
    setErrorMsg(null);
  };

  const emailImportPreview = useMemo(() => {
    if (!emailImportRawRows) return null;
    return parseStudentEmailImportRows(emailImportRawRows, users, classes, {
      overwriteExisting: emailOverwriteExisting,
    });
  }, [emailImportRawRows, users, classes, emailOverwriteExisting]);

  const clearEmailImportState = () => {
    setEmailImportFileName('');
    setEmailImportSheets([]);
    setEmailImportSelectedSheetName('');
    setEmailImportRawRows(null);
    setErrorMsg(null);
  };

  const handleDownloadEmailTemplate = async () => {
    setIsDownloadingEmailTemplate(true);
    setErrorMsg(null);
    try {
      await downloadStudentEmailTemplate(students, classes);
      notify('Format Excel sumber email siswa berhasil diunduh.');
    } catch {
      setErrorMsg('Gagal membuat file format Excel sumber email.');
    } finally {
      setIsDownloadingEmailTemplate(false);
    }
  };

  const handleEmailExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setErrorMsg(
        'Format file harus .xlsx. Jika file berupa .xls atau .csv, buka di Excel/Google Sheets lalu Simpan Sebagai (.xlsx).'
      );
      return;
    }

    setIsReadingEmailExcel(true);
    setErrorMsg(null);
    try {
      const sheets = await readStudentExcelSheets(file);
      if (sheets.length === 0) {
        clearEmailImportState();
        setErrorMsg('File Excel tidak memiliki sheet yang dapat dibaca.');
        return;
      }
      const picked = pickDefaultEmailSheet(sheets) ?? sheets[0];
      setEmailImportFileName(file.name);
      setEmailImportSheets(sheets);
      setEmailImportSelectedSheetName(picked.name);
      setEmailImportRawRows(picked.rows);
    } catch (err) {
      clearEmailImportState();
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'File Excel sumber email tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.'
      );
    } finally {
      setIsReadingEmailExcel(false);
    }
  };

  const handleConfirmEmailImport = async () => {
    if (!emailImportPreview || emailImportPreview.updates.length === 0) return;
    setIsApplyingEmails(true);
    setErrorMsg(null);
    try {
      const count = await updateStudentEmailsBatch(
        emailImportPreview.updates.map((u) => ({ id: u.studentId, email: u.newEmail }))
      );
      clearEmailImportState();
      setUserFilterRole('siswa');
      notify(`Berhasil memperbarui email untuk ${count} siswa berdasarkan NISN.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memperbarui email siswa di database.'
      );
    } finally {
      setIsApplyingEmails(false);
    }
  };

  const nicknameImportPreview = useMemo(() => {
    if (!nicknameImportRawRows) return null;
    return parseStudentNicknameImportRows(nicknameImportRawRows, users, classes, {
      overwriteExisting: nicknameOverwriteExisting,
    });
  }, [nicknameImportRawRows, users, classes, nicknameOverwriteExisting]);

  const clearNicknameImportState = () => {
    setNicknameImportFileName('');
    setNicknameImportSheets([]);
    setNicknameImportSelectedSheetName('');
    setNicknameImportRawRows(null);
    setErrorMsg(null);
  };

  const handleDownloadNicknameTemplate = async () => {
    setIsDownloadingNicknameTemplate(true);
    setErrorMsg(null);
    try {
      await downloadStudentNicknameTemplate(students, classes);
      notify('Format Excel nama panggilan siswa berhasil diunduh.');
    } catch {
      setErrorMsg('Gagal membuat file format Excel nama panggilan.');
    } finally {
      setIsDownloadingNicknameTemplate(false);
    }
  };

  const handleNicknameExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setErrorMsg(
        'Format file harus .xlsx. Jika file berupa .xls atau .csv, buka di Excel/Google Sheets lalu Simpan Sebagai (.xlsx).'
      );
      return;
    }

    setIsReadingNicknameExcel(true);
    setErrorMsg(null);
    try {
      const sheets = await readStudentExcelSheets(file);
      if (sheets.length === 0) {
        clearNicknameImportState();
        setErrorMsg('File Excel tidak memiliki sheet yang dapat dibaca.');
        return;
      }
      const picked = pickDefaultNicknameSheet(sheets) ?? sheets[0];
      setNicknameImportFileName(file.name);
      setNicknameImportSheets(sheets);
      setNicknameImportSelectedSheetName(picked.name);
      setNicknameImportRawRows(picked.rows);
    } catch (err) {
      clearNicknameImportState();
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'File Excel nama panggilan tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.'
      );
    } finally {
      setIsReadingNicknameExcel(false);
    }
  };

  const handleConfirmNicknameImport = async () => {
    if (!nicknameImportPreview || nicknameImportPreview.updates.length === 0) return;
    setIsApplyingNicknames(true);
    setErrorMsg(null);
    try {
      const count = await updateStudentNicknamesBatch(
        nicknameImportPreview.updates.map((u) => ({ id: u.studentId, nickname: u.newNickname }))
      );
      clearNicknameImportState();
      setUserFilterRole('siswa');
      notify(`Berhasil memperbarui nama panggilan untuk ${count} siswa berdasarkan NISN.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memperbarui nama panggilan siswa di database.'
      );
    } finally {
      setIsApplyingNicknames(false);
    }
  };

  const resetUserForm = () => {
    setEditingUserId(null);
    setNewUserName('');
    setNewUserIdentifier('');
    setNewUserEmail('');
    setNewUserNickname('');
    setNewUserGender('');
    setNewUserBiodata({});
    setShowBiodataFields(false);
    setErrorMsg(null);
  };

  const startEditUser = (u: AcademicUser) => {
    setEditingUserId(u.id);
    setUserEntryMode('manual');
    setNewUserRole(u.roleId);
    setNewUserName(u.name);
    setNewUserIdentifier(u.identifier);
    setNewUserEmail(u.email ?? '');
    setNewUserNickname(u.nickname ?? '');
    setNewUserClassId(u.classId ?? '');
    setNewUserChildId(u.childId ?? '');
    setNewUserGender(u.gender ?? '');
    setNewUserBiodata(u.studentBiodata ?? {});
    setShowBiodataFields(u.roleId === 'siswa');
    setErrorMsg(null);
    userFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleConfirmImport = async () => {
    if (!importPreview || importPreview.validRows.length === 0) return;
    setIsImportingStudents(true);
    setErrorMsg(null);
    try {
      const count = await addUsersBatch(
        importPreview.validRows.map((r) => ({
          roleId: 'siswa',
          name: r.name,
          identifier: r.identifier,
          nickname: r.nickname,
          email: r.email,
          classId: r.classId,
          gender: r.gender,
          studentBiodata: r.studentBiodata,
        }))
      );
      const uniqueClassIds = Array.from(
        new Set(importPreview.validRows.map((r) => r.classId).filter((id): id is string => Boolean(id)))
      );
      setImportFileName('');
      setImportSheets([]);
      setImportSelectedSheetName('');
      setImportRawRows(null);
      setUserFilterRole('siswa');
      if (uniqueClassIds.length === 1) {
        setUserFilterClassId(uniqueClassIds[0]);
      }
      notify(`Berhasil mengimport ${count} data siswa ke database.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menyimpan data siswa ke database.'
      );
    } finally {
      setIsImportingStudents(false);
    }
  };

  const clearUserSelection = () => {
    setSelectedUserIds([]);
    setConfirmBulkDelete(false);
  };

  const toggleSelectUser = (userId: string) => {
    setConfirmBulkDelete(false);
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleDeleteSingleUser = async (user: AcademicUser) => {
    setIsDeletingUsers(true);
    setErrorMsg(null);
    try {
      await deleteUser(user.id);
      if (editingUserId === user.id) {
        resetUserForm();
      }
      setConfirmDeleteUserId(null);
      setSelectedUserIds((prev) => prev.filter((id) => id !== user.id));
      notify(`Data ${user.name} berhasil dihapus dari database.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus data pengguna dari database.'
      );
    } finally {
      setIsDeletingUsers(false);
    }
  };

  const handleConfirmBulkDelete = async (targetIds: string[]) => {
    if (targetIds.length === 0) return;
    setIsDeletingUsers(true);
    setErrorMsg(null);
    try {
      const deletedCount = await deleteUsersBatch(targetIds);
      if (editingUserId && targetIds.includes(editingUserId)) {
        resetUserForm();
      }
      setConfirmDeleteUserId(null);
      clearUserSelection();
      notify(`Berhasil menghapus ${deletedCount} data pengguna dari database.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menghapus data pengguna terpilih dari database.'
      );
    } finally {
      setIsDeletingUsers(false);
    }
  };

  if (activeTab === 'beranda') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Panel Operator Sekolah
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeYear
              ? `Tahun Ajaran ${activeYear.yearLabel} (${activeYear.semester} · Fase ${activeYear.phase})`
              : 'Belum ada Tahun Ajaran aktif. Mulai dengan menambahkan data master sekolah.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Total Siswa</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {students.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Terdaftar aktif</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Guru & Wali</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-700">
              {teachers.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Pengampu mapel</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Rombel Kelas</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {classes.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">{subjects.length} mata pelajaran</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Relasi Orang Tua</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {parents.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Terhubung ke siswa</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">Akses Cepat Master Data</h2>
            <p className="mt-1 text-xs text-slate-600">
              Kelola data referensi kurikulum dan akun pengguna dalam satu panel terpusat.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => onNavigateTab('master')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
              >
                <BookOpen className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>Kelas & Mapel</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('pengguna')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
              >
                <Users className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Guru & Siswa</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('bobot')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
              >
                <Settings className="h-4 w-4 text-slate-700" aria-hidden="true" />
                <span>Bobot e-Rapor</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">Konfigurasi Bobot Aktif</h2>
            <p className="mt-1 text-xs text-slate-600">
              Digunakan otomatis saat menarik nilai LMS ke e-Rapor Kurikulum Merdeka.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Tugas LMS</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700">
                  {weights.assignmentWeight}%
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Kuis Online</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700">
                  {weights.quizWeight}%
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Sumatif Akhir</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                  {weights.examWeight}%
                </p>
              </div>
            </div>
          </div>
        </div>

        <GoogleWorkspacePanel />
        <GoogleCalendarPanel defaultSchoolName={schoolProfile.schoolName} />
        <ClassroomFormsPanel mode="overview" />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Mail className="h-4 w-4 text-red-600" aria-hidden="true" />
              <span>Pengumuman Email Sekolah (Gmail)</span>
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Kirim surat pemberitahuan atau pengumuman resmi langsung melalui akun Gmail Anda
              (mendukung BCC agar alamat penerima tetap terjaga).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAnnounceModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>Tulis Pengumuman Email</span>
          </button>
        </div>

        <GmailComposeModal
          open={announceModalOpen}
          onClose={() => setAnnounceModalOpen(false)}
          title="Kirim Pengumuman Sekolah via Gmail"
          initialBcc={users
            .map((u) => u.email?.trim() ?? '')
            .filter((e) => e.includes('@'))}
          initialSubject={`[${schoolProfile.schoolName || 'Sekolah'}] Pengumuman Resmi`}
          initialBody={`Yth. Bapak/Ibu Guru, Siswa, dan Wali Murid,\n\n[Tuliskan isi pengumuman sekolah di sini]\n\nTerima kasih,\nAdministrator — ${schoolProfile.schoolName || 'Sekolah'}`}
          onSent={(msg) => notify(msg)}
        />
      </div>
    );
  }

  if (activeTab === 'master') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Manajemen Data Master</h1>
            <p className="text-xs text-slate-600">
              Kelola Tahun Ajaran, Rombongan Belajar, dan Mata Pelajaran.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 self-start">
            {([
              { id: 'sekolah', label: 'Identitas Sekolah' },
              { id: 'tahun', label: 'Tahun Ajaran' },
              { id: 'kelas', label: 'Kelas' },
              { id: 'mapel', label: 'Mapel' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMasterSection(tab.id);
                  setEditingClassId(null);
                  setEditingSubjectId(null);
                  setErrorMsg(null);
                }}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  masterSection === tab.id
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {feedbackMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {feedbackMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {errorMsg}
          </div>
        )}

        {masterSection === 'sekolah' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const validated = normalizeSchoolProfileInput(schoolForm);
              if (!validated.ok) {
                setErrorMsg(validated.error);
                return;
              }
              updateSchoolProfile(validated.data);
              notify('Identitas sekolah berhasil disimpan untuk kop dan halaman depan rapor.');
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Identitas Satuan Pendidikan (Halaman 1–3 Rapor)
                </h2>
                <p className="text-xs text-slate-600">
                  Data ini ditampilkan otomatis pada Sampul Rapor, halaman Identitas Sekolah, dan blok tanda tangan Kepala Sekolah.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="sp-name" className="block text-xs font-medium text-slate-700">
                  Nama Sekolah
                </label>
                <input
                  id="sp-name"
                  type="text"
                  maxLength={150}
                  value={schoolForm.schoolName}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, schoolName: e.target.value }))}
                  placeholder="SMAN 1 CILILIN"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-level" className="block text-xs font-medium text-slate-700">
                  Jenjang Pendidikan
                </label>
                <select
                  id="sp-level"
                  value={schoolForm.educationLevel}
                  onChange={(e) =>
                    setSchoolForm((p) => ({
                      ...p,
                      educationLevel: e.target.value as SchoolProfile['educationLevel'],
                    }))
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="SMA">Sekolah Menengah Atas (SMA)</option>
                  <option value="SMK">Sekolah Menengah Kejuruan (SMK)</option>
                  <option value="MA">Madrasah Aliyah (MA)</option>
                </select>
              </div>

              <div>
                <label htmlFor="sp-npsn" className="block text-xs font-medium text-slate-700">
                  NPSN
                </label>
                <input
                  id="sp-npsn"
                  type="text"
                  maxLength={30}
                  value={schoolForm.npsn}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, npsn: e.target.value }))}
                  placeholder="20206146"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-nis" className="block text-xs font-medium text-slate-700">
                  NIS / NSS / NDS
                </label>
                <input
                  id="sp-nis"
                  type="text"
                  maxLength={50}
                  value={schoolForm.nisNssNds}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, nisNssNds: e.target.value }))}
                  placeholder="301020822037"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sp-address" className="block text-xs font-medium text-slate-700">
                  Alamat Sekolah
                </label>
                <input
                  id="sp-address"
                  type="text"
                  maxLength={250}
                  value={schoolForm.address}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="JL. RADIO CILILIN"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-village" className="block text-xs font-medium text-slate-700">
                  Kelurahan / Desa
                </label>
                <input
                  id="sp-village"
                  type="text"
                  maxLength={100}
                  value={schoolForm.village}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, village: e.target.value }))}
                  placeholder="Cililin"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-district" className="block text-xs font-medium text-slate-700">
                  Kecamatan
                </label>
                <input
                  id="sp-district"
                  type="text"
                  maxLength={100}
                  value={schoolForm.district}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, district: e.target.value }))}
                  placeholder="Kec. Cililin"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-city" className="block text-xs font-medium text-slate-700">
                  Kota / Kabupaten
                </label>
                <input
                  id="sp-city"
                  type="text"
                  maxLength={100}
                  value={schoolForm.city}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder="Kab. Bandung Barat"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-province" className="block text-xs font-medium text-slate-700">
                  Provinsi
                </label>
                <input
                  id="sp-province"
                  type="text"
                  maxLength={100}
                  value={schoolForm.province}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, province: e.target.value }))}
                  placeholder="Prov. Jawa Barat"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-website" className="block text-xs font-medium text-slate-700">
                  Website
                </label>
                <input
                  id="sp-website"
                  type="text"
                  maxLength={200}
                  value={schoolForm.website}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, website: e.target.value }))}
                  placeholder="http://www.sman1cililin.sch.id"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-email" className="block text-xs font-medium text-slate-700">
                  E-mail
                </label>
                <input
                  id="sp-email"
                  type="email"
                  maxLength={200}
                  value={schoolForm.email}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="sman1.cililin@yahoo.com"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-kepsek-name" className="block text-xs font-medium text-slate-700">
                  Nama Kepala Sekolah (untuk TTD Rapor)
                </label>
                <input
                  id="sp-kepsek-name"
                  type="text"
                  maxLength={120}
                  value={schoolForm.principalName}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, principalName: e.target.value }))}
                  placeholder="Husni Mubarok, S.Ag., M.Pd."
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sp-kepsek-nip" className="block text-xs font-medium text-slate-700">
                  NIP Kepala Sekolah
                </label>
                <input
                  id="sp-kepsek-nip"
                  type="text"
                  maxLength={64}
                  value={schoolForm.principalNip}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, principalNip: e.target.value }))}
                  placeholder="197606042010011006"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Identitas Sekolah</span>
            </button>
          </form>
        )}

        {masterSection === 'tahun' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newYearLabel.trim()) {
                  setErrorMsg('Tahun ajaran wajib diisi (contoh: 2027/2028).');
                  return;
                }
                addAcademicYear(newYearLabel.trim(), newSemester, newPhase);
                setNewYearLabel('');
                notify('Tahun ajaran baru berhasil ditambahkan.');
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <h2 className="text-sm font-semibold text-slate-900">Tambah Tahun Ajaran</h2>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Label Tahun Ajaran
                </label>
                <input
                  type="text"
                  value={newYearLabel}
                  onChange={(e) => setNewYearLabel(e.target.value)}
                  placeholder="2027/2028"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Semester</label>
                  <select
                    value={newSemester}
                    onChange={(e) => setNewSemester(e.target.value as 'Ganjil' | 'Genap')}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Fase</label>
                  <select
                    value={newPhase}
                    onChange={(e) => setNewPhase(e.target.value as 'E' | 'F')}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="E">Fase E (Kelas X)</option>
                    <option value="F">Fase F (Kelas XI-XII)</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Tahun Ajaran</span>
              </button>
            </form>

            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {academicYears.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Belum ada data tahun ajaran. Tambahkan tahun ajaran pertama melalui formulir di samping.
                </div>
              ) : (
                academicYears.map((ay) => (
                  <div key={ay.id} className="flex items-center justify-between gap-4 p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-blue-700">
                        <Calendar className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {ay.yearLabel} · Semester {ay.semester}
                        </p>
                        <p className="text-xs text-slate-500">
                          Kurikulum Merdeka Fase {ay.phase} ·{' '}
                          <span className={ay.isActive ? 'font-semibold text-emerald-700' : ''}>
                            {ay.isActive ? 'Aktif Berjalan' : 'Arsip'}
                          </span>
                        </p>
                      </div>
                    </div>
                    {!ay.isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAcademicYear(ay.id);
                          notify(`Tahun ajaran ${ay.yearLabel} (${ay.semester}) diaktifkan.`);
                        }}
                        className="min-h-[40px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        Aktifkan
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {masterSection === 'kelas' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <form
              ref={classFormRef}
              onSubmit={(e) => {
                e.preventDefault();
                const validated = normalizeClassInput({
                  name: newClassName,
                  gradeLevel: newGradeLevel,
                  program: newProgram,
                  homeroomTeacherId: newHomeroomId,
                  academicYearId: newClassYearId || activeYear?.id || '',
                });
                if (!validated.ok) {
                  setErrorMsg(validated.error);
                  return;
                }
                if (editingClassId) {
                  updateClass(editingClassId, validated.data);
                  resetClassForm();
                  notify('Perubahan data kelas berhasil disimpan.');
                } else {
                  addClass(
                    validated.data.name,
                    validated.data.gradeLevel,
                    validated.data.program,
                    validated.data.homeroomTeacherId,
                    validated.data.academicYearId
                  );
                  resetClassForm();
                  notify('Rombongan belajar baru berhasil dibuat.');
                }
              }}
              className={`rounded-2xl border bg-white p-5 space-y-4 ${
                editingClassId ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  {editingClassId ? 'Edit Rombongan Belajar' : 'Tambah Rombongan Belajar'}
                </h2>
                {editingClassId && (
                  <button
                    type="button"
                    onClick={resetClassForm}
                    aria-label="Batal edit kelas"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                )}
              </div>
              <div>
                <label htmlFor="class-name-input" className="block text-xs font-medium text-slate-700">
                  Nama Kelas
                </label>
                <input
                  id="class-name-input"
                  type="text"
                  maxLength={40}
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="Contoh: X-1 atau XI-STEM-1"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <div>
                  <label htmlFor="class-grade-select" className="block text-xs font-medium text-slate-700">
                    Tingkat
                  </label>
                  <select
                    id="class-grade-select"
                    value={newGradeLevel}
                    onChange={(e) => {
                      const nextGrade = Number(e.target.value) as 10 | 11 | 12;
                      setNewGradeLevel(nextGrade);
                      if (nextGrade === 10) {
                        setNewProgram('Tanpa Program');
                      }
                    }}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value={10}>Kelas X</option>
                    <option value={11}>Kelas XI</option>
                    <option value={12}>Kelas XII</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="class-program-select" className="block text-xs font-medium text-slate-700">
                    Program
                  </label>
                  <select
                    id="class-program-select"
                    value={newProgram}
                    onChange={(e) => setNewProgram(e.target.value as SchoolClass['program'])}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="Tanpa Program">Tanpa Program</option>
                    <option value="STEM">STEM</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="class-homeroom-select" className="block text-xs font-medium text-slate-700">
                  Wali Kelas
                </label>
                <select
                  id="class-homeroom-select"
                  value={newHomeroomId}
                  onChange={(e) => setNewHomeroomId(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">Belum ditentukan</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              {academicYears.length > 0 && (
                <div>
                  <label htmlFor="class-year-select" className="block text-xs font-medium text-slate-700">
                    Tahun Ajaran
                  </label>
                  <select
                    id="class-year-select"
                    value={newClassYearId}
                    onChange={(e) => setNewClassYearId(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="">Sesuai tahun aktif</option>
                    {academicYears.map((ay) => (
                      <option key={ay.id} value={ay.id}>
                        {ay.yearLabel} · {ay.semester}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="submit"
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
                >
                  {editingClassId ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Simpan Perubahan</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Tambah Kelas</span>
                    </>
                  )}
                </button>
                {editingClassId && (
                  <button
                    type="button"
                    onClick={resetClassForm}
                    className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {classes.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Belum ada data kelas. Tambahkan rombongan belajar melalui formulir di samping.
                </div>
              ) : (
                classes.map((cls) => {
                  const wali = users.find((u) => u.id === cls.homeroomTeacherId);
                  const ay = academicYears.find((y) => y.id === cls.academicYearId);
                  const count = students.filter((s) => s.classId === cls.id).length;
                  const isEditing = editingClassId === cls.id;
                  return (
                    <div
                      key={cls.id}
                      className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                        isEditing ? 'bg-blue-50/60' : ''
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{cls.name}</p>
                        <p className="text-xs text-slate-500">
                          Tingkat {cls.gradeLevel} ·{' '}
                          {cls.program === 'Tanpa Program' ? 'Tanpa Program' : `Program ${cls.program}`} ·
                          Wali: {wali?.name ?? '-'}
                          {ay ? ` · ${ay.yearLabel}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <span className="font-mono text-xs font-semibold tabular-nums text-blue-700 whitespace-nowrap shrink-0">
                          {count} siswa
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditClass(cls)}
                          aria-label={`Edit kelas ${cls.name}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {masterSection === 'mapel' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <form
              ref={subjectFormRef}
              onSubmit={(e) => {
                e.preventDefault();
                const validated = normalizeSubjectInput({
                  code: newSubCode,
                  name: newSubName,
                  teacherId: newSubTeacherId,
                  hoursPerWeek: newSubHours,
                  kktp: newSubKktp,
                  classIds: newSubClassIds,
                });
                if (!validated.ok) {
                  setErrorMsg(validated.error);
                  return;
                }
                if (editingSubjectId) {
                  updateSubject(editingSubjectId, validated.data);
                  resetSubjectForm();
                  notify('Perubahan mata pelajaran berhasil disimpan.');
                } else {
                  addSubject(
                    validated.data.code,
                    validated.data.name,
                    validated.data.teacherId,
                    validated.data.kktp,
                    validated.data.hoursPerWeek,
                    validated.data.classIds
                  );
                  resetSubjectForm();
                  notify('Mata pelajaran baru berhasil ditambahkan.');
                }
              }}
              className={`rounded-2xl border bg-white p-5 space-y-4 ${
                editingSubjectId ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  {editingSubjectId ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
                </h2>
                {editingSubjectId && (
                  <button
                    type="button"
                    onClick={resetSubjectForm}
                    aria-label="Batal edit mata pelajaran"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="subject-code-input" className="block text-xs font-medium text-slate-700">
                    Kode Mapel
                  </label>
                  <input
                    id="subject-code-input"
                    type="text"
                    maxLength={24}
                    value={newSubCode}
                    onChange={(e) => setNewSubCode(e.target.value)}
                    placeholder="KIM-F11"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="subject-kktp-input" className="block text-xs font-medium text-slate-700">
                    KKTP
                  </label>
                  <input
                    id="subject-kktp-input"
                    type="number"
                    min={50}
                    max={100}
                    value={newSubKktp}
                    onChange={(e) => setNewSubKktp(Number(e.target.value))}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="subject-hours-input" className="block text-xs font-medium text-slate-700">
                    JP/Minggu
                  </label>
                  <input
                    id="subject-hours-input"
                    type="number"
                    min={1}
                    max={20}
                    value={newSubHours}
                    onChange={(e) => setNewSubHours(Number(e.target.value))}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="subject-name-input" className="block text-xs font-medium text-slate-700">
                  Nama Mapel
                </label>
                <input
                  id="subject-name-input"
                  type="text"
                  maxLength={120}
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="Kimia Terapan"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="subject-teacher-select" className="block text-xs font-medium text-slate-700">
                  Guru Pengampu
                </label>
                <select
                  id="subject-teacher-select"
                  value={newSubTeacherId}
                  onChange={(e) => setNewSubTeacherId(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">Belum ditentukan</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              {classes.length > 0 && (
                <div>
                  <span className="block text-xs font-medium text-slate-700">
                    Kelas yang Mengikuti ({newSubClassIds.length})
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {classes.map((cls) => {
                      const checked = newSubClassIds.includes(cls.id);
                      return (
                        <label
                          key={cls.id}
                          className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            checked
                              ? 'border-blue-300 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSubjectClass(cls.id)}
                            className="h-4 w-4 rounded border-slate-300 text-blue-700"
                          />
                          <span className="truncate">{cls.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="submit"
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
                >
                  {editingSubjectId ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Simpan Perubahan</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Simpan Mapel</span>
                    </>
                  )}
                </button>
                {editingSubjectId && (
                  <button
                    type="button"
                    onClick={resetSubjectForm}
                    className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {subjects.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Belum ada mata pelajaran terdaftar. Tambahkan mata pelajaran baru melalui formulir di samping.
                </div>
              ) : (
                subjects.map((sub) => {
                  const guru = users.find((u) => u.id === sub.teacherId);
                  const isEditing = editingSubjectId === sub.id;
                  return (
                    <div
                      key={sub.id}
                      className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                        isEditing ? 'bg-blue-50/60' : ''
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {sub.name} <span className="font-mono text-xs text-slate-500">({sub.code})</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          Pengampu: {guru?.name ?? '-'} · {sub.hoursPerWeek} JP/minggu · {sub.classIds.length} kelas
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 whitespace-nowrap shrink-0">
                          KKTP {sub.kktp}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEditSubject(sub)}
                          aria-label={`Edit mata pelajaran ${sub.name}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'pengguna') {
    const searchNeedle = userSearchQuery.trim().toLowerCase();
    const filteredUsers = users.filter((u) => {
      if (userFilterRole !== 'semua' && u.roleId !== userFilterRole) return false;
      if (userFilterClassId && u.classId !== userFilterClassId) return false;
      if (searchNeedle) {
        const hay = `${u.name} ${u.identifier} ${u.nickname ?? ''} ${u.email ?? ''} ${u.studentBiodata?.nis ?? ''}`.toLowerCase();
        if (!hay.includes(searchNeedle)) return false;
      }
      return true;
    });
    const visibleIds = filteredUsers.map((u) => u.id);
    const selectedVisibleIds = selectedUserIds.filter((id) => visibleIds.includes(id));
    const allVisibleSelected =
      visibleIds.length > 0 && selectedVisibleIds.length === visibleIds.length;
    const someVisibleSelected =
      selectedVisibleIds.length > 0 && selectedVisibleIds.length < visibleIds.length;
    const toggleSelectAllVisible = () => {
      setConfirmBulkDelete(false);
      if (allVisibleSelected) {
        setSelectedUserIds([]);
      } else {
        setSelectedUserIds(visibleIds);
      }
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Data Pengguna & Hak Akses Login
            </h1>
            <p className="text-xs text-slate-600">
              Kelola direktori sekolah dan setujui akun Google / belajar.id untuk setiap peran.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setPenggunaSection('direktori')}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                penggunaSection === 'direktori'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Data Direktori ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setPenggunaSection('akun')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                penggunaSection === 'akun'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Akun Login (belajar.id)</span>
              {pendingAccountCount > 0 && (
                <span className="font-mono text-[11px] font-bold text-amber-700">
                  ({pendingAccountCount})
                </span>
              )}
            </button>
          </div>
        </div>

        {penggunaSection === 'akun' ? (
          <AccountAccessManager />
        ) : (
          <>
            {feedbackMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                {feedbackMsg}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 self-start">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setUserEntryMode('manual');
                  setErrorMsg(null);
                }}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  userEntryMode === 'manual'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manual
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserEntryMode('import');
                  setErrorMsg(null);
                }}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  userEntryMode === 'import'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Import Siswa
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserEntryMode('email_import');
                  setErrorMsg(null);
                }}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  userEntryMode === 'email_import'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Upload Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserEntryMode('nickname_import');
                  setErrorMsg(null);
                }}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  userEntryMode === 'nickname_import'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Upload Panggilan
              </button>
            </div>

            {userEntryMode === 'manual' && (
              <form
                ref={userFormRef}
                onSubmit={(e) => {
                  e.preventDefault();
                  const isStudentRole = newUserRole === 'siswa';
                  if (isStudentRole) {
                    if (!newUserName.trim() || !newUserIdentifier.trim()) {
                      setErrorMsg('Nama lengkap dan NISN wajib diisi.');
                      return;
                    }
                  } else if (!newUserName.trim() || !newUserIdentifier.trim() || !newUserEmail.trim()) {
                    setErrorMsg('Nama, NIP/NISN/NIK, dan email wajib diisi.');
                    return;
                  }

                  const cleanEmail = newUserEmail.trim();
                  if (isStudentRole && cleanEmail && (!cleanEmail.includes('@') || !cleanEmail.includes('.'))) {
                    setErrorMsg('Format email siswa tidak valid.');
                    return;
                  }

                  const cleanBiodata = isStudentRole
                    ? normalizeStudentBiodata(newUserBiodata)
                    : undefined;
                  const cleanGender =
                    isStudentRole && (newUserGender === 'L' || newUserGender === 'P')
                      ? newUserGender
                      : undefined;
                  const cleanNickname = isStudentRole ? newUserNickname.trim() : '';

                  if (editingUserId) {
                    updateUser(editingUserId, {
                      roleId: newUserRole,
                      name: newUserName.trim(),
                      identifier: newUserIdentifier.trim(),
                      email: cleanEmail,
                      nickname: cleanNickname,
                      classId:
                        newUserRole === 'siswa' || newUserRole === 'walikelas' ? newUserClassId : '',
                      childId: newUserRole === 'ortu' ? newUserChildId : '',
                      gender: cleanGender,
                      studentBiodata: isStudentRole ? cleanBiodata ?? {} : {},
                    });
                    resetUserForm();
                    notify('Perubahan data pengguna dan biodata berhasil disimpan.');
                  } else {
                    addUser({
                      roleId: newUserRole,
                      name: newUserName.trim(),
                      identifier: newUserIdentifier.trim(),
                      email: cleanEmail || undefined,
                      nickname: cleanNickname || undefined,
                      classId:
                        newUserRole === 'siswa' || newUserRole === 'walikelas'
                          ? newUserClassId
                          : undefined,
                      childId: newUserRole === 'ortu' ? newUserChildId : undefined,
                      gender: cleanGender,
                      studentBiodata: cleanBiodata,
                    });
                    resetUserForm();
                    notify('Pengguna baru berhasil didaftarkan ke sistem.');
                  }
                }}
                className={`space-y-3.5 ${
                  editingUserId ? 'rounded-xl border border-blue-200 bg-blue-50/30 p-3' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {editingUserId ? 'Edit Pengguna & Biodata' : 'Registrasi Pengguna Baru'}
                  </h2>
                  {editingUserId ? (
                    <button
                      type="button"
                      onClick={resetUserForm}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Batal</span>
                    </button>
                  ) : (
                    newUserRole === 'siswa' && (
                      <button
                        type="button"
                        onClick={() => setUserEntryMode('import')}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Import Excel →
                      </button>
                    )
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Peran (Role)</label>
                  <select
                    value={newUserRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as RoleId;
                      setNewUserRole(nextRole);
                      if (nextRole !== 'siswa') {
                        setShowBiodataFields(false);
                      }
                    }}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="siswa">Siswa</option>
                    <option value="guru">Guru Mata Pelajaran</option>
                    <option value="walikelas">Wali Kelas</option>
                    <option value="ortu">Orang Tua / Wali Murid</option>
                    <option value="admin">Admin Sekolah</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nama Lengkap</label>
                  <input
                    type="text"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="Contoh: Naufal Alfi Al Jawi"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {newUserRole === 'siswa' ? 'NISN' : 'NIP / NISN / NIK'}
                  </label>
                  <input
                    type="text"
                    value={newUserIdentifier}
                    onChange={(e) => setNewUserIdentifier(e.target.value)}
                    placeholder="0088899509"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="user-email-input" className="block text-xs font-medium text-slate-700">
                    {newUserRole === 'siswa' ? 'Email (Opsional · belajar.id)' : 'Email'}
                  </label>
                  <input
                    id="user-email-input"
                    type="email"
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    placeholder={newUserRole === 'siswa' ? 'nama@sma.belajar.id' : 'nama@sekolah.sch.id'}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  />
                </div>

                {newUserRole === 'siswa' && (
                  <div>
                    <label htmlFor="user-nickname-input" className="block text-xs font-medium text-slate-700">
                      Nama Panggilan (Opsional)
                    </label>
                    <input
                      id="user-nickname-input"
                      type="text"
                      maxLength={80}
                      value={newUserNickname}
                      onChange={(e) => setNewUserNickname(e.target.value)}
                      placeholder="Contoh: Naufal"
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    />
                  </div>
                )}

                {(newUserRole === 'siswa' || newUserRole === 'walikelas') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Kelas</label>
                    <select
                      value={newUserClassId}
                      onChange={(e) => setNewUserClassId(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="">Pilih Kelas</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {newUserRole === 'ortu' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Relasi Anak (Siswa)</label>
                    <select
                      value={newUserChildId}
                      onChange={(e) => setNewUserChildId(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="">Pilih Siswa</option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.identifier})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {newUserRole === 'siswa' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowBiodataFields((prev) => !prev)}
                      className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
                    >
                      <span>Lengkapi Biodata Rapor (17 Butir)</span>
                      {showBiodataFields ? (
                        <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      )}
                    </button>

                    {showBiodataFields && (
                      <StudentBiodataFields
                        gender={newUserGender}
                        onGenderChange={setNewUserGender}
                        biodata={newUserBiodata}
                        onChange={setNewUserBiodata}
                      />
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="submit"
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
                  >
                    {editingUserId ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Simpan Perubahan</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Daftarkan Pengguna</span>
                      </>
                    )}
                  </button>
                  {editingUserId && (
                    <button
                      type="button"
                      onClick={resetUserForm}
                      className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>
            )}

            {userEntryMode === 'import' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Import Data Siswa (Excel)</h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Unduh format Excel terlebih dahulu, isi data siswa & kelengkapan biodata rapor, lalu unggah kembali.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">1. Download Format Excel</p>
                      <p className="text-[11px] text-slate-600">
                        Berisi kolom utama (Nama Lengkap, NISN, Email, Kelas, L/P) plus 21 kolom biodata rapor (NIS, TTL, Agama, Alamat, Asal Sekolah, Data Orang Tua & Wali).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    disabled={isDownloadingTemplate}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 transition-colors"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isDownloadingTemplate ? 'Menyiapkan File...' : 'Download Format Excel (.xlsx)'}
                    </span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="import-default-class"
                      className="block text-xs font-medium text-slate-700"
                    >
                      2. Kelas Default (jika kolom Kelas di Excel kosong)
                    </label>
                    <select
                      id="import-default-class"
                      value={importDefaultClassId}
                      onChange={(e) => setImportDefaultClassId(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="">Tanpa kelas default</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-700">
                      3. Unggah File Excel (.xlsx)
                    </span>
                    <input
                      ref={fileInputRef}
                      id="student-excel-upload"
                      type="file"
                      accept=".xlsx"
                      onChange={handleExcelUpload}
                      className="sr-only"
                    />
                    <label
                      htmlFor="student-excel-upload"
                      className="mt-1 flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-center text-xs font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
                    >
                      <Upload className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                      <span className="truncate">
                        {isReadingExcel
                          ? 'Membaca file Excel...'
                          : importFileName || 'Pilih file Excel (.xlsx)'}
                      </span>
                    </label>
                  </div>

                  {importSheets.length > 1 && (
                    <div>
                      <label
                        htmlFor="import-sheet-select"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Sheet Excel yang dibaca
                      </label>
                      <select
                        id="import-sheet-select"
                        value={importSelectedSheetName}
                        onChange={(e) => {
                          const target = importSheets.find((s) => s.name === e.target.value);
                          if (target) applySelectedSheet(target, true);
                        }}
                        className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                      >
                        {importSheets.map((s) => (
                          <option key={s.name} value={s.name}>
                            {s.name} ({s.rows.length} baris)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-900">
                        Atau Tarik Langsung dari Google Sheets
                      </span>
                      <button
                        type="button"
                        disabled={loadingDriveSheets}
                        onClick={() => void handleLoadDriveSpreadsheets()}
                        className="min-h-[32px] rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
                      >
                        {loadingDriveSheets ? 'Memuat...' : 'Daftar Drive'}
                      </button>
                    </div>

                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={sheetsUrlInput}
                        onChange={(e) => setSheetsUrlInput(e.target.value)}
                        placeholder="Tempel tautan / ID Google Sheets"
                        className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={loadingDriveSheets || !sheetsUrlInput.trim()}
                        onClick={() => void handleOpenGoogleSpreadsheet(sheetsUrlInput)}
                        className="min-h-[36px] rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 shrink-0"
                      >
                        Tarik
                      </button>
                    </div>

                    {driveSheetsList.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) void handleOpenGoogleSpreadsheet(e.target.value);
                        }}
                        className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                      >
                        <option value="">-- Pilih Google Sheets dari Drive --</option>
                        {driveSheetsList.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    )}

                    {activeSheetMeta && activeSheetMeta.sheetTitles.length > 0 && (
                      <div>
                        <label
                          htmlFor="google-sheet-tab-select"
                          className="block text-[11px] font-medium text-blue-900"
                        >
                          Tab pada &ldquo;{activeSheetMeta.title}&rdquo;
                        </label>
                        <select
                          id="google-sheet-tab-select"
                          value={importSelectedSheetName}
                          onChange={(e) => void handleSelectGoogleSheetTab(e.target.value)}
                          className="mt-1 min-h-[36px] w-full rounded-lg border border-blue-200 bg-white px-2.5 text-xs text-slate-900"
                        >
                          {activeSheetMeta.sheetTitles.map((tab) => (
                            <option key={tab} value={tab}>
                              {tab}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
                    {errorMsg}
                  </div>
                )}

                {importPreview && (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">Hasil Pemeriksaan File</span>
                      <button
                        type="button"
                        onClick={clearImportState}
                        className="text-xs font-medium text-slate-500 hover:text-slate-800"
                      >
                        Bersihkan
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2">
                        <p className="font-mono text-base font-bold tabular-nums text-emerald-700">
                          {importPreview.validRows.length}
                        </p>
                        <p className="text-[11px] text-slate-600">Siap diimport</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                        <p
                          className={`font-mono text-base font-bold tabular-nums ${
                            importPreview.errors.length > 0 ? 'text-red-700' : 'text-slate-700'
                          }`}
                        >
                          {importPreview.errors.length}
                        </p>
                        <p className="text-[11px] text-slate-600">Perlu diperbaiki</p>
                      </div>
                    </div>

                    {importClassSummary.length > 0 && (
                      <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-2 text-[11px] text-blue-900">
                        <span className="font-semibold">Distribusi Kelas: </span>
                        {importClassSummary
                          .map(([label, total]) => `${label} (${total} siswa)`)
                          .join(', ')}
                      </div>
                    )}

                    {importPreview.errors.length > 0 && (
                      <div className="max-h-48 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-800 space-y-1">
                        {importPreview.errors.map((err) => (
                          <p key={`${err.rowNumber}-${err.message}`}>
                            <span className="font-semibold">Baris {err.rowNumber}:</span> {err.message}
                          </p>
                        ))}
                      </div>
                    )}

                    {importPreview.validRows.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-slate-700">Pratinjau Data Valid</p>
                        <div className="max-h-40 overflow-y-auto divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                          {importPreview.validRows.slice(0, 8).map((row) => (
                            <div key={row.rowNumber} className="px-2.5 py-1.5 text-[11px]">
                              <p className="font-semibold text-slate-900 truncate">
                                {row.name}{' '}
                                <span className="font-mono font-normal text-slate-500">
                                  ({row.identifier})
                                </span>
                              </p>
                              <p className="text-slate-500 truncate">
                                {row.email || 'Tanpa email'}
                                {row.className ? ` · ${row.className}` : ' · Tanpa kelas'}
                                {row.gender ? ` · ${row.gender}` : ''}
                              </p>
                            </div>
                          ))}
                          {importPreview.validRows.length > 8 && (
                            <p className="px-2.5 py-1.5 text-[11px] font-medium text-slate-500">
                              ...dan {importPreview.validRows.length - 8} siswa lainnya.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleConfirmImport}
                      disabled={importPreview.validRows.length === 0 || isImportingStudents}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isImportingStudents
                          ? 'Menyimpan ke Database...'
                          : `Import ${importPreview.validRows.length} Siswa`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {userEntryMode === 'email_import' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Upload Sumber Email Siswa (Excel)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Unggah file <span className="font-mono">.xlsx</span> yang berisi kolom{' '}
                    <span className="font-semibold">NISN</span> dan{' '}
                    <span className="font-semibold">Email</span>. Sistem akan mencocokkan NISN lalu
                    memperbarui email pada data siswa yang sesuai.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        1. Download Format Excel (Opsional)
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Berisi daftar NISN siswa saat ini agar Anda cukup menempelkan email{' '}
                        <span className="font-mono">belajar.id</span>. File Excel lain juga bisa
                        langsung diunggah asalkan memiliki kolom NISN &amp; Email.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadEmailTemplate}
                    disabled={isDownloadingEmailTemplate}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 transition-colors"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isDownloadingEmailTemplate
                        ? 'Menyiapkan File...'
                        : 'Download Format Email Siswa (.xlsx)'}
                    </span>
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">
                    2. Upload File Sumber Email (.xlsx)
                  </p>
                  <input
                    ref={emailFileInputRef}
                    type="file"
                    accept=".xlsx"
                    onChange={handleEmailExcelUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => emailFileInputRef.current?.click()}
                    disabled={isReadingEmailExcel}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-blue-300 bg-white px-3 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60 transition-colors"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isReadingEmailExcel
                        ? 'Membaca File Excel...'
                        : emailImportFileName
                          ? 'Ganti File Sumber Email'
                          : 'Pilih File Sumber Email (.xlsx)'}
                    </span>
                  </button>

                  {emailImportFileName && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px]">
                        <span className="font-medium text-slate-800 truncate">
                          {emailImportFileName}
                        </span>
                        <button
                          type="button"
                          onClick={clearEmailImportState}
                          className="shrink-0 font-semibold text-slate-500 hover:text-red-600"
                        >
                          Hapus
                        </button>
                      </div>

                      {emailImportSheets.length > 1 && (
                        <div>
                          <label
                            htmlFor="email-import-sheet-select"
                            className="block text-[11px] font-medium text-slate-700"
                          >
                            Pilih Sheet Sumber Email
                          </label>
                          <select
                            id="email-import-sheet-select"
                            value={emailImportSelectedSheetName}
                            onChange={(e) => {
                              const picked = emailImportSheets.find(
                                (s) => s.name === e.target.value
                              );
                              if (picked) {
                                setEmailImportSelectedSheetName(picked.name);
                                setEmailImportRawRows(picked.rows);
                              }
                            }}
                            className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                          >
                            {emailImportSheets.map((s) => (
                              <option key={s.name} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] text-slate-700 select-none">
                    <input
                      type="checkbox"
                      checked={emailOverwriteExisting}
                      onChange={(e) => setEmailOverwriteExisting(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>Timpa email siswa yang sudah terisi</span>
                  </label>
                </div>

                {emailImportPreview && (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-emerald-800">
                          {emailImportPreview.updates.length}
                        </p>
                        <p className="text-[11px] font-medium text-emerald-700">Siap Diperbarui</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-slate-800">
                          {emailImportPreview.unchangedCount +
                            emailImportPreview.skippedExistingCount}
                        </p>
                        <p className="text-[11px] font-medium text-slate-600">Dilewati / Sama</p>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-amber-800">
                          {emailImportPreview.unmatchedRows.length}
                        </p>
                        <p className="text-[11px] font-medium text-amber-700">NISN Tak Cocok</p>
                      </div>
                      <div className="rounded-lg border border-red-200 bg-red-50 px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-red-800">
                          {emailImportPreview.errors.length}
                        </p>
                        <p className="text-[11px] font-medium text-red-700">Baris Bermasalah</p>
                      </div>
                    </div>

                    {emailImportPreview.updates.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-slate-700">
                          Pratinjau Email yang Akan Dimasukkan
                        </p>
                        <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                          {emailImportPreview.updates.slice(0, 10).map((row) => (
                            <div key={row.studentId} className="px-2.5 py-1.5 text-[11px]">
                              <p className="font-semibold text-slate-900 truncate">
                                {row.studentName}{' '}
                                <span className="font-mono font-normal text-slate-500">
                                  ({row.identifier})
                                </span>
                                {row.className ? (
                                  <span className="font-normal text-slate-500">
                                    {' '}
                                    · {row.className}
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-slate-600 truncate">
                                {row.currentEmail ? (
                                  <>
                                    <span className="line-through text-slate-400">
                                      {row.currentEmail}
                                    </span>{' '}
                                    → <span className="font-medium text-emerald-700">{row.newEmail}</span>
                                  </>
                                ) : (
                                  <span className="font-medium text-emerald-700">{row.newEmail}</span>
                                )}
                              </p>
                            </div>
                          ))}
                          {emailImportPreview.updates.length > 10 && (
                            <p className="px-2.5 py-1.5 text-[11px] font-medium text-slate-500">
                              ...dan {emailImportPreview.updates.length - 10} siswa lainnya.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {emailImportPreview.unmatchedRows.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-amber-800">
                          NISN Tidak Ditemukan di Data Siswa
                        </p>
                        <div className="max-h-28 overflow-y-auto divide-y divide-amber-100 rounded-lg border border-amber-200 bg-white text-[11px]">
                          {emailImportPreview.unmatchedRows.slice(0, 8).map((item) => (
                            <div key={`${item.rowNumber}-${item.identifier}`} className="px-2.5 py-1.5">
                              <span className="font-mono font-semibold text-amber-900">
                                Baris {item.rowNumber} ({item.identifier})
                              </span>
                              <span className="text-slate-600"> · {item.email}</span>
                            </div>
                          ))}
                          {emailImportPreview.unmatchedRows.length > 8 && (
                            <p className="px-2.5 py-1 text-amber-700">
                              ...dan {emailImportPreview.unmatchedRows.length - 8} lainnya.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {emailImportPreview.errors.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-red-800">Baris Bermasalah</p>
                        <div className="max-h-28 overflow-y-auto divide-y divide-red-100 rounded-lg border border-red-200 bg-white text-[11px]">
                          {emailImportPreview.errors.slice(0, 8).map((err, idx) => (
                            <div key={`${err.rowNumber}-${idx}`} className="px-2.5 py-1.5 text-red-800">
                              <span className="font-semibold">Baris {err.rowNumber}:</span>{' '}
                              {err.message}
                            </div>
                          ))}
                          {emailImportPreview.errors.length > 8 && (
                            <p className="px-2.5 py-1 text-red-700">
                              ...dan {emailImportPreview.errors.length - 8} lainnya.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleConfirmEmailImport}
                      disabled={emailImportPreview.updates.length === 0 || isApplyingEmails}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isApplyingEmails
                          ? 'Menyimpan Email...'
                          : `Terapkan Email ke ${emailImportPreview.updates.length} Siswa`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {userEntryMode === 'nickname_import' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Upload Nama Panggilan Siswa (Excel)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Unggah file <span className="font-mono">.xlsx</span> yang berisi kolom{' '}
                    <span className="font-semibold">NISN</span> dan{' '}
                    <span className="font-semibold">Nama Panggilan</span>. Sistem akan mencocokkan
                    NISN lalu memasukkan nama panggilan ke data siswa yang sama.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        1. Download Format Excel (Opsional)
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Berisi daftar NISN &amp; nama siswa saat ini agar mudah dilengkapi nama
                        panggilannya. File Excel lain juga bisa langsung diunggah selama memiliki
                        kolom NISN &amp; Nama Panggilan.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadNicknameTemplate}
                    disabled={isDownloadingNicknameTemplate}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 transition-colors"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isDownloadingNicknameTemplate
                        ? 'Menyiapkan File...'
                        : 'Download Format Nama Panggilan (.xlsx)'}
                    </span>
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">
                    2. Upload File Nama Panggilan (.xlsx)
                  </p>
                  <input
                    ref={nicknameFileInputRef}
                    type="file"
                    accept=".xlsx"
                    onChange={handleNicknameExcelUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => nicknameFileInputRef.current?.click()}
                    disabled={isReadingNicknameExcel}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-blue-300 bg-white px-3 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60 transition-colors"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isReadingNicknameExcel
                        ? 'Membaca File Excel...'
                        : nicknameImportFileName
                          ? 'Ganti File Nama Panggilan'
                          : 'Pilih File Nama Panggilan (.xlsx)'}
                    </span>
                  </button>

                  {nicknameImportFileName && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px]">
                        <span className="font-medium text-slate-800 truncate">
                          {nicknameImportFileName}
                        </span>
                        <button
                          type="button"
                          onClick={clearNicknameImportState}
                          className="shrink-0 font-semibold text-slate-500 hover:text-red-600"
                        >
                          Hapus
                        </button>
                      </div>

                      {nicknameImportSheets.length > 1 && (
                        <div>
                          <label
                            htmlFor="nickname-import-sheet-select"
                            className="block text-[11px] font-medium text-slate-700"
                          >
                            Pilih Sheet Nama Panggilan
                          </label>
                          <select
                            id="nickname-import-sheet-select"
                            value={nicknameImportSelectedSheetName}
                            onChange={(e) => {
                              const picked = nicknameImportSheets.find(
                                (s) => s.name === e.target.value
                              );
                              if (picked) {
                                setNicknameImportSelectedSheetName(picked.name);
                                setNicknameImportRawRows(picked.rows);
                              }
                            }}
                            className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                          >
                            {nicknameImportSheets.map((s) => (
                              <option key={s.name} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] text-slate-700 select-none">
                    <input
                      type="checkbox"
                      checked={nicknameOverwriteExisting}
                      onChange={(e) => setNicknameOverwriteExisting(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>Timpa nama panggilan siswa yang sudah terisi</span>
                  </label>
                </div>

                {nicknameImportPreview && (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-emerald-800">
                          {nicknameImportPreview.updates.length}
                        </p>
                        <p className="text-[11px] font-medium text-emerald-700">Siap Diperbarui</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-white px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-slate-800">
                          {nicknameImportPreview.unchangedCount +
                            nicknameImportPreview.skippedExistingCount}
                        </p>
                        <p className="text-[11px] font-medium text-slate-600">Dilewati / Sama</p>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-amber-800">
                          {nicknameImportPreview.unmatchedRows.length}
                        </p>
                        <p className="text-[11px] font-medium text-amber-700">NISN Tak Cocok</p>
                      </div>
                      <div className="rounded-lg border border-red-200 bg-red-50 px-2 py-2">
                        <p className="text-base font-bold tabular-nums text-red-800">
                          {nicknameImportPreview.errors.length}
                        </p>
                        <p className="text-[11px] font-medium text-red-700">Baris Bermasalah</p>
                      </div>
                    </div>

                    {nicknameImportPreview.updates.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-slate-700">
                          Pratinjau Nama Panggilan yang Akan Dimasukkan
                        </p>
                        <div className="max-h-44 overflow-y-auto divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                          {nicknameImportPreview.updates.slice(0, 10).map((row) => (
                            <div key={row.studentId} className="px-2.5 py-1.5 text-[11px]">
                              <p className="font-semibold text-slate-900 truncate">
                                {row.studentName}{' '}
                                <span className="font-mono font-normal text-slate-500">
                                  ({row.identifier})
                                </span>
                                {row.className ? (
                                  <span className="font-normal text-slate-500">
                                    {' '}
                                    · {row.className}
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-slate-600 truncate">
                                {row.currentNickname ? (
                                  <>
                                    <span className="line-through text-slate-400">
                                      {row.currentNickname}
                                    </span>{' '}
                                    → <span className="font-medium text-emerald-700">{row.newNickname}</span>
                                  </>
                                ) : (
                                  <span className="font-medium text-emerald-700">{row.newNickname}</span>
                                )}
                              </p>
                            </div>
                          ))}
                          {nicknameImportPreview.updates.length > 10 && (
                            <p className="px-2.5 py-1.5 text-[11px] font-medium text-slate-500">
                              ...dan {nicknameImportPreview.updates.length - 10} siswa lainnya.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {nicknameImportPreview.unmatchedRows.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-amber-800">
                          NISN Tidak Ditemukan di Data Siswa
                        </p>
                        <div className="max-h-28 overflow-y-auto divide-y divide-amber-100 rounded-lg border border-amber-200 bg-white text-[11px]">
                          {nicknameImportPreview.unmatchedRows.slice(0, 8).map((item) => (
                            <div key={`${item.rowNumber}-${item.identifier}`} className="px-2.5 py-1.5">
                              <span className="font-mono font-semibold text-amber-900">
                                Baris {item.rowNumber} ({item.identifier})
                              </span>
                              <span className="text-slate-600"> · {item.nickname}</span>
                            </div>
                          ))}
                          {nicknameImportPreview.unmatchedRows.length > 8 && (
                            <p className="px-2.5 py-1 text-amber-700">
                              ...dan {nicknameImportPreview.unmatchedRows.length - 8} lainnya.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {nicknameImportPreview.errors.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-red-800">Baris Bermasalah</p>
                        <div className="max-h-28 overflow-y-auto divide-y divide-red-100 rounded-lg border border-red-200 bg-white text-[11px]">
                          {nicknameImportPreview.errors.slice(0, 8).map((err, idx) => (
                            <div key={`${err.rowNumber}-${idx}`} className="px-2.5 py-1.5 text-red-800">
                              <span className="font-semibold">Baris {err.rowNumber}:</span>{' '}
                              {err.message}
                            </div>
                          ))}
                          {nicknameImportPreview.errors.length > 8 && (
                            <p className="px-2.5 py-1 text-red-700">
                              ...dan {nicknameImportPreview.errors.length - 8} lainnya.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleConfirmNicknameImport}
                      disabled={nicknameImportPreview.updates.length === 0 || isApplyingNicknames}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                    >
                      <Users className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isApplyingNicknames
                          ? 'Menyimpan Nama Panggilan...'
                          : `Terapkan Nama Panggilan ke ${nicknameImportPreview.updates.length} Siswa`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { id: 'semua', label: 'Semua' },
                    { id: 'siswa', label: 'Siswa' },
                    { id: 'guru', label: 'Guru' },
                    { id: 'walikelas', label: 'Wali Kelas' },
                    { id: 'ortu', label: 'Orang Tua' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setUserFilterRole(f.id);
                      clearUserSelection();
                      setConfirmDeleteUserId(null);
                    }}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      userFilterRole === f.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Cari nama atau NISN"
                    value={userSearchQuery}
                    onChange={(e) => {
                      setUserSearchQuery(e.target.value);
                      clearUserSelection();
                    }}
                    placeholder="Cari nama / NISN..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 sm:w-44"
                  />
                </div>
                <select
                  aria-label="Filter berdasarkan kelas"
                  value={userFilterClassId}
                  onChange={(e) => {
                    setUserFilterClassId(e.target.value);
                    clearUserSelection();
                    setConfirmDeleteUserId(null);
                  }}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                >
                  <option value="">
                    Semua Kelas (
                    {userFilterRole === 'semua'
                      ? users.length
                      : users.filter((u) => u.roleId === userFilterRole).length}
                    )
                  </option>
                  {classes.map((c) => {
                    const count = users.filter(
                      (u) =>
                        u.classId === c.id &&
                        (userFilterRole === 'semua' || u.roleId === userFilterRole)
                    ).length;
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({count})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {filteredUsers.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someVisibleSelected;
                      }}
                      onChange={toggleSelectAllVisible}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>
                      Pilih semua yang tampil ({filteredUsers.length})
                    </span>
                  </label>

                  {selectedVisibleIds.length > 0 && !confirmBulkDelete && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-blue-700">
                        {selectedVisibleIds.length} dipilih
                      </span>
                      <button
                        type="button"
                        onClick={clearUserSelection}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteUserId(null);
                          setConfirmBulkDelete(true);
                        }}
                        disabled={isDeletingUsers}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus Terpilih ({selectedVisibleIds.length})</span>
                      </button>
                    </div>
                  )}
                </div>

                {confirmBulkDelete && selectedVisibleIds.length > 0 && (
                  <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-medium text-red-900">
                      Hapus <span className="font-bold">{selectedVisibleIds.length}</span> data pengguna terpilih dari database? Tindakan ini tidak dapat dibatalkan.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmBulkDelete(false)}
                        disabled={isDeletingUsers}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmBulkDelete(selectedVisibleIds)}
                        disabled={isDeletingUsers}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isDeletingUsers ? 'Menghapus...' : `Ya, Hapus ${selectedVisibleIds.length}`}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {users.length === 0
                    ? 'Belum ada data pengguna terdaftar. Daftarkan Guru, Siswa, atau Orang Tua melalui formulir di samping.'
                    : 'Tidak ada data pengguna yang cocok dengan filter atau pencarian saat ini.'}
                </div>
              ) : (
                filteredUsers.map((u) => {
                  const cls = classes.find((c) => c.id === u.classId);
                  const child = u.childId ? users.find((s) => s.id === u.childId) : null;
                  const isEditingThis = editingUserId === u.id;
                  const isSelected = selectedVisibleIds.includes(u.id);
                  const isConfirmingDelete = confirmDeleteUserId === u.id;
                  const hasBiodata = Boolean(
                    u.studentBiodata && Object.keys(u.studentBiodata).length > 0
                  );
                  return (
                    <div
                      key={u.id}
                      className={`p-4 space-y-2.5 transition-colors ${
                        isConfirmingDelete
                          ? 'bg-red-50/60'
                          : isEditingThis
                            ? 'bg-blue-50/60'
                            : isSelected
                              ? 'bg-blue-50/30'
                              : ''
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${u.name}`}
                            checked={isSelected}
                            onChange={() => toggleSelectUser(u.id)}
                            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {u.name}
                              {u.roleId === 'siswa' && u.nickname ? (
                                <span className="font-normal text-slate-500"> ({u.nickname})</span>
                              ) : null}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {u.roleId.toUpperCase()} ·{' '}
                              <span className="font-mono tabular-nums">{u.identifier}</span>
                              {u.studentBiodata?.nis ? ` / NIS ${u.studentBiodata.nis}` : ''}
                              {u.email ? ` · ${u.email}` : ''}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600">
                              <span className="font-medium text-blue-700">
                                {cls
                                  ? `Kelas ${cls.name}`
                                  : child
                                    ? `Wali dari ${child.name}`
                                    : 'Sivitas Sekolah'}
                              </span>
                              {u.roleId === 'siswa' && (
                                <>
                                  {' · '}
                                  <span className={hasBiodata ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                                    {hasBiodata ? 'Biodata rapor terisi' : 'Biodata rapor belum lengkap'}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 sm:pl-0">
                          <button
                            type="button"
                            onClick={() => startEditUser(u)}
                            aria-label={`Edit ${u.name}`}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{u.roleId === 'siswa' ? 'Edit / Biodata' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmBulkDelete(false);
                              setConfirmDeleteUserId(isConfirmingDelete ? null : u.id);
                            }}
                            disabled={isDeletingUsers}
                            aria-label={`Hapus ${u.name}`}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-300 hover:bg-red-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>

                      {isConfirmingDelete && (
                        <div className="ml-7 flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-xs font-medium text-red-900">
                            Hapus <span className="font-bold">{u.name}</span> ({u.identifier}) dari database?
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(null)}
                              disabled={isDeletingUsers}
                              className="inline-flex min-h-[36px] items-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSingleUser(u)}
                              disabled={isDeletingUsers}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isDeletingUsers ? 'Menghapus...' : 'Ya, Hapus'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
          </>
        )}
      </div>
    );
  }

  // Tab Bobot Nilai
  const totalW = wAssignment + wQuiz + wExam;

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan Bobot Nilai e-Rapor</h1>
        <p className="text-xs text-slate-600">
          Menentukan persentase kontribusi Tugas LMS, Kuis Online, dan Sumatif Akhir Semester (SAS) pada Nilai Akhir.
        </p>
      </div>

      {feedbackMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {feedbackMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (totalW !== 100) {
            setErrorMsg(`Total bobot harus tepat 100% (saat ini ${totalW}%).`);
            return;
          }
          updateWeights({
            assignmentWeight: wAssignment,
            quizWeight: wQuiz,
            examWeight: wExam,
          });
          notify('Bobot nilai e-Rapor berhasil diperbarui dan disinkronkan.');
        }}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Tugas Formatif LMS (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={wAssignment}
              onChange={(e) => setWAssignment(Number(e.target.value))}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Kuis Online LMS (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={wQuiz}
              onChange={(e) => setWQuiz(Number(e.target.value))}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Sumatif Akhir (SAS) (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={wExam}
              onChange={(e) => setWExam(Number(e.target.value))}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-xs">
          <span className="font-medium text-slate-700">Total Akumulasi Bobot</span>
          <span
            className={`font-mono text-sm font-bold tabular-nums ${
              totalW === 100 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {totalW}%
          </span>
        </div>

        <button
          type="submit"
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>Simpan Konfigurasi Bobot</span>
        </button>
      </form>
    </div>
  );
};
