import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AcademicUser,
  AcademicYear,
  AccessSettings,
  AccountRole,
  AccountStatus,
  AttendanceRecord,
  AttendanceStatus,
  ExtracurricularRecord,
  GradeWeightConfig,
  LearningObjectiveTP,
  LmsAssignment,
  LmsMaterial,
  LmsQuiz,
  LmsSubmission,
  P5Assessment,
  ParentNotification,
  QuizAttempt,
  ReportCardNote,
  RoleId,
  SchoolClass,
  SchoolProfile,
  StudentBiodata,
  StudentGradeRecord,
  Subject,
  UserAccount,
} from '../types/academic';
import { INITIAL_WEIGHTS, ROLES } from '../data/seedData';
import {
  calculateMixedQuizResult,
  isWeightedOrEssayQuiz,
} from '../data/sk1FormativeQuiz';
import {
  isAssignmentLate,
  normalizeSchoolProfileInput,
  normalizeStudentBiodata,
  sortLearningObjectives,
} from '../utils/academicLogic';
import {
  canPreviewRoles,
  getEffectiveAccountStatus,
  isAccountActive,
  isRoleId,
  normalizeDomainList,
} from '../utils/authLogic';
import {
  buildDeterministicSubmissionId,
  isSafeInteractiveUrl,
} from '../utils/interactiveLab';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  buildSupabaseAttemptInsert,
  buildSupabaseQuizInsert,
  buildSupabaseQuizUpdate,
  formatSupabaseQuizError,
  mapSupabaseAttemptRow,
  mapSupabaseQuizRow,
  type SupabaseQuizAttemptRow,
  type SupabaseQuizRow,
} from '../utils/supabaseQuizMapper';
import {
  buildSupabaseAssignmentInsert,
  buildSupabaseAssignmentUpdate,
  buildSupabaseSubmissionInsert,
  formatSupabaseAssignmentError,
  mapSupabaseAssignmentRow,
  mapSupabaseSubmissionRow,
  type SupabaseAssignmentRow,
  type SupabaseSubmissionRow,
} from '../utils/supabaseAssignmentMapper';

const BOOTSTRAP_ADMIN_EMAIL = 'abdulfirdaus72@guru.sma.belajar.id';

interface AcademicState {
  activeRole: RoleId;
  activeUserId: string;
  academicYears: AcademicYear[];
  users: AcademicUser[];
  classes: SchoolClass[];
  subjects: Subject[];
  tps: LearningObjectiveTP[];
  materials: LmsMaterial[];
  assignments: LmsAssignment[];
  submissions: LmsSubmission[];
  quizzes: LmsQuiz[];
  quizAttempts: QuizAttempt[];
  attendances: AttendanceRecord[];
  notifications: ParentNotification[];
  weights: GradeWeightConfig;
  grades: StudentGradeRecord[];
  p5Assessments: P5Assessment[];
  extracurriculars: ExtracurricularRecord[];
  reportNotes: ReportCardNote[];
  schoolProfile: SchoolProfile;
}

interface AcademicContextValue extends AcademicState {
  authReady: boolean;
  authUser: FirebaseUser | null;
  authLoading: boolean;
  authError: string | null;
  isCloudAdmin: boolean;
  currentAccount: UserAccount | null;
  accountStatus: AccountStatus;
  allAccounts: UserAccount[];
  pendingAccountCount: number;
  accessSettings: AccessSettings;
  isAccountLinked: boolean;
  dataLoaded: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  activeUser: AcademicUser;
  hasRegisteredUserForActiveRole: boolean;
  switchRole: (role: RoleId) => void;
  switchPreviewUser: (role: RoleId, userId: string) => void;
  resetDemoData: () => void;
  updateOwnAccountNote: (note: string) => Promise<void>;
  updateAccountAccess: (
    uid: string,
    patch: {
      role: AccountRole;
      status: AccountStatus;
      linkedUserId?: string;
      linkedChildId?: string;
      note?: string;
    }
  ) => Promise<void>;
  deleteAccount: (uid: string) => Promise<void>;
  updateAccessSettings: (settings: AccessSettings) => Promise<void>;
  // Admin actions
  addAcademicYear: (yearLabel: string, semester: 'Ganjil' | 'Genap', phase: 'E' | 'F') => void;
  setActiveAcademicYear: (id: string) => void;
  addClass: (
    name: string,
    gradeLevel: 10 | 11 | 12,
    program: SchoolClass['program'],
    homeroomTeacherId: string,
    academicYearId?: string
  ) => void;
  updateClass: (
    id: string,
    patch: {
      name: string;
      gradeLevel: 10 | 11 | 12;
      program: SchoolClass['program'];
      homeroomTeacherId: string;
      academicYearId?: string;
    }
  ) => void;
  addSubject: (
    code: string,
    name: string,
    teacherId: string,
    kktp: number,
    hoursPerWeek?: number,
    classIds?: string[]
  ) => void;
  updateSubject: (
    id: string,
    patch: {
      code: string;
      name: string;
      teacherId: string;
      kktp: number;
      hoursPerWeek: number;
      classIds?: string[];
    }
  ) => void;
  addUser: (user: Omit<AcademicUser, 'id'>) => void;
  updateUser: (id: string, patch: Partial<Omit<AcademicUser, 'id'>>) => void;
  addUsersBatch: (users: Omit<AcademicUser, 'id'>[]) => Promise<number>;
  updateStudentEmailsBatch: (updates: { id: string; email: string }[]) => Promise<number>;
  updateStudentNicknamesBatch: (updates: { id: string; nickname: string }[]) => Promise<number>;
  deleteUser: (id: string) => Promise<void>;
  deleteUsersBatch: (ids: string[]) => Promise<number>;
  updateSchoolProfile: (profile: SchoolProfile) => void;
  updateWeights: (weights: GradeWeightConfig) => void;
  // Guru LMS actions
  addTP: (subjectId: string, code: string, description: string) => Promise<void>;
  updateTP: (id: string, code: string, description: string) => Promise<void>;
  deleteTP: (id: string) => Promise<void>;
  addMaterial: (material: Omit<LmsMaterial, 'id' | 'publishedAt'>) => void;
  updateMaterial: (
    id: string,
    patch: {
      title: string;
      summary: string;
      resourceType: LmsMaterial['resourceType'];
      tpId: string;
      resourceUrl?: string;
      attachmentName?: string;
    }
  ) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  addAssignment: (assignment: Omit<LmsAssignment, 'id' | 'createdAt'>) => void;
  updateAssignment: (
    id: string,
    patch: {
      title: string;
      instructions: string;
      deadline: string;
      maxScore: number;
      tpId: string;
      interactiveUrl?: string;
      interactiveTitle?: string;
      singleAttempt?: boolean;
    }
  ) => Promise<void>;
  deleteAssignment: (id: string) => Promise<void>;
  addQuiz: (quiz: Omit<LmsQuiz, 'id' | 'createdAt'>) => void;
  updateQuiz: (
    id: string,
    patch: {
      title: string;
      tpId: string;
      durationMinutes: number;
      isPublished: boolean;
      isOpen?: boolean;
      penaltyPerViolation?: number;
      questions: LmsQuiz['questions'];
    }
  ) => Promise<void>;
  toggleQuizOpen: (id: string, isOpen: boolean) => Promise<void>;
  deleteQuiz: (id: string) => Promise<void>;
  clearAllAssignmentsAndQuizzes: () => Promise<{
    deletedAssignments: number;
    deletedSubmissions: number;
    deletedQuizzes: number;
    deletedAttempts: number;
  }>;
  resetQuizAttempts: (attemptIds: string[]) => Promise<number>;
  supabaseQuizNotice: string | null;
  legacyFirestoreQuizCount: number;
  importLegacyFirestoreQuizzes: () => Promise<number>;
  supabaseAssignmentNotice: string | null;
  legacyFirestoreAssignmentCount: number;
  importLegacyFirestoreAssignments: () => Promise<number>;
  gradeSubmission: (submissionId: string, score: number, feedback: string) => void;
  deleteSubmission: (submissionId: string) => Promise<void>;
  // Siswa LMS actions
  submitAssignment: (
    assignmentId: string,
    studentId: string,
    answerText: string,
    attachmentName?: string,
    attachmentUrl?: string,
    options?: {
      autoScore?: number;
      singleAttempt?: boolean;
    }
  ) => Promise<void>;
  submitQuizAttempt: (
    quizId: string,
    studentId: string,
    answers: Record<string, number>,
    violationInfo?: { violationCount: number; violationLog: string[] },
    essayAnswers?: Record<string, string>
  ) => Promise<QuizAttempt>;
  // Presensi actions (auto-notifies parents for S/I/A)
  saveAttendanceBatch: (
    date: string,
    classId: string,
    subjectId: string,
    entries: { studentId: string; status: AttendanceStatus; note?: string }[],
    recordedBy: string
  ) => { notifiedCount: number };
  deleteAttendancesBatch: (
    attendanceIds: string[]
  ) => Promise<{ deletedCount: number; deletedNotifCount: number }>;
  markNotificationRead: (notificationId: string) => void;
  // e-Rapor Guru & Wali Kelas actions
  updateStudentGrade: (
    studentId: string,
    subjectId: string,
    classId: string,
    patch: Partial<
      Pick<StudentGradeRecord, 'sasScore' | 'customDescription' | 'isFinalized' | 'manualTpOverrides'>
    >
  ) => void;
  addExtracurricular: (record: Omit<ExtracurricularRecord, 'id'>) => void;
  deleteExtracurricular: (id: string) => void;
  addP5Assessment: (record: Omit<P5Assessment, 'id'>) => void;
  updateReportNote: (note: ReportCardNote) => void;
}

const EMPTY_SCHOOL_PROFILE: SchoolProfile = {
  schoolName: '',
  educationLevel: 'SMA',
  npsn: '',
  nisNssNds: '',
  address: '',
  village: '',
  district: '',
  city: '',
  province: '',
  website: '',
  email: '',
  principalName: '',
  principalNip: '',
};

function createEmptyState(): AcademicState {
  return {
    activeRole: 'admin',
    activeUserId: '',
    academicYears: [],
    users: [],
    classes: [],
    subjects: [],
    tps: [],
    materials: [],
    assignments: [],
    submissions: [],
    quizzes: [],
    quizAttempts: [],
    attendances: [],
    notifications: [],
    weights: INITIAL_WEIGHTS,
    grades: [],
    p5Assessments: [],
    extracurriculars: [],
    reportNotes: [],
    schoolProfile: EMPTY_SCHOOL_PROFILE,
  };
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

function clampText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

const AcademicContext = createContext<AcademicContextValue | null>(null);

export const AcademicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AcademicState>(createEmptyState);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [currentAccount, setCurrentAccount] = useState<UserAccount | null>(null);
  const [allAccounts, setAllAccounts] = useState<UserAccount[]>([]);
  const [accessSettings, setAccessSettings] = useState<AccessSettings>({
    allowedDomains: [],
    requireDomainMatch: false,
  });
  const [dataLoaded, setDataLoaded] = useState(false);
  const [weightDocId, setWeightDocId] = useState<string | null>(null);
  const [schoolProfileDocId, setSchoolProfileDocId] = useState<string | null>(null);
  const [supabaseQuizNotice, setSupabaseQuizNotice] = useState<string | null>(null);
  const [legacyFirestoreQuizCount, setLegacyFirestoreQuizCount] = useState(0);
  const [supabaseAssignmentNotice, setSupabaseAssignmentNotice] = useState<string | null>(null);
  const [legacyFirestoreAssignmentCount, setLegacyFirestoreAssignmentCount] = useState(0);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  const reportError = (err: unknown, op: OperationType, path: string | null) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const mapAccountDoc = (d: Record<string, unknown>, id: string): UserAccount => {
    const role = String(d.role ?? 'pending') as AccountRole;
    const rawStatus = d.status ? String(d.status) : undefined;
    return {
      uid: String(d.uid ?? id),
      email: String(d.email ?? ''),
      displayName: String(d.displayName ?? d.email ?? 'Pengguna'),
      role,
      status: getEffectiveAccountStatus({ role, status: rawStatus }),
      linkedUserId: d.linkedUserId ? String(d.linkedUserId) : '',
      linkedChildId: d.linkedChildId ? String(d.linkedChildId) : '',
      note: d.note ? String(d.note) : '',
    };
  };

  // Auth Readiness Gate + account bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAuthUser(null);
        setIsCloudAdmin(false);
        setCurrentAccount(null);
        setAllAccounts([]);
        setDataLoaded(false);
        setWeightDocId(null);
        setSchoolProfileDocId(null);
        setState(createEmptyState());
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setAuthError('Email akun Google belum terverifikasi.');
        setAuthUser(null);
        setIsCloudAdmin(false);
        setCurrentAccount(null);
        setAuthReady(true);
        return;
      }

      setAuthError(null);
      setAuthUser(user);

      try {
        const accountRef = doc(db, 'accounts', user.uid);
        const snap = await getDoc(accountRef);
        const isBootstrap = user.email === BOOTSTRAP_ADMIN_EMAIL;

        if (!snap.exists()) {
          const initialRole: AccountRole = isBootstrap ? 'admin' : 'pending';
          const initialStatus: AccountStatus = isBootstrap ? 'active' : 'pending';
          await setDoc(accountRef, {
            uid: user.uid,
            email: clampText(user.email ?? 'user@sekolah.sch.id', 200),
            displayName: clampText(user.displayName || user.email || 'Pengguna', 120),
            role: initialRole,
            status: initialStatus,
            linkedUserId: '',
            linkedChildId: '',
            note: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setCurrentAccount({
            uid: user.uid,
            email: clampText(user.email ?? 'user@sekolah.sch.id', 200),
            displayName: clampText(user.displayName || user.email || 'Pengguna', 120),
            role: initialRole,
            status: initialStatus,
            linkedUserId: '',
            linkedChildId: '',
            note: '',
          });
          setIsCloudAdmin(isBootstrap);
        } else {
          const mapped = mapAccountDoc(snap.data() as Record<string, unknown>, snap.id);
          setCurrentAccount(mapped);
          setIsCloudAdmin(
            isBootstrap || (mapped.role === 'admin' && mapped.status === 'active')
          );
        }
      } catch (err) {
        reportError(err, OperationType.WRITE, `accounts/${user.uid}`);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  // Live listener for current user's account doc + school access settings
  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified) return;

    const isBootstrap = authUser.email === BOOTSTRAP_ADMIN_EMAIL;
    const unsubAccount = onSnapshot(
      doc(db, 'accounts', authUser.uid),
      (snap) => {
        if (snap.exists()) {
          const mapped = mapAccountDoc(snap.data() as Record<string, unknown>, snap.id);
          setCurrentAccount(mapped);
          const nextIsAdmin =
            isBootstrap || (mapped.role === 'admin' && mapped.status === 'active');
          setIsCloudAdmin(nextIsAdmin);
          if (!nextIsAdmin && isRoleId(mapped.role) && mapped.status === 'active') {
            setState((prev) => ({
              ...prev,
              activeRole: mapped.role as RoleId,
              activeUserId: mapped.linkedUserId ?? '',
            }));
          }
        }
      },
      (error) => {
        reportError(error, OperationType.GET, `accounts/${authUser.uid}`);
      }
    );

    const applySettingsSnap = (exists: boolean, d?: Record<string, unknown>) => {
      if (exists && d) {
        setAccessSettings({
          allowedDomains: Array.isArray(d.allowedDomains)
            ? d.allowedDomains.map(String)
            : [],
          requireDomainMatch: Boolean(d.requireDomainMatch),
        });
      } else {
        setAccessSettings({ allowedDomains: [], requireDomainMatch: false });
      }
    };

    let unsubSettings: Unsubscribe | null = null;
    if (isBootstrap) {
      unsubSettings = onSnapshot(
        doc(db, 'access_settings', 'default'),
        (snap) => applySettingsSnap(snap.exists(), snap.data() as Record<string, unknown> | undefined),
        () => applySettingsSnap(false)
      );
    } else {
      void getDoc(doc(db, 'access_settings', 'default'))
        .then((snap) =>
          applySettingsSnap(snap.exists(), snap.data() as Record<string, unknown> | undefined)
        )
        .catch(() => applySettingsSnap(false));
    }

    return () => {
      unsubAccount();
      unsubSettings?.();
    };
  }, [authReady, authUser]);

  // Live accounts list listener for Admins only
  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified || !isCloudAdmin) {
      setAllAccounts([]);
      return;
    }

    const unsub = onSnapshot(
      query(collection(db, 'accounts'), limit(500)),
      (snapshot) => {
        const items = snapshot.docs.map((d) =>
          mapAccountDoc(d.data() as Record<string, unknown>, d.id)
        );
        setAllAccounts(items);
      },
      (error) => {
        reportError(error, OperationType.LIST, 'accounts');
      }
    );
    return unsub;
  }, [authReady, authUser, isCloudAdmin]);

  const effectiveRole: AccountRole =
    isCloudAdmin
      ? 'admin'
      : currentAccount?.role ?? 'pending';

  const accountStatus: AccountStatus = isCloudAdmin
    ? 'active'
    : currentAccount
      ? getEffectiveAccountStatus(currentAccount)
      : 'pending';

  const activeLinkedUserId = currentAccount?.linkedUserId?.trim() ?? '';
  const activeLinkedChildId = currentAccount?.linkedChildId?.trim() ?? '';
  const canAccessSchoolData =
    isCloudAdmin || (currentAccount !== null && isAccountActive(currentAccount));

  // Subscribe to Firestore collections only when Auth is ready & account is active
  useEffect(() => {
    if (!authReady || !authUser || !authUser.emailVerified || !canAccessSchoolData) {
      setDataLoaded(false);
      return;
    }

    const unsubs: Unsubscribe[] = [];
    const roleForQuery: RoleId = isCloudAdmin
      ? 'admin'
      : isRoleId(effectiveRole)
        ? effectiveRole
        : 'siswa';
    const isStaffRole =
      roleForQuery === 'admin' ||
      roleForQuery === 'kepsek' ||
      roleForQuery === 'guru' ||
      roleForQuery === 'walikelas';
    const scopedStudentId =
      roleForQuery === 'siswa'
        ? activeLinkedUserId
        : roleForQuery === 'ortu'
          ? activeLinkedChildId
          : '';

    let isCancelled = false;
    let studentLmsUnsubs: Unsubscribe[] = [];
    let currentStudentLmsClassId: string | null = null;

    const buildQuery = (colName: string, customLimit?: number) => {
      const colRef = collection(db, colName);
      const maxDocs = customLimit ?? (colName === 'academic_users' ? 1500 : 500);
      return query(colRef, limit(maxDocs));
    };

    const buildStudentScopedQuery = (colName: string) => {
      const colRef = collection(db, colName);
      if (isStaffRole) return query(colRef, limit(500));
      if (!scopedStudentId) return null;
      return query(colRef, where('studentId', '==', scopedStudentId), limit(500));
    };

    const subscribeList = <T,>(
      colName: string,
      mapDoc: (raw: Record<string, unknown>, id: string) => T,
      apply: (items: T[]) => void,
      customLimit?: number
    ) => {
      const unsub = onSnapshot(
        buildQuery(colName, customLimit),
        (snapshot) => {
          const items = snapshot.docs.map((d) =>
            mapDoc(d.data() as Record<string, unknown>, d.id)
          );
          apply(items);
          setDataLoaded(true);
        },
        (error) => {
          reportError(error, OperationType.LIST, colName);
        }
      );
      unsubs.push(unsub);
    };

    // One-time read for static/rarely-changing master data on student/parent sessions
    const fetchOrSubscribeStaticList = <T,>(
      colName: string,
      mapDoc: (raw: Record<string, unknown>, id: string) => T,
      apply: (items: T[]) => void,
      customLimit?: number
    ) => {
      if (isStaffRole) {
        subscribeList(colName, mapDoc, apply, customLimit);
        return;
      }
      void getDocs(buildQuery(colName, customLimit))
        .then((snapshot) => {
          if (isCancelled) return;
          const items = snapshot.docs.map((d) =>
            mapDoc(d.data() as Record<string, unknown>, d.id)
          );
          apply(items);
          setDataLoaded(true);
        })
        .catch((error) => {
          if (!isCancelled) reportError(error, OperationType.LIST, colName);
        });
    };

    const attachStudentLmsListeners = (studentClassId: string) => {
      if (isStaffRole || !studentClassId || currentStudentLmsClassId === studentClassId) return;
      currentStudentLmsClassId = studentClassId;
      studentLmsUnsubs.forEach((u) => u());
      studentLmsUnsubs = [];

      const matUnsub = onSnapshot(
        query(collection(db, 'lms_materials'), where('classId', '==', studentClassId), limit(250)),
        (snapshot) => {
          const items: LmsMaterial[] = snapshot.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            return {
              id: String(raw.id ?? d.id),
              subjectId: String(raw.subjectId ?? ''),
              classId: String(raw.classId ?? ''),
              teacherId: String(raw.teacherId ?? ''),
              tpId: String(raw.tpId ?? ''),
              title: String(raw.title ?? ''),
              summary: String(raw.summary ?? ''),
              resourceType: (raw.resourceType as LmsMaterial['resourceType']) ?? 'Teks',
              resourceUrl: raw.resourceUrl ? String(raw.resourceUrl) : undefined,
              attachmentName: raw.attachmentName ? String(raw.attachmentName) : undefined,
              publishedAt: String(raw.publishedAt ?? new Date().toISOString()),
            };
          });
          setState((prev) => ({ ...prev, materials: items }));
          setDataLoaded(true);
        },
        (error) => reportError(error, OperationType.LIST, 'lms_materials')
      );

      studentLmsUnsubs.push(matUnsub);
    };

    const mapAcademicUserDoc = (d: Record<string, unknown>, id: string): AcademicUser => ({
      id: String(d.id ?? id),
      roleId: d.roleId as RoleId,
      name: String(d.name ?? ''),
      identifier: String(d.identifier ?? ''),
      email: d.email ? String(d.email) : undefined,
      nickname: d.nickname ? String(d.nickname) : undefined,
      classId: d.classId ? String(d.classId) : undefined,
      childId: d.childId ? String(d.childId) : undefined,
      gender: d.gender as AcademicUser['gender'],
      studentBiodata:
        d.studentBiodata && typeof d.studentBiodata === 'object'
          ? (d.studentBiodata as StudentBiodata)
          : undefined,
    });

    const subscribeStudentScopedList = <T,>(
      colName: string,
      mapDoc: (raw: Record<string, unknown>, id: string) => T,
      apply: (items: T[]) => void
    ) => {
      const q = buildStudentScopedQuery(colName);
      if (!q) {
        apply([]);
        return;
      }
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const items = snapshot.docs.map((d) =>
            mapDoc(d.data() as Record<string, unknown>, d.id)
          );
          apply(items);
          setDataLoaded(true);
        },
        (error) => {
          reportError(error, OperationType.LIST, colName);
        }
      );
      unsubs.push(unsub);
    };

    fetchOrSubscribeStaticList<AcademicYear>(
      'academic_years',
      (d, id) => ({
        id: String(d.id ?? id),
        yearLabel: String(d.yearLabel ?? ''),
        semester: (d.semester as AcademicYear['semester']) ?? 'Ganjil',
        phase: (d.phase as AcademicYear['phase']) ?? 'F',
        isActive: Boolean(d.isActive),
      }),
      (academicYears) => setState((prev) => ({ ...prev, academicYears }))
    );

    if (isStaffRole) {
      subscribeList<AcademicUser>(
        'academic_users',
        mapAcademicUserDoc,
        (users) => setState((prev) => ({ ...prev, users }))
      );
    } else {
      const mergedMap = new Map<string, AcademicUser>();
      const pushMergedUsers = () => {
        setState((prev) => ({ ...prev, users: Array.from(mergedMap.values()) }));
        setDataLoaded(true);
      };

      void getDocs(
        query(
          collection(db, 'academic_users'),
          where('roleId', 'in', ['admin', 'kepsek', 'guru', 'walikelas']),
          limit(200)
        )
      )
        .then((snapshot) => {
          if (isCancelled) return;
          for (const key of Array.from(mergedMap.keys())) {
            const val = mergedMap.get(key);
            if (val && ['admin', 'kepsek', 'guru', 'walikelas'].includes(val.roleId)) {
              mergedMap.delete(key);
            }
          }
          snapshot.docs.forEach((d) => {
            const user = mapAcademicUserDoc(d.data() as Record<string, unknown>, d.id);
            mergedMap.set(user.id, user);
          });
          pushMergedUsers();
        })
        .catch((error) => {
          if (!isCancelled) reportError(error, OperationType.LIST, 'academic_users');
        });

      if (activeLinkedUserId) {
        const selfUnsub = onSnapshot(
          doc(db, 'academic_users', activeLinkedUserId),
          (snap) => {
            if (snap.exists()) {
              const user = mapAcademicUserDoc(
                snap.data() as Record<string, unknown>,
                snap.id
              );
              mergedMap.set(user.id, user);
              pushMergedUsers();
              if (roleForQuery === 'siswa' && user.classId) {
                attachStudentLmsListeners(user.classId);
              }
            }
          },
          (error) => {
            reportError(error, OperationType.GET, `academic_users/${activeLinkedUserId}`);
          }
        );
        unsubs.push(selfUnsub);
      }

      if (roleForQuery === 'ortu' && activeLinkedChildId && activeLinkedChildId !== activeLinkedUserId) {
        const childUnsub = onSnapshot(
          doc(db, 'academic_users', activeLinkedChildId),
          (snap) => {
            if (snap.exists()) {
              const user = mapAcademicUserDoc(
                snap.data() as Record<string, unknown>,
                snap.id
              );
              mergedMap.set(user.id, user);
              pushMergedUsers();
              if (user.classId) {
                attachStudentLmsListeners(user.classId);
              }
            }
          },
          (error) => {
            reportError(error, OperationType.GET, `academic_users/${activeLinkedChildId}`);
          }
        );
        unsubs.push(childUnsub);
      }
    }

    fetchOrSubscribeStaticList<SchoolClass>(
      'classes',
      (d, id) => ({
        id: String(d.id ?? id),
        name: String(d.name ?? ''),
        gradeLevel: Number(d.gradeLevel ?? 10) as 10 | 11 | 12,
        program: (d.program as SchoolClass['program']) ?? 'Tanpa Program',
        homeroomTeacherId: String(d.homeroomTeacherId ?? ''),
        academicYearId: String(d.academicYearId ?? ''),
      }),
      (classes) => setState((prev) => ({ ...prev, classes }))
    );

    fetchOrSubscribeStaticList<Subject>(
      'subjects',
      (d, id) => ({
        id: String(d.id ?? id),
        code: String(d.code ?? ''),
        name: String(d.name ?? ''),
        teacherId: String(d.teacherId ?? ''),
        classIds: Array.isArray(d.classIds) ? d.classIds.map(String) : [],
        hoursPerWeek: Number(d.hoursPerWeek ?? 4),
        kktp: Number(d.kktp ?? 75),
      }),
      (subjects) => setState((prev) => ({ ...prev, subjects }))
    );

    fetchOrSubscribeStaticList<LearningObjectiveTP>(
      'learning_objectives_tp',
      (d, id) => ({
        id: String(d.id ?? id),
        subjectId: String(d.subjectId ?? ''),
        code: String(d.code ?? ''),
        description: String(d.description ?? ''),
      }),
      (tps) => setState((prev) => ({ ...prev, tps: sortLearningObjectives(tps) }))
    );

    if (isStaffRole) {
      subscribeList<LmsMaterial>(
        'lms_materials',
        (d, id) => ({
          id: String(d.id ?? id),
          subjectId: String(d.subjectId ?? ''),
          classId: String(d.classId ?? ''),
          teacherId: String(d.teacherId ?? ''),
          tpId: String(d.tpId ?? ''),
          title: String(d.title ?? ''),
          summary: String(d.summary ?? ''),
          resourceType: (d.resourceType as LmsMaterial['resourceType']) ?? 'Teks',
          resourceUrl: d.resourceUrl ? String(d.resourceUrl) : undefined,
          attachmentName: d.attachmentName ? String(d.attachmentName) : undefined,
          publishedAt: String(d.publishedAt ?? new Date().toISOString()),
        }),
        (materials) => setState((prev) => ({ ...prev, materials }))
      );

    }

    subscribeStudentScopedList<AttendanceRecord>(
      'attendances',
      (d, id) => ({
        id: String(d.id ?? id),
        date: String(d.date ?? ''),
        classId: String(d.classId ?? ''),
        subjectId: d.subjectId ? String(d.subjectId) : undefined,
        studentId: String(d.studentId ?? ''),
        status: (d.status as AttendanceStatus) ?? 'H',
        note: d.note ? String(d.note) : undefined,
        recordedBy: String(d.recordedBy ?? ''),
      }),
      (attendances) => setState((prev) => ({ ...prev, attendances }))
    );

    if (roleForQuery === 'siswa') {
      setState((prev) => ({ ...prev, notifications: [] }));
    } else {
      subscribeStudentScopedList<ParentNotification>(
        'parent_notifications',
        (d, id) => ({
          id: String(d.id ?? id),
          parentId: String(d.parentId ?? ''),
          studentId: String(d.studentId ?? ''),
          attendanceId: String(d.attendanceId ?? ''),
          date: String(d.date ?? ''),
          status: (d.status as ParentNotification['status']) ?? 'S',
          subjectName: String(d.subjectName ?? ''),
          message: String(d.message ?? ''),
          createdAt: String(d.notifCreatedAt ?? new Date().toISOString()),
          isRead: Boolean(d.isRead),
        }),
        (notifications) => setState((prev) => ({ ...prev, notifications }))
      );
    }

    const applyWeightsSnap = (snapshot: { empty: boolean; docs: { id: string; data: () => unknown }[] }) => {
      if (!snapshot.empty) {
        const first = snapshot.docs[0];
        const d = first.data() as Record<string, unknown>;
        setWeightDocId(first.id);
        setState((prev) => ({
          ...prev,
          weights: {
            assignmentWeight: Number(d.assignmentWeight ?? INITIAL_WEIGHTS.assignmentWeight),
            quizWeight: Number(d.quizWeight ?? INITIAL_WEIGHTS.quizWeight),
            examWeight: Number(d.examWeight ?? INITIAL_WEIGHTS.examWeight),
          },
        }));
      } else {
        setWeightDocId(null);
        setState((prev) => ({ ...prev, weights: INITIAL_WEIGHTS }));
      }
    };

    if (isStaffRole) {
      const weightsUnsub = onSnapshot(
        buildQuery('grade_weights', 1),
        (snapshot) => applyWeightsSnap(snapshot),
        (error) => reportError(error, OperationType.LIST, 'grade_weights')
      );
      unsubs.push(weightsUnsub);
    } else {
      void getDocs(buildQuery('grade_weights', 1))
        .then((snapshot) => {
          if (!isCancelled) applyWeightsSnap(snapshot);
        })
        .catch((error) => {
          if (!isCancelled) reportError(error, OperationType.LIST, 'grade_weights');
        });
    }

    subscribeStudentScopedList<StudentGradeRecord>(
      'grades',
      (d, id) => ({
        id: String(d.id ?? id),
        studentId: String(d.studentId ?? ''),
        subjectId: String(d.subjectId ?? ''),
        classId: String(d.classId ?? ''),
        sasScore: Number(d.sasScore ?? 0),
        manualTpOverrides: (d.manualTpOverrides as Record<string, number>) ?? {},
        customDescription: d.customDescription ? String(d.customDescription) : undefined,
        isFinalized: Boolean(d.isFinalized),
      }),
      (grades) => setState((prev) => ({ ...prev, grades }))
    );

    subscribeStudentScopedList<P5Assessment>(
      'p5_assessments',
      (d, id) => ({
        id: String(d.id ?? id),
        studentId: String(d.studentId ?? ''),
        classId: String(d.classId ?? ''),
        projectTitle: String(d.projectTitle ?? ''),
        dimension: d.dimension as P5Assessment['dimension'],
        rating: (d.rating as P5Assessment['rating']) ?? 'BSH',
        note: String(d.note ?? ''),
      }),
      (p5Assessments) => setState((prev) => ({ ...prev, p5Assessments }))
    );

    subscribeStudentScopedList<ExtracurricularRecord>(
      'extracurriculars',
      (d, id) => ({
        id: String(d.id ?? id),
        studentId: String(d.studentId ?? ''),
        classId: String(d.classId ?? ''),
        activityName: String(d.activityName ?? ''),
        predicate: (d.predicate as ExtracurricularRecord['predicate']) ?? 'Baik',
        description: String(d.description ?? ''),
      }),
      (extracurriculars) => setState((prev) => ({ ...prev, extracurriculars }))
    );

    subscribeStudentScopedList<ReportCardNote>(
      'report_cards',
      (d, id) => ({
        studentId: String(d.studentId ?? id),
        classId: String(d.classId ?? ''),
        homeroomNote: String(d.homeroomNote ?? ''),
        decision: (d.decision as ReportCardNote['decision']) ?? 'Proses Verifikasi',
        verifiedByHomeroom: Boolean(d.verifiedByHomeroom),
        verifiedAt: d.verifiedAt ? String(d.verifiedAt) : undefined,
      }),
      (reportNotes) => setState((prev) => ({ ...prev, reportNotes }))
    );

    const applySchoolProfileSnap = (snapshot: { empty: boolean; docs: { id: string; data: () => unknown }[] }) => {
      if (!snapshot.empty) {
        const first = snapshot.docs[0];
        const d = first.data() as Record<string, unknown>;
        setSchoolProfileDocId(first.id);
        setState((prev) => ({
          ...prev,
          schoolProfile: {
            schoolName: String(d.schoolName ?? ''),
            educationLevel:
              (d.educationLevel as SchoolProfile['educationLevel']) ?? 'SMA',
            npsn: String(d.npsn ?? ''),
            nisNssNds: String(d.nisNssNds ?? ''),
            address: String(d.address ?? ''),
            village: String(d.village ?? ''),
            district: String(d.district ?? ''),
            city: String(d.city ?? ''),
            province: String(d.province ?? ''),
            website: String(d.website ?? ''),
            email: String(d.email ?? ''),
            principalName: String(d.principalName ?? ''),
            principalNip: String(d.principalNip ?? ''),
          },
        }));
      } else {
        setSchoolProfileDocId(null);
        setState((prev) => ({ ...prev, schoolProfile: EMPTY_SCHOOL_PROFILE }));
      }
    };

    if (isStaffRole) {
      const schoolProfileUnsub = onSnapshot(
        buildQuery('school_profile', 1),
        (snapshot) => applySchoolProfileSnap(snapshot),
        (error) => reportError(error, OperationType.LIST, 'school_profile')
      );
      unsubs.push(schoolProfileUnsub);
    } else {
      void getDocs(buildQuery('school_profile', 1))
        .then((snapshot) => {
          if (!isCancelled) applySchoolProfileSnap(snapshot);
        })
        .catch((error) => {
          if (!isCancelled) reportError(error, OperationType.LIST, 'school_profile');
        });
    }

    return () => {
      isCancelled = true;
      unsubs.forEach((u) => u());
      studentLmsUnsubs.forEach((u) => u());
    };
  }, [
    authReady,
    authUser,
    canAccessSchoolData,
    isCloudAdmin,
    effectiveRole,
    activeLinkedUserId,
    activeLinkedChildId,
  ]);

  const activeQuizScopeClassId = (() => {
    const roleForQuery = isCloudAdmin ? 'admin' : effectiveRole;
    if (roleForQuery === 'siswa') {
      return state.users.find((u) => u.id === activeLinkedUserId)?.classId ?? '';
    }
    if (roleForQuery === 'ortu') {
      return state.users.find((u) => u.id === activeLinkedChildId)?.classId ?? '';
    }
    return '';
  })();

  // Assignments, submissions, quizzes & quiz attempts live in Supabase.
  // Google/Firebase Auth remains the identity provider via Third-Party Auth JWT.
  useEffect(() => {
    if (!authReady || !authUser || !canAccessSchoolData) {
      setSupabaseQuizNotice(null);
      setLegacyFirestoreQuizCount(0);
      setSupabaseAssignmentNotice(null);
      setLegacyFirestoreAssignmentCount(0);
      return;
    }
    if (!isSupabaseConfigured) {
      setSupabaseQuizNotice('Konfigurasi Supabase belum tersedia.');
      setSupabaseAssignmentNotice('Konfigurasi Supabase belum tersedia.');
      return;
    }

    const roleForQuery = isCloudAdmin ? 'admin' : effectiveRole;
    const isStaffRole =
      roleForQuery === 'admin' ||
      roleForQuery === 'kepsek' ||
      roleForQuery === 'guru' ||
      roleForQuery === 'walikelas';
    const scopedStudentId =
      roleForQuery === 'ortu'
        ? activeLinkedChildId
        : roleForQuery === 'siswa'
          ? activeLinkedUserId
          : '';

    let isCancelled = false;

    const loadQuizzesAndAttempts = async (checkLegacyCount = false) => {
      try {
        let quizQuery = supabase.from('lms_quizzes').select('*').limit(250);
        if (!isStaffRole && activeQuizScopeClassId) {
          quizQuery = quizQuery.eq('class_id', activeQuizScopeClassId);
        }

        let attemptQuery = supabase.from('quiz_attempts').select('*').limit(1000);
        if (!isStaffRole && scopedStudentId) {
          attemptQuery = attemptQuery.eq('student_id', scopedStudentId);
        }

        const shouldFetchQuizzes = isStaffRole || Boolean(activeQuizScopeClassId);
        const shouldFetchAttempts = isStaffRole || Boolean(scopedStudentId);

        const [quizRes, attemptRes] = await Promise.all([
          shouldFetchQuizzes ? quizQuery : Promise.resolve({ data: [], error: null }),
          shouldFetchAttempts ? attemptQuery : Promise.resolve({ data: [], error: null }),
        ]);

        if (isCancelled) return;

        if (quizRes.error) {
          setSupabaseQuizNotice(formatSupabaseQuizError(quizRes.error, 'memuat'));
          return;
        }
        if (attemptRes.error) {
          setSupabaseQuizNotice(formatSupabaseQuizError(attemptRes.error, 'memuat'));
          return;
        }

        const mappedQuizzes = ((quizRes.data ?? []) as SupabaseQuizRow[]).map(mapSupabaseQuizRow);
        const mappedAttempts = ((attemptRes.data ?? []) as SupabaseQuizAttemptRow[]).map(
          mapSupabaseAttemptRow
        );

        setSupabaseQuizNotice(null);
        setState((prev) => ({
          ...prev,
          quizzes: mappedQuizzes,
          quizAttempts: mappedAttempts,
        }));

        if (isStaffRole && checkLegacyCount) {
          try {
            const legacySnap = await getDocs(query(collection(db, 'lms_quizzes'), limit(250)));
            if (!isCancelled) {
              const existingIds = new Set(mappedQuizzes.map((q) => q.id));
              const unmigrated = legacySnap.docs.filter((d) => !existingIds.has(d.id)).length;
              setLegacyFirestoreQuizCount(unmigrated);
            }
          } catch {
            if (!isCancelled) setLegacyFirestoreQuizCount(0);
          }
        }
      } catch (err) {
        if (!isCancelled) {
          setSupabaseQuizNotice(formatSupabaseQuizError(err, 'memuat'));
        }
      }
    };

    const loadAssignmentsAndSubmissions = async (checkLegacyCount = false) => {
      try {
        let asgQuery = supabase.from('lms_assignments').select('*').limit(250);
        if (!isStaffRole && activeQuizScopeClassId) {
          asgQuery = asgQuery.eq('class_id', activeQuizScopeClassId);
        }

        let subQuery = supabase.from('lms_submissions').select('*').limit(1000);
        if (!isStaffRole && scopedStudentId) {
          subQuery = subQuery.eq('student_id', scopedStudentId);
        }

        const shouldFetchAssignments = isStaffRole || Boolean(activeQuizScopeClassId);
        const shouldFetchSubmissions = isStaffRole || Boolean(scopedStudentId);

        const [asgRes, subRes] = await Promise.all([
          shouldFetchAssignments ? asgQuery : Promise.resolve({ data: [], error: null }),
          shouldFetchSubmissions ? subQuery : Promise.resolve({ data: [], error: null }),
        ]);

        if (isCancelled) return;

        if (asgRes.error) {
          setSupabaseAssignmentNotice(formatSupabaseAssignmentError(asgRes.error, 'memuat'));
          return;
        }
        if (subRes.error) {
          setSupabaseAssignmentNotice(formatSupabaseAssignmentError(subRes.error, 'memuat'));
          return;
        }

        const mappedAssignments = ((asgRes.data ?? []) as SupabaseAssignmentRow[]).map(
          mapSupabaseAssignmentRow
        );
        const mappedSubmissions = ((subRes.data ?? []) as SupabaseSubmissionRow[]).map(
          mapSupabaseSubmissionRow
        );

        setSupabaseAssignmentNotice(null);
        setState((prev) => ({
          ...prev,
          assignments: mappedAssignments,
          submissions: mappedSubmissions,
        }));

        if (isStaffRole && checkLegacyCount) {
          try {
            const legacySnap = await getDocs(query(collection(db, 'lms_assignments'), limit(250)));
            if (!isCancelled) {
              const existingIds = new Set(mappedAssignments.map((a) => a.id));
              const unmigrated = legacySnap.docs.filter((d) => !existingIds.has(d.id)).length;
              setLegacyFirestoreAssignmentCount(unmigrated);
            }
          } catch {
            if (!isCancelled) setLegacyFirestoreAssignmentCount(0);
          }
        }
      } catch (err) {
        if (!isCancelled) {
          setSupabaseAssignmentNotice(formatSupabaseAssignmentError(err, 'memuat'));
        }
      }
    };

    void loadQuizzesAndAttempts(true);
    void loadAssignmentsAndSubmissions(true);

    const channel = supabase
      .channel(`siakad-lms-sync-${roleForQuery}-${activeQuizScopeClassId || 'all'}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lms_quizzes' },
        () => {
          void loadQuizzesAndAttempts(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_attempts' },
        () => {
          void loadQuizzesAndAttempts(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lms_assignments' },
        () => {
          void loadAssignmentsAndSubmissions(false);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lms_submissions' },
        () => {
          void loadAssignmentsAndSubmissions(false);
        }
      )
      .subscribe();

    // Light polling fallback so Mulai/Pause & assignment submissions always sync cleanly on flaky mobile networks
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadQuizzesAndAttempts(false);
        void loadAssignmentsAndSubmissions(false);
      }
    }, 5000);

    return () => {
      isCancelled = true;
      window.clearInterval(pollTimer);
      void supabase.removeChannel(channel);
    };
  }, [
    authReady,
    authUser,
    canAccessSchoolData,
    isCloudAdmin,
    effectiveRole,
    activeLinkedUserId,
    activeLinkedChildId,
    activeQuizScopeClassId,
  ]);

  // Keep Supabase quiz_staff emails synchronized from Firestore accounts when Admin is active
  useEffect(() => {
    if (!authReady || !authUser || !isCloudAdmin || !isSupabaseConfigured || allAccounts.length === 0) {
      return;
    }
    const staffRows = allAccounts
      .filter(
        (acc) =>
          acc.status === 'active' &&
          acc.email &&
          ['admin', 'kepsek', 'guru', 'walikelas'].includes(acc.role)
      )
      .map((acc) => ({
        email: acc.email.trim().toLowerCase(),
        role: acc.role,
        updated_at: new Date().toISOString(),
      }));
    if (staffRows.length === 0) return;

    void supabase
      .from('quiz_staff')
      .upsert(staffRows, { onConflict: 'email' })
      .then(() => undefined);
  }, [authReady, authUser, isCloudAdmin, allAccounts]);

  const signIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const signOut = async () => {
    setAuthError(null);
    await signOutUser();
  };

  const roleDefinition = ROLES.find((r) => r.id === state.activeRole);
  const linkedRecord = activeLinkedUserId
    ? state.users.find((u) => u.id === activeLinkedUserId)
    : undefined;

  const matchedUser = isCloudAdmin
    ? state.users.find((u) => u.id === state.activeUserId && u.roleId === state.activeRole) ??
      state.users.find((u) => u.roleId === state.activeRole)
    : linkedRecord;

  const hasRegisteredUserForActiveRole = Boolean(matchedUser);
  const isAccountLinked = isCloudAdmin
    ? true
    : state.activeRole === 'ortu'
      ? Boolean(activeLinkedChildId || matchedUser?.childId)
      : state.activeRole === 'siswa'
        ? Boolean(activeLinkedUserId)
        : Boolean(activeLinkedUserId || matchedUser || state.activeRole === 'kepsek');

  const activeUser: AcademicUser = matchedUser
    ? state.activeRole === 'ortu' && activeLinkedChildId && !isCloudAdmin
      ? { ...matchedUser, childId: activeLinkedChildId }
      : matchedUser
    : {
        id: !isCloudAdmin ? activeLinkedUserId : '',
        roleId: state.activeRole,
        name:
          !isCloudAdmin && currentAccount?.displayName
            ? currentAccount.displayName
            : roleDefinition?.name ?? 'Pengguna',
        identifier: '—',
        email: authUser?.email ?? '',
        childId:
          !isCloudAdmin && state.activeRole === 'ortu' && activeLinkedChildId
            ? activeLinkedChildId
            : undefined,
      };

  const pendingAccountCount = allAccounts.filter((a) => a.status === 'pending').length;

  const requireOwnerUid = (): string => {
    if (!authUser) {
      throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
    }
    return authUser.uid;
  };

  const switchRole = (role: RoleId) => {
    if (!canPreviewRoles(isCloudAdmin)) return;
    const firstUser = state.users.find((u) => u.roleId === role);
    setState((prev) => ({
      ...prev,
      activeRole: role,
      activeUserId: firstUser?.id ?? '',
    }));
  };

  const switchPreviewUser = (role: RoleId, userId: string) => {
    if (!canPreviewRoles(isCloudAdmin)) return;
    const targetUser = state.users.find((u) => u.id === userId && u.roleId === role);
    if (!targetUser) return;
    setState((prev) => ({
      ...prev,
      activeRole: role,
      activeUserId: targetUser.id,
    }));
  };

  const updateOwnAccountNote = async (note: string) => {
    const uid = requireOwnerUid();
    await updateDoc(doc(db, 'accounts', uid), {
      note: clampText(note, 200),
      updatedAt: serverTimestamp(),
    });
  };

  const updateAccountAccess = async (
    uid: string,
    patch: {
      role: AccountRole;
      status: AccountStatus;
      linkedUserId?: string;
      linkedChildId?: string;
      note?: string;
    }
  ) => {
    if (!isCloudAdmin) {
      throw new Error('Hanya Admin yang dapat mengubah hak akses akun.');
    }
    await updateDoc(doc(db, 'accounts', uid), {
      role: patch.role,
      status: patch.status,
      linkedUserId: clampText(patch.linkedUserId ?? '', 128),
      linkedChildId: clampText(patch.linkedChildId ?? '', 128),
      note: clampText(patch.note ?? '', 200),
      updatedAt: serverTimestamp(),
    });
  };

  const deleteAccount = async (uid: string) => {
    if (!isCloudAdmin) {
      throw new Error('Hanya Admin yang dapat menghapus akun.');
    }
    if (authUser?.uid === uid) {
      throw new Error('Anda tidak dapat menghapus akun Admin yang sedang aktif.');
    }
    await deleteDoc(doc(db, 'accounts', uid));
  };

  const updateAccessSettings = async (settings: AccessSettings) => {
    if (!isCloudAdmin) {
      throw new Error('Hanya Admin yang dapat mengubah pengaturan domain sekolah.');
    }
    const ownerUid = requireOwnerUid();
    const cleanDomains = normalizeDomainList(settings.allowedDomains.join(','));
    const ref = doc(db, 'access_settings', 'default');
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        allowedDomains: cleanDomains,
        requireDomainMatch: Boolean(settings.requireDomainMatch),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        allowedDomains: cleanDomains,
        requireDomainMatch: Boolean(settings.requireDomainMatch),
        ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    setAccessSettings({
      allowedDomains: cleanDomains,
      requireDomainMatch: Boolean(settings.requireDomainMatch),
    });
  };

  const resetDemoData = () => {
    if (!authUser || !isCloudAdmin) return;
    const refs = [
      ...state.academicYears.map((x) => doc(db, 'academic_years', x.id)),
      ...state.users.map((x) => doc(db, 'academic_users', x.id)),
      ...state.classes.map((x) => doc(db, 'classes', x.id)),
      ...state.subjects.map((x) => doc(db, 'subjects', x.id)),
      ...state.tps.map((x) => doc(db, 'learning_objectives_tp', x.id)),
      ...state.materials.map((x) => doc(db, 'lms_materials', x.id)),
      ...state.attendances.map((x) => doc(db, 'attendances', x.id)),
      ...state.notifications.map((x) => doc(db, 'parent_notifications', x.id)),
      ...state.grades.map((x) => doc(db, 'grades', x.id)),
      ...state.p5Assessments.map((x) => doc(db, 'p5_assessments', x.id)),
      ...state.extracurriculars.map((x) => doc(db, 'extracurriculars', x.id)),
      ...state.reportNotes.map((x) => doc(db, 'report_cards', x.studentId)),
      ...(weightDocId ? [doc(db, 'grade_weights', weightDocId)] : []),
      ...(schoolProfileDocId ? [doc(db, 'school_profile', schoolProfileDocId)] : []),
    ];

    void (async () => {
      try {
        for (let i = 0; i < refs.length; i += 400) {
          const batch = writeBatch(db);
          refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
          await batch.commit();
        }
      } catch (err) {
        reportError(err, OperationType.DELETE, 'school_reset');
      }
    })();
  };

  const addAcademicYear = (
    yearLabel: string,
    semester: 'Ganjil' | 'Genap',
    phase: 'E' | 'F'
  ) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('ay');
    const isFirst = state.academicYears.length === 0;
    const label = clampText(yearLabel, 30);

    void (async () => {
      try {
        await setDoc(doc(db, 'academic_years', id), {
          id,
          yearLabel: label,
          semester,
          phase,
          isActive: isFirst,
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportError(err, OperationType.CREATE, `academic_years/${id}`);
      }
    })();
  };

  const setActiveAcademicYear = (id: string) => {
    requireOwnerUid();
    void (async () => {
      try {
        const batch = writeBatch(db);
        state.academicYears.forEach((ay) => {
          batch.update(doc(db, 'academic_years', ay.id), {
            isActive: ay.id === id,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (err) {
        reportError(err, OperationType.UPDATE, `academic_years/${id}`);
      }
    })();
  };

  const addClass = (
    name: string,
    gradeLevel: 10 | 11 | 12,
    program: SchoolClass['program'],
    homeroomTeacherId: string,
    academicYearId?: string
  ) => {
    const ownerUid = requireOwnerUid();
    const activeAy = state.academicYears.find((ay) => ay.isActive) ?? state.academicYears[0];
    const id = makeDocId('cls');
    const cleanName = clampText(name, 40);

    void (async () => {
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'classes', id), {
          id,
          name: cleanName,
          gradeLevel,
          program,
          homeroomTeacherId: clampText(homeroomTeacherId, 128),
          academicYearId: clampText(academicYearId || activeAy?.id || '', 128),
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        state.subjects.forEach((subj) => {
          const nextClassIds = Array.from(new Set([...subj.classIds, id])).slice(0, 50);
          batch.update(doc(db, 'subjects', subj.id), {
            classIds: nextClassIds,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (err) {
        reportError(err, OperationType.CREATE, `classes/${id}`);
      }
    })();
  };

  const updateClass = (
    id: string,
    patch: {
      name: string;
      gradeLevel: 10 | 11 | 12;
      program: SchoolClass['program'];
      homeroomTeacherId: string;
      academicYearId?: string;
    }
  ) => {
    requireOwnerUid();
    const existing = state.classes.find((c) => c.id === id);
    const cleanName = clampText(patch.name, 40);
    const cleanHomeroomId = clampText(patch.homeroomTeacherId, 128);
    const cleanAcademicYearId = clampText(
      patch.academicYearId ?? existing?.academicYearId ?? '',
      128
    );

    void (async () => {
      try {
        await updateDoc(doc(db, 'classes', id), {
          name: cleanName,
          gradeLevel: patch.gradeLevel,
          program: patch.program,
          homeroomTeacherId: cleanHomeroomId,
          academicYearId: cleanAcademicYearId,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportError(err, OperationType.UPDATE, `classes/${id}`);
      }
    })();
  };

  const addSubject = (
    code: string,
    name: string,
    teacherId: string,
    kktp: number,
    hoursPerWeek = 4,
    selectedClassIds?: string[]
  ) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('sub');
    const cleanCode = clampText(code.toUpperCase(), 24);
    const cleanName = clampText(name, 120);
    const clampedKktp = Math.max(50, Math.min(100, Math.round(kktp)));
    const clampedHours = Math.max(1, Math.min(20, Math.round(hoursPerWeek)));
    const classIds = (selectedClassIds ?? state.classes.map((c) => c.id)).slice(0, 50);

    void (async () => {
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'subjects', id), {
          id,
          code: cleanCode,
          name: cleanName,
          teacherId: clampText(teacherId, 128),
          classIds,
          hoursPerWeek: clampedHours,
          kktp: clampedKktp,
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const defaultTps = [
          {
            id: makeDocId('tp1'),
            code: 'TP.1',
            description: clampText(`Memahami konsep dasar ${cleanName}`, 400),
          },
          {
            id: makeDocId('tp2'),
            code: 'TP.2',
            description: clampText(`Menerapkan konsep ${cleanName} dalam pemecahan masalah`, 400),
          },
          {
            id: makeDocId('tp3'),
            code: 'TP.3',
            description: clampText(`Mengevaluasi proyek atau studi kasus ${cleanName}`, 400),
          },
        ];
        defaultTps.forEach((tp) => {
          batch.set(doc(db, 'learning_objectives_tp', tp.id), {
            id: tp.id,
            subjectId: id,
            code: tp.code,
            description: tp.description,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (err) {
        reportError(err, OperationType.CREATE, `subjects/${id}`);
      }
    })();
  };

  const updateSubject = (
    id: string,
    patch: {
      code: string;
      name: string;
      teacherId: string;
      kktp: number;
      hoursPerWeek: number;
      classIds?: string[];
    }
  ) => {
    requireOwnerUid();
    const existing = state.subjects.find((s) => s.id === id);
    const cleanCode = clampText(patch.code.toUpperCase(), 24);
    const cleanName = clampText(patch.name, 120);
    const clampedKktp = Math.max(50, Math.min(100, Math.round(patch.kktp)));
    const clampedHours = Math.max(1, Math.min(20, Math.round(patch.hoursPerWeek)));
    const classIds = (patch.classIds ?? existing?.classIds ?? []).slice(0, 50);

    void (async () => {
      try {
        await updateDoc(doc(db, 'subjects', id), {
          code: cleanCode,
          name: cleanName,
          teacherId: clampText(patch.teacherId, 128),
          classIds,
          hoursPerWeek: clampedHours,
          kktp: clampedKktp,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportError(err, OperationType.UPDATE, `subjects/${id}`);
      }
    })();
  };

  const addUser = (user: Omit<AcademicUser, 'id'>) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('u');
    const cleanBiodata = normalizeStudentBiodata(user.studentBiodata);
    const cleanEmail = clampText(user.email ?? '', 200);
    const cleanNickname = clampText(user.nickname ?? '', 80);
    const payload: Record<string, unknown> = {
      id,
      roleId: user.roleId,
      name: clampText(user.name, 120),
      identifier: clampText(user.identifier, 64),
      ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanEmail) payload.email = cleanEmail;
    if (cleanNickname) payload.nickname = cleanNickname;
    if (user.classId) payload.classId = clampText(user.classId, 128);
    if (user.childId) payload.childId = clampText(user.childId, 128);
    if (user.gender) payload.gender = user.gender;
    if (cleanBiodata) payload.studentBiodata = cleanBiodata;

    void (async () => {
      try {
        await setDoc(doc(db, 'academic_users', id), payload);
      } catch (err) {
        reportError(err, OperationType.CREATE, `academic_users/${id}`);
      }
    })();
  };

  const updateUser = (id: string, patch: Partial<Omit<AcademicUser, 'id'>>) => {
    requireOwnerUid();
    const updateData: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.roleId !== undefined) updateData.roleId = patch.roleId;
    if (patch.name !== undefined) updateData.name = clampText(patch.name, 120);
    if (patch.identifier !== undefined) updateData.identifier = clampText(patch.identifier, 64);
    if (patch.email !== undefined) {
      const cleanEmail = clampText(patch.email, 200);
      updateData.email = cleanEmail || deleteField();
    }
    if (patch.nickname !== undefined) {
      const cleanNickname = clampText(patch.nickname, 80);
      updateData.nickname = cleanNickname || deleteField();
    }
    if (patch.classId !== undefined) {
      updateData.classId = patch.classId ? clampText(patch.classId, 128) : deleteField();
    }
    if (patch.childId !== undefined) {
      updateData.childId = patch.childId ? clampText(patch.childId, 128) : deleteField();
    }
    if (patch.gender !== undefined) {
      updateData.gender = patch.gender || deleteField();
    }
    if (patch.studentBiodata !== undefined) {
      const cleanBiodata = normalizeStudentBiodata(patch.studentBiodata);
      updateData.studentBiodata = cleanBiodata ?? deleteField();
    }

    void (async () => {
      try {
        await updateDoc(doc(db, 'academic_users', id), updateData);
      } catch (err) {
        reportError(err, OperationType.UPDATE, `academic_users/${id}`);
      }
    })();
  };

  const formatBatchError = (err: unknown, savedCount: number): string => {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
    const message = err instanceof Error ? err.message : String(err);
    const partialNote =
      savedCount > 0 ? ` (${savedCount} siswa pertama sudah tersimpan sebelum kendala terjadi.)` : '';

    if (code === 'permission-denied' || message.includes('permission-denied')) {
      return `Akses tulis ke database ditolak (permission-denied). Pastikan akun Google sudah terverifikasi dan memiliki hak akses.${partialNote}`;
    }
    if (code === 'resource-exhausted' || message.includes('resource-exhausted')) {
      return `Kuota penulisan database sementara penuh (resource-exhausted). Coba import dalam kelompok lebih kecil beberapa saat lagi.${partialNote}`;
    }
    if (code === 'invalid-argument' || message.includes('invalid-argument')) {
      return `Ada format data siswa yang tidak sesuai batas database (invalid-argument). Periksa panjang teks dan kolom wajib.${partialNote}`;
    }
    if (code === 'unauthenticated' || message.includes('unauthenticated')) {
      return `Sesi login telah berakhir. Silakan keluar dan masuk kembali dengan Google sebelum mengimport.${partialNote}`;
    }
    if (code === 'unavailable' || code === 'deadline-exceeded') {
      return `Koneksi ke database sedang terganggu (${code}). Periksa jaringan internet lalu coba lagi.${partialNote}`;
    }
    return `Gagal menyimpan data siswa ke database${code ? ` (${code})` : ''}: ${message}${partialNote}`;
  };

  const addUsersBatch = async (usersToCreate: Omit<AcademicUser, 'id'>[]): Promise<number> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu sebelum mengimport siswa.');
    }
    const ownerUid = requireOwnerUid();
    if (usersToCreate.length === 0) return 0;

    let savedCount = 0;
    const chunkSize = 200;

    try {
      const nowStamp = Date.now();
      for (let i = 0; i < usersToCreate.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = usersToCreate.slice(i, i + chunkSize);
        chunk.forEach((user, offset) => {
          const rand = Math.random().toString(36).slice(2, 6);
          const id = `u-${nowStamp}-${i + offset}-${rand}`;
          const cleanName = clampText(user.name, 120);
          const cleanIdentifier = clampText(user.identifier, 64);
          if (!cleanName || !cleanIdentifier) {
            throw new Error(`Baris ke-${i + offset + 1} memiliki Nama Lengkap atau NISN kosong.`);
          }
          const cleanBiodata = normalizeStudentBiodata(user.studentBiodata);
          const cleanEmail = clampText(user.email ?? '', 200);
          const cleanNickname = clampText(user.nickname ?? '', 80);
          const cleanClassId = clampText(user.classId ?? '', 128);
          const cleanChildId = clampText(user.childId ?? '', 128);
          const payload: Record<string, unknown> = {
            id,
            roleId: user.roleId,
            name: cleanName,
            identifier: cleanIdentifier,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (cleanEmail) payload.email = cleanEmail;
          if (cleanNickname) payload.nickname = cleanNickname;
          if (cleanClassId) payload.classId = cleanClassId;
          if (cleanChildId) payload.childId = cleanChildId;
          if (user.gender === 'L' || user.gender === 'P') payload.gender = user.gender;
          if (cleanBiodata) payload.studentBiodata = cleanBiodata;
          batch.set(doc(db, 'academic_users', id), payload);
        });
        await batch.commit();
        savedCount += chunk.length;
      }
      return savedCount;
    } catch (err) {
      console.error('Firestore Batch Import Error:', {
        operationType: OperationType.CREATE,
        path: 'academic_users',
        savedCount,
        totalCount: usersToCreate.length,
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatBatchError(err, savedCount));
    }
  };

  const updateStudentEmailsBatch = async (
    updates: { id: string; email: string }[]
  ): Promise<number> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error(
        'Silakan masuk dengan akun Google terverifikasi terlebih dahulu sebelum memperbarui email siswa.'
      );
    }
    requireOwnerUid();
    const cleanUpdates = updates
      .map((item) => ({
        id: item.id.trim(),
        email: clampText(item.email, 200),
      }))
      .filter((item) => item.id.length > 0 && item.id.length <= 128 && item.email.length > 0);
    if (cleanUpdates.length === 0) return 0;

    let updatedCount = 0;
    const chunkSize = 200;

    try {
      for (let i = 0; i < cleanUpdates.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = cleanUpdates.slice(i, i + chunkSize);
        chunk.forEach((item) => {
          batch.update(doc(db, 'academic_users', item.id), {
            email: item.email,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        updatedCount += chunk.length;
      }
      return updatedCount;
    } catch (err) {
      console.error('Firestore Batch Email Update Error:', {
        operationType: OperationType.UPDATE,
        path: 'academic_users',
        updatedCount,
        totalCount: cleanUpdates.length,
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatBatchError(err, updatedCount));
    }
  };

  const updateStudentNicknamesBatch = async (
    updates: { id: string; nickname: string }[]
  ): Promise<number> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error(
        'Silakan masuk dengan akun Google terverifikasi terlebih dahulu sebelum memperbarui nama panggilan siswa.'
      );
    }
    requireOwnerUid();
    const cleanUpdates = updates
      .map((item) => ({
        id: item.id.trim(),
        nickname: clampText(item.nickname, 80),
      }))
      .filter((item) => item.id.length > 0 && item.id.length <= 128 && item.nickname.length > 0);
    if (cleanUpdates.length === 0) return 0;

    let updatedCount = 0;
    const chunkSize = 200;

    try {
      for (let i = 0; i < cleanUpdates.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = cleanUpdates.slice(i, i + chunkSize);
        chunk.forEach((item) => {
          batch.update(doc(db, 'academic_users', item.id), {
            nickname: item.nickname,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        updatedCount += chunk.length;
      }
      return updatedCount;
    } catch (err) {
      console.error('Firestore Batch Nickname Update Error:', {
        operationType: OperationType.UPDATE,
        path: 'academic_users',
        updatedCount,
        totalCount: cleanUpdates.length,
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatBatchError(err, updatedCount));
    }
  };

  const deleteUsersBatch = async (ids: string[]): Promise<number> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error(
        'Silakan masuk dengan akun Google terverifikasi terlebih dahulu sebelum menghapus data pengguna.'
      );
    }
    const cleanIds = Array.from(
      new Set(ids.map((id) => id.trim()).filter((id) => id.length > 0 && id.length <= 128))
    );
    if (cleanIds.length === 0) return 0;

    let deletedCount = 0;
    const chunkSize = 200;

    try {
      for (let i = 0; i < cleanIds.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = cleanIds.slice(i, i + chunkSize);
        chunk.forEach((id) => {
          batch.delete(doc(db, 'academic_users', id));
        });
        await batch.commit();
        deletedCount += chunk.length;
      }
      return deletedCount;
    } catch (err) {
      console.error('Firestore Batch Delete Error:', {
        operationType: OperationType.DELETE,
        path: 'academic_users',
        deletedCount,
        totalCount: cleanIds.length,
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        error: err instanceof Error ? err.message : String(err),
      });
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const message = err instanceof Error ? err.message : String(err);
      const partialNote =
        deletedCount > 0 ? ` (${deletedCount} data sudah terhapus sebelum kendala terjadi.)` : '';
      if (code === 'permission-denied' || message.includes('permission-denied')) {
        throw new Error(
          `Akses hapus ditolak (permission-denied). Pastikan akun memiliki hak akses admin atau pemilik data.${partialNote}`
        );
      }
      if (code === 'resource-exhausted' || message.includes('resource-exhausted')) {
        throw new Error(
          `Kuota database sementara penuh (resource-exhausted). Coba hapus dalam jumlah lebih sedikit.${partialNote}`
        );
      }
      throw new Error(
        `Gagal menghapus data pengguna${code ? ` (${code})` : ''}: ${message}${partialNote}`
      );
    }
  };

  const deleteUser = async (id: string): Promise<void> => {
    await deleteUsersBatch([id]);
  };

  const updateSchoolProfile = (profile: SchoolProfile) => {
    const ownerUid = requireOwnerUid();
    const validated = normalizeSchoolProfileInput(profile);
    if (!validated.ok) return;
    const docId = schoolProfileDocId ?? (isCloudAdmin ? 'default' : ownerUid);

    void (async () => {
      try {
        const ref = doc(db, 'school_profile', docId);
        if (schoolProfileDocId) {
          await updateDoc(ref, {
            ...validated.data,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...validated.data,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        reportError(err, OperationType.WRITE, `school_profile/${docId}`);
      }
    })();
  };

  const updateWeights = (weights: GradeWeightConfig) => {
    const ownerUid = requireOwnerUid();
    const docId = weightDocId ?? (isCloudAdmin ? 'default' : ownerUid);

    void (async () => {
      try {
        const ref = doc(db, 'grade_weights', docId);
        if (weightDocId) {
          await updateDoc(ref, {
            assignmentWeight: weights.assignmentWeight,
            quizWeight: weights.quizWeight,
            examWeight: weights.examWeight,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            assignmentWeight: weights.assignmentWeight,
            quizWeight: weights.quizWeight,
            examWeight: weights.examWeight,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        reportError(err, OperationType.WRITE, `grade_weights/${docId}`);
      }
    })();
  };

  const formatTpError = (err: unknown, action: string): string => {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const message = err instanceof Error ? err.message : String(err);
    if (code === 'permission-denied' || message.includes('permission-denied')) {
      return `Akses ${action} TP ditolak (permission-denied). Pastikan akun Google sudah terverifikasi dan memiliki hak akses.`;
    }
    if (code === 'invalid-argument' || message.includes('invalid-argument')) {
      return `Format data TP tidak sesuai batas database (maks. kode 24 karakter, deskripsi 400 karakter).`;
    }
    return `Gagal ${action} TP${code ? ` (${code})` : ''}: ${message}`;
  };

  const addTP = async (subjectId: string, code: string, description: string): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const ownerUid = requireOwnerUid();
    const cleanSubjectId = clampText(subjectId, 128);
    const cleanCode = clampText(code, 24);
    const cleanDescription = clampText(description, 400);
    if (!cleanSubjectId || !cleanCode || !cleanDescription) {
      throw new Error('Mata pelajaran, kode TP, dan deskripsi TP wajib diisi.');
    }
    const id = makeDocId('tp');
    try {
      await setDoc(doc(db, 'learning_objectives_tp', id), {
        id,
        subjectId: cleanSubjectId,
        code: cleanCode,
        description: cleanDescription,
        ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Firestore Create TP Error:', {
        operationType: OperationType.CREATE,
        path: `learning_objectives_tp/${id}`,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatTpError(err, 'menambahkan'));
    }
  };

  const updateTP = async (id: string, code: string, description: string): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    const cleanCode = clampText(code, 24);
    const cleanDescription = clampText(description, 400);
    if (!cleanId || !cleanCode || !cleanDescription) {
      throw new Error('Kode TP dan deskripsi TP wajib diisi.');
    }
    try {
      await updateDoc(doc(db, 'learning_objectives_tp', cleanId), {
        code: cleanCode,
        description: cleanDescription,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Firestore Update TP Error:', {
        operationType: OperationType.UPDATE,
        path: `learning_objectives_tp/${cleanId}`,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatTpError(err, 'memperbarui'));
    }
  };

  const deleteTP = async (id: string): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    if (!cleanId) return;
    try {
      await deleteDoc(doc(db, 'learning_objectives_tp', cleanId));
    } catch (err) {
      console.error('Firestore Delete TP Error:', {
        operationType: OperationType.DELETE,
        path: `learning_objectives_tp/${cleanId}`,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatTpError(err, 'menghapus'));
    }
  };

  const addMaterial = (material: Omit<LmsMaterial, 'id' | 'publishedAt'>) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('mat');
    const payload: Record<string, unknown> = {
      id,
      subjectId: clampText(material.subjectId, 128),
      classId: clampText(material.classId, 128),
      teacherId: clampText(material.teacherId, 128),
      tpId: clampText(material.tpId, 128),
      title: clampText(material.title, 200),
      summary: clampText(material.summary, 4000),
      resourceType: material.resourceType,
      publishedAt: new Date().toISOString(),
      ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (material.resourceUrl) payload.resourceUrl = clampText(material.resourceUrl, 500);
    if (material.attachmentName) payload.attachmentName = clampText(material.attachmentName, 200);

    void (async () => {
      try {
        await setDoc(doc(db, 'lms_materials', id), payload);
      } catch (err) {
        reportError(err, OperationType.CREATE, `lms_materials/${id}`);
      }
    })();
  };

  const formatMaterialError = (err: unknown, action: string): string => {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const message = err instanceof Error ? err.message : String(err);
    if (code === 'permission-denied' || message.includes('permission-denied')) {
      return `Akses ${action} materi ditolak (permission-denied). Pastikan akun Google sudah terverifikasi dan memiliki hak akses.`;
    }
    if (code === 'invalid-argument' || message.includes('invalid-argument')) {
      return `Format data materi tidak sesuai batas database (maks. judul 200 karakter, ringkasan 4000 karakter).`;
    }
    return `Gagal ${action} materi${code ? ` (${code})` : ''}: ${message}`;
  };

  const updateMaterial = async (
    id: string,
    patch: {
      title: string;
      summary: string;
      resourceType: LmsMaterial['resourceType'];
      tpId: string;
      resourceUrl?: string;
      attachmentName?: string;
    }
  ): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    const cleanTitle = clampText(patch.title, 200);
    const cleanSummary = clampText(patch.summary, 4000);
    if (!cleanId || !cleanTitle || !cleanSummary) {
      throw new Error('Judul dan ringkasan materi wajib diisi.');
    }

    const cleanUrl = clampText(patch.resourceUrl ?? '', 500);
    const cleanAttachment = clampText(patch.attachmentName ?? '', 200);

    try {
      await updateDoc(doc(db, 'lms_materials', cleanId), {
        title: cleanTitle,
        summary: cleanSummary,
        resourceType: patch.resourceType,
        tpId: clampText(patch.tpId, 128),
        resourceUrl: cleanUrl ? cleanUrl : deleteField(),
        attachmentName: cleanAttachment ? cleanAttachment : deleteField(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Firestore Update Material Error:', {
        operationType: OperationType.UPDATE,
        path: `lms_materials/${cleanId}`,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatMaterialError(err, 'memperbarui'));
    }
  };

  const deleteMaterial = async (id: string): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    if (!cleanId) return;
    try {
      await deleteDoc(doc(db, 'lms_materials', cleanId));
    } catch (err) {
      console.error('Firestore Delete Material Error:', {
        operationType: OperationType.DELETE,
        path: `lms_materials/${cleanId}`,
        error: err instanceof Error ? err.message : String(err),
      });
      throw new Error(formatMaterialError(err, 'menghapus'));
    }
  };

  const addAssignment = (assignment: Omit<LmsAssignment, 'id' | 'createdAt'>) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('asg');
    const row = buildSupabaseAssignmentInsert(assignment, id, ownerUid);

    void (async () => {
      try {
        const { data, error } = await supabase
          .from('lms_assignments')
          .insert(row)
          .select('*')
          .single();
        if (error) {
          setSupabaseAssignmentNotice(formatSupabaseAssignmentError(error, 'menyimpan'));
          return;
        }
        const saved = mapSupabaseAssignmentRow((data ?? row) as SupabaseAssignmentRow);
        setSupabaseAssignmentNotice(null);
        setState((prev) => ({
          ...prev,
          assignments: [...prev.assignments.filter((a) => a.id !== saved.id), saved],
        }));
      } catch (err) {
        setSupabaseAssignmentNotice(formatSupabaseAssignmentError(err, 'menyimpan'));
      }
    })();
  };

  const formatLmsItemError = (err: unknown, label: string, action: string): string => {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const message = err instanceof Error ? err.message : String(err);
    if (code === 'permission-denied' || message.includes('permission-denied')) {
      return `Akses ${action} ${label} ditolak (permission-denied). Pastikan akun Google sudah terverifikasi dan memiliki hak akses.`;
    }
    if (code === 'invalid-argument' || message.includes('invalid-argument')) {
      return `Format data ${label} tidak sesuai batas database. Periksa kembali isian formulir.`;
    }
    return `Gagal ${action} ${label}${code ? ` (${code})` : ''}: ${message}`;
  };

  const updateAssignment = async (
    id: string,
    patch: {
      title: string;
      instructions: string;
      deadline: string;
      maxScore: number;
      tpId: string;
      interactiveUrl?: string;
      interactiveTitle?: string;
      singleAttempt?: boolean;
    }
  ): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    const cleanTitle = clampText(patch.title, 200);
    const cleanInstructions = clampText(patch.instructions, 4000);
    if (!cleanId || !cleanTitle || !cleanInstructions) {
      throw new Error('Judul tugas dan instruksi pengerjaan wajib diisi.');
    }
    const rawInteractiveUrl = (patch.interactiveUrl ?? '').trim();
    if (rawInteractiveUrl && !isSafeInteractiveUrl(rawInteractiveUrl)) {
      throw new Error('Tautan simulasi harus berupa jalur /assets/... atau URL https:// yang aman.');
    }
    const payload = buildSupabaseAssignmentUpdate({
      ...patch,
      title: cleanTitle,
      instructions: cleanInstructions,
    });
    const { data, error } = await supabase
      .from('lms_assignments')
      .update(payload)
      .eq('id', cleanId)
      .select('*')
      .single();
    if (error) {
      const msg = formatSupabaseAssignmentError(error, 'memperbarui');
      setSupabaseAssignmentNotice(msg);
      throw new Error(msg);
    }
    const saved = mapSupabaseAssignmentRow(data as SupabaseAssignmentRow);
    setSupabaseAssignmentNotice(null);
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.id === saved.id ? saved : a)),
    }));
  };

  const deleteAssignment = async (id: string): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    if (!cleanId) return;

    // Delete related submissions explicitly first (even if FK ON DELETE CASCADE exists)
    const { error: subError } = await supabase
      .from('lms_submissions')
      .delete()
      .eq('assignment_id', cleanId);
    if (subError) {
      const msg = formatSupabaseAssignmentError(subError, 'menghapus');
      setSupabaseAssignmentNotice(msg);
      throw new Error(msg);
    }

    const { error } = await supabase.from('lms_assignments').delete().eq('id', cleanId);
    if (error) {
      const msg = formatSupabaseAssignmentError(error, 'menghapus');
      setSupabaseAssignmentNotice(msg);
      throw new Error(msg);
    }

    // Best-effort cleanup of any legacy Firestore assignment doc / submissions with matching ID
    try {
      const legacySubSnap = await getDocs(
        query(collection(db, 'lms_submissions'), where('assignmentId', '==', cleanId), limit(500))
      );
      const batch = writeBatch(db);
      legacySubSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'lms_assignments', cleanId));
      await batch.commit();
    } catch {
      // Ignore if legacy Firestore docs do not exist or are unused
    }

    setSupabaseAssignmentNotice(null);
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((a) => a.id !== cleanId),
      submissions: prev.submissions.filter((s) => s.assignmentId !== cleanId),
    }));
  };

  const addQuiz = (quiz: Omit<LmsQuiz, 'id' | 'createdAt'>) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('qz');
    const row = buildSupabaseQuizInsert(quiz, id, ownerUid);

    void (async () => {
      try {
        const { data, error } = await supabase
          .from('lms_quizzes')
          .insert(row)
          .select('*')
          .single();
        if (error) {
          setSupabaseQuizNotice(formatSupabaseQuizError(error, 'menyimpan'));
          return;
        }
        const saved = mapSupabaseQuizRow((data ?? row) as SupabaseQuizRow);
        setSupabaseQuizNotice(null);
        setState((prev) => ({
          ...prev,
          quizzes: [...prev.quizzes.filter((q) => q.id !== saved.id), saved],
        }));
      } catch (err) {
        setSupabaseQuizNotice(formatSupabaseQuizError(err, 'menyimpan'));
      }
    })();
  };

  const updateQuiz = async (
    id: string,
    patch: {
      title: string;
      tpId: string;
      durationMinutes: number;
      isPublished: boolean;
      isOpen?: boolean;
      penaltyPerViolation?: number;
      questions: LmsQuiz['questions'];
    }
  ): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    const cleanTitle = clampText(patch.title, 200);
    if (!cleanId || !cleanTitle) {
      throw new Error('Judul kuis wajib diisi.');
    }
    if (!patch.questions || patch.questions.length === 0) {
      throw new Error('Kuis harus memiliki minimal 1 butir soal.');
    }
    const payload = buildSupabaseQuizUpdate({ ...patch, title: cleanTitle });
    const { data, error } = await supabase
      .from('lms_quizzes')
      .update(payload)
      .eq('id', cleanId)
      .select('*')
      .single();
    if (error) {
      const msg = formatSupabaseQuizError(error, 'memperbarui');
      setSupabaseQuizNotice(msg);
      throw new Error(msg);
    }
    const saved = mapSupabaseQuizRow(data as SupabaseQuizRow);
    setSupabaseQuizNotice(null);
    setState((prev) => ({
      ...prev,
      quizzes: prev.quizzes.map((q) => (q.id === saved.id ? saved : q)),
    }));
  };

  const toggleQuizOpen = async (id: string, isOpen: boolean): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    if (!cleanId) return;
    const payload: Partial<SupabaseQuizRow> = {
      is_open: Boolean(isOpen),
      updated_at: new Date().toISOString(),
    };
    if (isOpen) {
      payload.is_published = true;
    }
    const { data, error } = await supabase
      .from('lms_quizzes')
      .update(payload)
      .eq('id', cleanId)
      .select('*')
      .single();
    if (error) {
      const msg = formatSupabaseQuizError(error, 'memperbarui');
      setSupabaseQuizNotice(msg);
      throw new Error(msg);
    }
    const saved = mapSupabaseQuizRow(data as SupabaseQuizRow);
    setSupabaseQuizNotice(null);
    setState((prev) => ({
      ...prev,
      quizzes: prev.quizzes.map((q) => (q.id === saved.id ? saved : q)),
    }));
  };

  const resetQuizAttempts = async (attemptIds: string[]): Promise<number> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanIds = Array.from(
      new Set(attemptIds.map((id) => id.trim()).filter((id) => id.length > 0 && id.length <= 128))
    );
    if (cleanIds.length === 0) return 0;
    const { error } = await supabase.from('quiz_attempts').delete().in('id', cleanIds);
    if (error) {
      const msg = formatSupabaseQuizError(error, 'mereset');
      setSupabaseQuizNotice(msg);
      throw new Error(msg);
    }
    const idSet = new Set(cleanIds);
    setSupabaseQuizNotice(null);
    setState((prev) => ({
      ...prev,
      quizAttempts: prev.quizAttempts.filter((qa) => !idSet.has(qa.id)),
    }));
    return cleanIds.length;
  };

  const deleteQuiz = async (id: string): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(id, 128);
    if (!cleanId) return;

    // Delete related quiz_attempts explicitly first (even if FK ON DELETE CASCADE exists)
    const { error: attemptsError } = await supabase
      .from('quiz_attempts')
      .delete()
      .eq('quiz_id', cleanId);
    if (attemptsError) {
      const msg = formatSupabaseQuizError(attemptsError, 'menghapus');
      setSupabaseQuizNotice(msg);
      throw new Error(msg);
    }

    const { error } = await supabase.from('lms_quizzes').delete().eq('id', cleanId);
    if (error) {
      const msg = formatSupabaseQuizError(error, 'menghapus');
      setSupabaseQuizNotice(msg);
      throw new Error(msg);
    }

    // Best-effort cleanup of any legacy Firestore quiz doc / attempts with matching ID
    try {
      const legacyAttSnap = await getDocs(
        query(collection(db, 'quiz_attempts'), where('quizId', '==', cleanId), limit(500))
      );
      const batch = writeBatch(db);
      legacyAttSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'lms_quizzes', cleanId));
      await batch.commit();
    } catch {
      // Ignore if legacy Firestore docs do not exist or are unused
    }

    setSupabaseQuizNotice(null);
    setState((prev) => ({
      ...prev,
      quizzes: prev.quizzes.filter((q) => q.id !== cleanId),
      quizAttempts: prev.quizAttempts.filter((qa) => qa.quizId !== cleanId),
    }));
  };

  const clearAllAssignmentsAndQuizzes = async (): Promise<{
    deletedAssignments: number;
    deletedSubmissions: number;
    deletedQuizzes: number;
    deletedAttempts: number;
  }> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }

    const deleteAllFirestoreDocs = async (colName: string): Promise<number> => {
      let deleted = 0;
      for (let round = 0; round < 10; round += 1) {
        const snap = await getDocs(query(collection(db, colName), limit(500)));
        if (snap.empty) break;
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 200) {
          const batch = writeBatch(db);
          docs.slice(i, i + 200).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
        deleted += docs.length;
        if (docs.length < 500) break;
      }
      return deleted;
    };

    const deleteAllSupabaseRows = async (
      tableName: 'lms_submissions' | 'lms_assignments' | 'quiz_attempts' | 'lms_quizzes'
    ): Promise<number> => {
      let deleted = 0;
      const isAssignmentTable = tableName === 'lms_submissions' || tableName === 'lms_assignments';
      for (let round = 0; round < 10; round += 1) {
        const { data, error } = await supabase.from(tableName).select('id').limit(500);
        if (error) {
          throw new Error(
            isAssignmentTable
              ? formatSupabaseAssignmentError(error, 'mengosongkan')
              : formatSupabaseQuizError(error, 'menghapus')
          );
        }
        const ids = ((data ?? []) as Array<{ id?: unknown }>)
          .map((row) => String(row.id ?? '').trim())
          .filter(Boolean);
        if (ids.length === 0) break;
        for (let i = 0; i < ids.length; i += 200) {
          const chunk = ids.slice(i, i + 200);
          const { error: delError } = await supabase.from(tableName).delete().in('id', chunk);
          if (delError) {
            throw new Error(
              isAssignmentTable
                ? formatSupabaseAssignmentError(delError, 'mengosongkan')
                : formatSupabaseQuizError(delError, 'menghapus')
            );
          }
        }
        deleted += ids.length;
        if (ids.length < 500) break;
      }
      return deleted;
    };

    let deletedSubmissions = 0;
    let deletedAssignments = 0;
    let deletedAttempts = 0;
    let deletedQuizzes = 0;

    try {
      deletedSubmissions = await deleteAllSupabaseRows('lms_submissions');
      deletedAssignments = await deleteAllSupabaseRows('lms_assignments');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengosongkan tugas di Supabase.';
      setSupabaseAssignmentNotice(msg);
      throw new Error(msg);
    }

    try {
      deletedAttempts = await deleteAllSupabaseRows('quiz_attempts');
      deletedQuizzes = await deleteAllSupabaseRows('lms_quizzes');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengosongkan kuis online.';
      setSupabaseQuizNotice(msg);
      throw new Error(msg);
    }

    // Best-effort cleanup of any legacy Firestore assignment/quiz docs & submissions/attempts
    try {
      const legacySub = await deleteAllFirestoreDocs('lms_submissions');
      const legacyAsg = await deleteAllFirestoreDocs('lms_assignments');
      deletedSubmissions += legacySub;
      deletedAssignments += legacyAsg;
      setLegacyFirestoreAssignmentCount(0);
    } catch {
      // Non-blocking if legacy Firestore assignment collections are empty/unused
    }
    try {
      await deleteAllFirestoreDocs('quiz_attempts');
      await deleteAllFirestoreDocs('lms_quizzes');
      setLegacyFirestoreQuizCount(0);
    } catch {
      // Non-blocking if legacy Firestore quiz collections are empty/unused
    }

    setSupabaseAssignmentNotice(null);
    setSupabaseQuizNotice(null);
    setState((prev) => ({
      ...prev,
      assignments: [],
      submissions: [],
      quizzes: [],
      quizAttempts: [],
    }));

    return { deletedAssignments, deletedSubmissions, deletedQuizzes, deletedAttempts };
  };

  const importLegacyFirestoreQuizzes = async (): Promise<number> => {
    const ownerUid = requireOwnerUid();
    const legacyQuizSnap = await getDocs(query(collection(db, 'lms_quizzes'), limit(250)));
    if (legacyQuizSnap.empty) {
      setLegacyFirestoreQuizCount(0);
      return 0;
    }

    const quizRows = legacyQuizSnap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return buildSupabaseQuizInsert(
        {
          subjectId: String(raw.subjectId ?? ''),
          classId: String(raw.classId ?? ''),
          tpId: String(raw.tpId ?? ''),
          title: String(raw.title ?? 'Kuis'),
          durationMinutes: Number(raw.durationMinutes ?? 15),
          questions: Array.isArray(raw.questions)
            ? (raw.questions as LmsQuiz['questions'])
            : [],
          isPublished: Boolean(raw.isPublished),
          isOpen: raw.isOpen === true,
          penaltyPerViolation:
            typeof raw.penaltyPerViolation === 'number' ? raw.penaltyPerViolation : 10,
          createdAt: String(raw.quizCreatedAt ?? new Date().toISOString()),
        },
        String(raw.id ?? d.id),
        ownerUid
      );
    });

    const { error: qErr } = await supabase
      .from('lms_quizzes')
      .upsert(quizRows, { onConflict: 'id', ignoreDuplicates: true });
    if (qErr) {
      const msg = formatSupabaseQuizError(qErr, 'menyimpan');
      setSupabaseQuizNotice(msg);
      throw new Error(msg);
    }

    // Copy any legacy quiz attempts that already exist in Firestore (ignore duplicates safely)
    try {
      const legacyAttSnap = await getDocs(query(collection(db, 'quiz_attempts'), limit(1000)));
      if (!legacyAttSnap.empty) {
        const validQuizIds = new Set(quizRows.map((q) => q.id));
        const attRows = legacyAttSnap.docs
          .map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const qId = String(raw.quizId ?? '');
            if (!validQuizIds.has(qId)) return null;
            return buildSupabaseAttemptInsert(
              {
                id: String(raw.id ?? d.id),
                quizId: qId,
                studentId: String(raw.studentId ?? ''),
                answers: (raw.answers as Record<string, number>) ?? {},
                score: Number(raw.score ?? 0),
                rawScore: typeof raw.rawScore === 'number' ? raw.rawScore : undefined,
                correctCount: Number(raw.correctCount ?? 0),
                totalQuestions: Number(raw.totalQuestions ?? 1),
                violationCount:
                  typeof raw.violationCount === 'number' ? raw.violationCount : 0,
                penaltyPoints:
                  typeof raw.penaltyPoints === 'number' ? raw.penaltyPoints : 0,
                violationLog: Array.isArray(raw.violationLog)
                  ? (raw.violationLog as unknown[]).map(String)
                  : undefined,
                submittedAt: String(raw.submittedAt ?? new Date().toISOString()),
              },
              String(raw.ownerUid ?? ownerUid)
            );
          })
          .filter((x): x is SupabaseQuizAttemptRow => x !== null);

        if (attRows.length > 0) {
          await supabase
            .from('quiz_attempts')
            .upsert(attRows, { onConflict: 'quiz_id,student_id', ignoreDuplicates: true });
        }
      }
    } catch {
      // Legacy attempts copy is best-effort
    }

    const [freshQ, freshA] = await Promise.all([
      supabase.from('lms_quizzes').select('*').limit(250),
      supabase.from('quiz_attempts').select('*').limit(1000),
    ]);
    if (!freshQ.error && !freshA.error) {
      setState((prev) => ({
        ...prev,
        quizzes: ((freshQ.data ?? []) as SupabaseQuizRow[]).map(mapSupabaseQuizRow),
        quizAttempts: ((freshA.data ?? []) as SupabaseQuizAttemptRow[]).map(mapSupabaseAttemptRow),
      }));
    }
    setSupabaseQuizNotice(null);
    setLegacyFirestoreQuizCount(0);
    return quizRows.length;
  };

  const importLegacyFirestoreAssignments = async (): Promise<number> => {
    const ownerUid = requireOwnerUid();
    const legacyAsgSnap = await getDocs(query(collection(db, 'lms_assignments'), limit(250)));
    if (legacyAsgSnap.empty) {
      setLegacyFirestoreAssignmentCount(0);
      return 0;
    }

    const asgRows = legacyAsgSnap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return buildSupabaseAssignmentInsert(
        {
          subjectId: String(raw.subjectId ?? ''),
          classId: String(raw.classId ?? ''),
          teacherId: String(raw.teacherId ?? ''),
          tpId: String(raw.tpId ?? ''),
          title: String(raw.title ?? 'Tugas'),
          instructions: String(raw.instructions ?? 'Kerjakan sesuai arahan guru.'),
          deadline: String(raw.deadline ?? ''),
          maxScore: Number(raw.maxScore ?? 100),
          interactiveUrl:
            typeof raw.interactiveUrl === 'string' && raw.interactiveUrl.trim()
              ? raw.interactiveUrl.trim()
              : undefined,
          interactiveTitle:
            typeof raw.interactiveTitle === 'string' && raw.interactiveTitle.trim()
              ? raw.interactiveTitle.trim()
              : undefined,
          singleAttempt:
            typeof raw.singleAttempt === 'boolean' ? raw.singleAttempt : undefined,
          createdAt: String(raw.assignmentCreatedAt ?? new Date().toISOString()),
        },
        d.id,
        String(raw.ownerUid ?? ownerUid)
      );
    });

    const { error: asgError } = await supabase
      .from('lms_assignments')
      .upsert(asgRows, { onConflict: 'id', ignoreDuplicates: true });
    if (asgError) {
      const msg = formatSupabaseAssignmentError(asgError, 'menyimpan');
      setSupabaseAssignmentNotice(msg);
      throw new Error(msg);
    }

    try {
      const legacySubSnap = await getDocs(query(collection(db, 'lms_submissions'), limit(1000)));
      if (!legacySubSnap.empty) {
        const subRows = legacySubSnap.docs
          .map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const asgId = String(raw.assignmentId ?? '').trim();
            if (!asgId || !asgRows.some((a) => a.id === asgId)) return null;
            return buildSupabaseSubmissionInsert(
              {
                id: d.id,
                assignmentId: asgId,
                studentId: String(raw.studentId ?? ''),
                submittedAt: String(raw.submittedAt ?? new Date().toISOString()),
                answerText: String(raw.answerText ?? ''),
                attachmentName: raw.attachmentName ? String(raw.attachmentName) : undefined,
                attachmentUrl: raw.attachmentUrl ? String(raw.attachmentUrl) : undefined,
                status: (raw.status as LmsSubmission['status']) ?? 'Terkumpul',
                score: typeof raw.score === 'number' ? raw.score : undefined,
                feedback: raw.feedback ? String(raw.feedback) : undefined,
              },
              String(raw.ownerUid ?? ownerUid)
            );
          })
          .filter((x): x is SupabaseSubmissionRow => x !== null);

        if (subRows.length > 0) {
          await supabase
            .from('lms_submissions')
            .upsert(subRows, { onConflict: 'assignment_id,student_id', ignoreDuplicates: true });
        }
      }
    } catch {
      // Legacy submissions copy is best-effort
    }

    const [freshA, freshS] = await Promise.all([
      supabase.from('lms_assignments').select('*').limit(250),
      supabase.from('lms_submissions').select('*').limit(1000),
    ]);
    if (!freshA.error && !freshS.error) {
      setState((prev) => ({
        ...prev,
        assignments: ((freshA.data ?? []) as SupabaseAssignmentRow[]).map(
          mapSupabaseAssignmentRow
        ),
        submissions: ((freshS.data ?? []) as SupabaseSubmissionRow[]).map(
          mapSupabaseSubmissionRow
        ),
      }));
    }
    setSupabaseAssignmentNotice(null);
    setLegacyFirestoreAssignmentCount(0);
    return asgRows.length;
  };

  const gradeSubmission = (submissionId: string, score: number, feedback: string) => {
    requireOwnerUid();
    const cleanId = clampText(submissionId, 128);
    const safeScore = Math.max(0, Math.min(100, Math.round(score)));
    const safeFeedback = clampText(feedback, 1000);

    void (async () => {
      try {
        const { data, error } = await supabase
          .from('lms_submissions')
          .update({
            score: safeScore,
            feedback: safeFeedback,
            status: 'Dinilai',
            updated_at: new Date().toISOString(),
          })
          .eq('id', cleanId)
          .select('*')
          .single();
        if (error) {
          setSupabaseAssignmentNotice(formatSupabaseAssignmentError(error, 'memperbarui'));
          return;
        }
        const saved = mapSupabaseSubmissionRow(data as SupabaseSubmissionRow);
        setSupabaseAssignmentNotice(null);
        setState((prev) => ({
          ...prev,
          submissions: prev.submissions.map((s) => (s.id === saved.id ? saved : s)),
        }));
      } catch (err) {
        setSupabaseAssignmentNotice(formatSupabaseAssignmentError(err, 'memperbarui'));
      }
    })();
  };

  const deleteSubmission = async (submissionId: string): Promise<void> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terverifikasi terlebih dahulu.');
    }
    const cleanId = clampText(submissionId, 128);
    if (!cleanId) return;
    const { error } = await supabase.from('lms_submissions').delete().eq('id', cleanId);
    if (error) {
      const msg = formatSupabaseAssignmentError(error, 'mereset');
      setSupabaseAssignmentNotice(msg);
      throw new Error(msg);
    }
    setSupabaseAssignmentNotice(null);
    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.filter((s) => s.id !== cleanId),
    }));
  };

  const submitAssignment = async (
    assignmentId: string,
    studentId: string,
    answerText: string,
    attachmentName?: string,
    attachmentUrl?: string,
    options?: {
      autoScore?: number;
      singleAttempt?: boolean;
    }
  ): Promise<void> => {
    const ownerUid = requireOwnerUid();
    if (!authUser?.emailVerified) {
      throw new Error('Email akun Google Anda belum terverifikasi. Silakan keluar lalu masuk kembali.');
    }

    const cleanAssignmentId = clampText(assignmentId, 128);
    if (!cleanAssignmentId) {
      throw new Error('Tugas tidak ditemukan. Muat ulang halaman lalu coba lagi.');
    }

    const effectiveStudentId = clampText(
      !isCloudAdmin && activeLinkedUserId ? activeLinkedUserId : studentId,
      128
    );
    if (!effectiveStudentId) {
      throw new Error(
        'Akun siswa Anda belum tertaut ke data siswa di sekolah. Hubungi Admin atau guru untuk menautkan akun.'
      );
    }

    const cleanAnswerText = clampText(answerText, 4000);
    if (!cleanAnswerText) {
      throw new Error('Isi jawaban atau hasil tugas tidak boleh kosong.');
    }

    const assignment = state.assignments.find((a) => a.id === cleanAssignmentId);
    const nowIso = new Date().toISOString();
    const late = assignment ? isAssignmentLate(assignment.deadline, nowIso) : false;
    const isInteractiveAssignment = Boolean(assignment?.interactiveUrl?.trim());
    const useSingleAttempt = Boolean(options?.singleAttempt) || isInteractiveAssignment;

    if (
      useSingleAttempt &&
      state.submissions.some(
        (s) => s.assignmentId === cleanAssignmentId && s.studentId === effectiveStudentId
      )
    ) {
      throw new Error(
        'Tugas simulasi ini hanya dapat dikerjakan 1 kali dan hasil sebelumnya sudah tersimpan. Hubungi guru jika perlu reset.'
      );
    }

    const id = useSingleAttempt
      ? buildDeterministicSubmissionId(cleanAssignmentId, effectiveStudentId)
      : makeDocId('subm');

    const hasAutoScore =
      isInteractiveAssignment &&
      typeof options?.autoScore === 'number' &&
      Number.isFinite(options.autoScore);
    const clampedScore = hasAutoScore
      ? Math.max(0, Math.min(assignment?.maxScore ?? 100, Math.round(options!.autoScore!)))
      : undefined;
    const status: LmsSubmission['status'] = hasAutoScore
      ? 'Dinilai'
      : late
        ? 'Terlambat'
        : 'Terkumpul';

    const row = buildSupabaseSubmissionInsert(
      {
        id,
        assignmentId: cleanAssignmentId,
        studentId: effectiveStudentId,
        submittedAt: nowIso,
        answerText: cleanAnswerText,
        attachmentName: attachmentName?.trim() || undefined,
        attachmentUrl:
          attachmentUrl && attachmentUrl.trim().startsWith('https://')
            ? attachmentUrl.trim()
            : undefined,
        status,
        score: clampedScore,
      },
      ownerUid
    );

    const { data, error } = await supabase
      .from('lms_submissions')
      .insert(row)
      .select('*')
      .single();

    if (error) {
      const msg = formatSupabaseAssignmentError(error, 'menyimpan');
      setSupabaseAssignmentNotice(msg);
      throw new Error(msg);
    }

    const saved = mapSupabaseSubmissionRow((data ?? row) as SupabaseSubmissionRow);
    setSupabaseAssignmentNotice(null);
    setState((prev) => ({
      ...prev,
      submissions: [
        ...prev.submissions.filter(
          (s) =>
            !(
              s.id === saved.id ||
              (s.assignmentId === saved.assignmentId && s.studentId === saved.studentId)
            )
        ),
        saved,
      ],
    }));
  };

  const submitQuizAttempt = async (
    quizId: string,
    studentId: string,
    answers: Record<string, number>,
    violationInfo?: { violationCount: number; violationLog: string[] },
    essayAnswers?: Record<string, string>
  ): Promise<QuizAttempt> => {
    const ownerUid = requireOwnerUid();
    const safeQuizId = clampText(quizId, 128);
    const effectiveStudentId = clampText(
      !isCloudAdmin && activeLinkedUserId ? activeLinkedUserId : studentId,
      128
    );
    const quiz = state.quizzes.find((q) => q.id === quizId);
    const penaltyRate = quiz?.penaltyPerViolation ?? 10;
    const rawViolations = Math.max(0, Math.min(100, Math.floor(violationInfo?.violationCount ?? 0)));
    const safeLog = Array.isArray(violationInfo?.violationLog)
      ? violationInfo.violationLog.map((item) => clampText(String(item), 160)).slice(0, 20)
      : [];

    const safeAnswers: Record<string, number> = {};
    Object.entries(answers || {})
      .slice(0, 100)
      .forEach(([key, val]) => {
        const cleanKey = clampText(String(key), 128);
        if (cleanKey && typeof val === 'number' && Number.isFinite(val)) {
          safeAnswers[cleanKey] = Math.max(0, Math.floor(val));
        }
      });

    const safeEssayAnswers: Record<string, string> = {};
    Object.entries(essayAnswers || {})
      .slice(0, 50)
      .forEach(([key, val]) => {
        const cleanKey = clampText(String(key), 128);
        if (cleanKey && typeof val === 'string') {
          safeEssayAnswers[cleanKey] = val.trim().slice(0, 2000);
        }
      });

    const isMixed = Boolean(quiz && isWeightedOrEssayQuiz(quiz.questions));
    const result = quiz
      ? calculateMixedQuizResult(
          quiz.questions,
          safeAnswers,
          safeEssayAnswers,
          rawViolations,
          penaltyRate
        )
      : {
          score: 0,
          rawScore: 0,
          correctCount: 0,
          totalQuestions: 1,
          mcqScore: 0,
          mcqMaxScore: 0,
          mcqTotalQuestions: 0,
          essayScore: 0,
          essayMaxScore: 0,
          essayGrading: undefined,
          violationCount: rawViolations,
          penaltyPoints: 0,
        };

    const safeRawScore = Math.max(0, Math.min(100, Number.isFinite(result.rawScore) ? result.rawScore : 0));
    const safePenaltyPoints = Math.max(
      0,
      Math.min(safeRawScore, Number.isFinite(result.penaltyPoints) ? result.penaltyPoints : 0)
    );
    const safeScore = Math.max(0, Math.min(100, safeRawScore - safePenaltyPoints));
    const safeTotalQuestions = Math.max(
      1,
      Math.min(100, Math.floor(Number.isFinite(result.totalQuestions) ? result.totalQuestions : 1))
    );
    const safeCorrectCount = Math.max(
      0,
      Math.min(safeTotalQuestions, Math.floor(Number.isFinite(result.correctCount) ? result.correctCount : 0))
    );

    const id = makeDocId('qa');
    const submittedAt = new Date().toISOString();
    const attempt: QuizAttempt = {
      id,
      quizId: safeQuizId,
      studentId: effectiveStudentId,
      answers: safeAnswers,
      essayAnswers:
        Object.keys(safeEssayAnswers).length > 0 ? safeEssayAnswers : undefined,
      essayGrading: isMixed ? result.essayGrading : undefined,
      mcqScore: isMixed ? result.mcqScore : undefined,
      mcqMaxScore: isMixed ? result.mcqMaxScore : undefined,
      mcqTotalQuestions: isMixed ? result.mcqTotalQuestions : undefined,
      essayScore: isMixed ? result.essayScore : undefined,
      essayMaxScore: isMixed ? result.essayMaxScore : undefined,
      score: safeScore,
      rawScore: safeRawScore,
      correctCount: safeCorrectCount,
      totalQuestions: safeTotalQuestions,
      violationCount: result.violationCount,
      penaltyPoints: safePenaltyPoints,
      violationLog: safeLog.length > 0 ? safeLog : undefined,
      submittedAt,
    };

    const row = buildSupabaseAttemptInsert(attempt, ownerUid);
    const { data, error } = await supabase
      .from('quiz_attempts')
      .insert(row)
      .select('*')
      .single();

    if (error) {
      const msg = formatSupabaseQuizError(error, 'mengirim');
      console.error('Supabase Submit Quiz Error:', {
        code: error.code,
        message: error.message,
        path: `quiz_attempts/${id}`,
      });
      throw new Error(
        `${msg} (Jawaban Anda masih tersimpan di layar ini—silakan coba kirim ulang.)`
      );
    }

    const saved = mapSupabaseAttemptRow((data ?? row) as SupabaseQuizAttemptRow);
    setSupabaseQuizNotice(null);
    setState((prev) => ({
      ...prev,
      quizAttempts: [
        ...prev.quizAttempts.filter(
          (qa) => !(qa.quizId === saved.quizId && qa.studentId === saved.studentId)
        ),
        saved,
      ],
    }));
    return saved;
  };

  const saveAttendanceBatch = (
    date: string,
    classId: string,
    subjectId: string,
    entries: { studentId: string; status: AttendanceStatus; note?: string }[],
    recordedBy: string
  ): { notifiedCount: number } => {
    const ownerUid = requireOwnerUid();
    const subj = state.subjects.find((s) => s.id === subjectId);
    const subjectName = clampText(subj?.name ?? 'Pertemuan Harian', 120);
    const statusLabels: Record<Exclude<AttendanceStatus, 'H'>, string> = {
      S: 'Sakit (S)',
      I: 'Izin (I)',
      A: 'Alpa / Tanpa Keterangan (A)',
    };

    let notifiedCount = 0;
    const batch = writeBatch(db);

    for (const entry of entries) {
      const existingAtt = state.attendances.find(
        (a) =>
          a.date === date &&
          a.classId === classId &&
          a.subjectId === subjectId &&
          a.studentId === entry.studentId
      );
      const attId = existingAtt?.id ?? makeDocId('att');
      const attRef = doc(db, 'attendances', attId);

      if (existingAtt) {
        const patch: Record<string, unknown> = {
          status: entry.status,
          recordedBy: clampText(recordedBy, 128),
          updatedAt: serverTimestamp(),
        };
        if (entry.note) patch.note = clampText(entry.note, 300);
        batch.update(attRef, patch);
      } else {
        const docData: Record<string, unknown> = {
          id: attId,
          date,
          classId: clampText(classId, 128),
          studentId: clampText(entry.studentId, 128),
          status: entry.status,
          recordedBy: clampText(recordedBy, 128),
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (subjectId) docData.subjectId = clampText(subjectId, 128);
        if (entry.note) docData.note = clampText(entry.note, 300);
        batch.set(attRef, docData);
      }

      if (entry.status !== 'H') {
        const student = state.users.find((u) => u.id === entry.studentId);
        const parent = state.users.find(
          (u) => u.roleId === 'ortu' && u.childId === entry.studentId
        );
        const notifId = makeDocId('notif');
        const message = clampText(
          `Ananda ${student?.name ?? 'Siswa'} tercatat ${statusLabels[entry.status]} pada mata pelajaran ${subjectName} tanggal ${date}${
            entry.note ? ` (${entry.note})` : ''
          }.`,
          500
        );

        batch.set(doc(db, 'parent_notifications', notifId), {
          id: notifId,
          parentId: clampText(parent?.id ?? '', 128),
          studentId: clampText(entry.studentId, 128),
          attendanceId: attId,
          date,
          status: entry.status,
          subjectName,
          message,
          notifCreatedAt: new Date().toISOString(),
          isRead: false,
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notifiedCount += 1;
      }
    }

    void (async () => {
      try {
        await batch.commit();
      } catch (err) {
        reportError(err, OperationType.WRITE, 'attendances');
      }
    })();

    return { notifiedCount };
  };

  const deleteAttendancesBatch = async (
    attendanceIds: string[]
  ): Promise<{ deletedCount: number; deletedNotifCount: number }> => {
    if (!authUser || !authUser.emailVerified) {
      throw new Error(
        'Silakan masuk dengan akun Google terverifikasi terlebih dahulu sebelum menghapus presensi.'
      );
    }
    requireOwnerUid();
    const cleanIds = Array.from(
      new Set(attendanceIds.map((id) => id.trim()).filter((id) => id.length > 0 && id.length <= 128))
    );
    if (cleanIds.length === 0) return { deletedCount: 0, deletedNotifCount: 0 };

    const targetIdSet = new Set(cleanIds);
    const linkedNotifIds = state.notifications
      .filter((n) => targetIdSet.has(n.attendanceId))
      .map((n) => n.id);

    const deleteOps: { collectionName: 'attendances' | 'parent_notifications'; id: string }[] = [
      ...linkedNotifIds.map((id) => ({ collectionName: 'parent_notifications' as const, id })),
      ...cleanIds.map((id) => ({ collectionName: 'attendances' as const, id })),
    ];

    const chunkSize = 200;
    try {
      for (let i = 0; i < deleteOps.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = deleteOps.slice(i, i + chunkSize);
        chunk.forEach((op) => {
          batch.delete(doc(db, op.collectionName, op.id));
        });
        await batch.commit();
      }
      return { deletedCount: cleanIds.length, deletedNotifCount: linkedNotifIds.length };
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const message = err instanceof Error ? err.message : String(err);
      reportError(err, OperationType.DELETE, 'attendances');
      if (code === 'permission-denied' || message.includes('permission-denied')) {
        throw new Error(
          'Akses hapus presensi ditolak. Hanya Admin, Guru Mata Pelajaran, atau Wali Kelas yang dapat menghapus presensi.'
        );
      }
      throw new Error(`Gagal menghapus data presensi: ${message}`);
    }
  };

  const markNotificationRead = (notificationId: string) => {
    requireOwnerUid();
    void (async () => {
      try {
        await updateDoc(doc(db, 'parent_notifications', notificationId), {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportError(err, OperationType.UPDATE, `parent_notifications/${notificationId}`);
      }
    })();
  };

  const updateStudentGrade = (
    studentId: string,
    subjectId: string,
    classId: string,
    patch: Partial<
      Pick<StudentGradeRecord, 'sasScore' | 'customDescription' | 'isFinalized' | 'manualTpOverrides'>
    >
  ) => {
    const ownerUid = requireOwnerUid();
    const existing = state.grades.find(
      (g) => g.studentId === studentId && g.subjectId === subjectId
    );
    const id = existing?.id ?? `${studentId}_${subjectId}`;

    void (async () => {
      try {
        const ref = doc(db, 'grades', id);
        if (existing) {
          const updateData: Record<string, unknown> = {
            updatedAt: serverTimestamp(),
          };
          if (typeof patch.sasScore === 'number') {
            updateData.sasScore = Math.max(0, Math.min(100, patch.sasScore));
          }
          if (patch.manualTpOverrides !== undefined) {
            updateData.manualTpOverrides = patch.manualTpOverrides;
          }
          if (patch.customDescription !== undefined) {
            updateData.customDescription = clampText(patch.customDescription, 2000);
          }
          if (typeof patch.isFinalized === 'boolean') {
            updateData.isFinalized = patch.isFinalized;
          }
          await updateDoc(ref, updateData);
        } else {
          const docData: Record<string, unknown> = {
            id,
            studentId: clampText(studentId, 128),
            subjectId: clampText(subjectId, 128),
            classId: clampText(classId, 128),
            sasScore: Math.max(0, Math.min(100, patch.sasScore ?? 0)),
            manualTpOverrides: patch.manualTpOverrides ?? {},
            isFinalized: Boolean(patch.isFinalized),
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (patch.customDescription) {
            docData.customDescription = clampText(patch.customDescription, 2000);
          }
          await setDoc(ref, docData);
        }
      } catch (err) {
        reportError(err, OperationType.WRITE, `grades/${id}`);
      }
    })();
  };

  const addExtracurricular = (record: Omit<ExtracurricularRecord, 'id'>) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('eks');

    void (async () => {
      try {
        await setDoc(doc(db, 'extracurriculars', id), {
          id,
          studentId: clampText(record.studentId, 128),
          classId: clampText(record.classId, 128),
          activityName: clampText(record.activityName, 120),
          predicate: record.predicate,
          description: clampText(record.description, 500),
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportError(err, OperationType.CREATE, `extracurriculars/${id}`);
      }
    })();
  };

  const deleteExtracurricular = (id: string) => {
    requireOwnerUid();
    void (async () => {
      try {
        await deleteDoc(doc(db, 'extracurriculars', id));
      } catch (err) {
        reportError(err, OperationType.DELETE, `extracurriculars/${id}`);
      }
    })();
  };

  const addP5Assessment = (record: Omit<P5Assessment, 'id'>) => {
    const ownerUid = requireOwnerUid();
    const id = makeDocId('p5');

    void (async () => {
      try {
        await setDoc(doc(db, 'p5_assessments', id), {
          id,
          studentId: clampText(record.studentId, 128),
          classId: clampText(record.classId, 128),
          projectTitle: clampText(record.projectTitle, 200),
          dimension: clampText(record.dimension, 120),
          rating: record.rating,
          note: clampText(record.note, 1000),
          ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportError(err, OperationType.CREATE, `p5_assessments/${id}`);
      }
    })();
  };

  const updateReportNote = (note: ReportCardNote) => {
    const ownerUid = requireOwnerUid();
    const existing = state.reportNotes.find((r) => r.studentId === note.studentId);

    void (async () => {
      try {
        const ref = doc(db, 'report_cards', note.studentId);
        if (existing) {
          const patch: Record<string, unknown> = {
            verifiedByHomeroom: note.verifiedByHomeroom,
            updatedAt: serverTimestamp(),
          };
          if (note.verifiedAt) patch.verifiedAt = clampText(note.verifiedAt, 64);
          if (!existing.verifiedByHomeroom || isCloudAdmin) {
            patch.homeroomNote = clampText(note.homeroomNote, 2000);
            patch.decision = note.decision;
          }
          await updateDoc(ref, patch);
        } else {
          const docData: Record<string, unknown> = {
            studentId: clampText(note.studentId, 128),
            classId: clampText(note.classId, 128),
            homeroomNote: clampText(note.homeroomNote, 2000),
            decision: note.decision,
            verifiedByHomeroom: note.verifiedByHomeroom,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (note.verifiedAt) docData.verifiedAt = clampText(note.verifiedAt, 64);
          await setDoc(ref, docData);
        }
      } catch (err) {
        reportError(err, OperationType.WRITE, `report_cards/${note.studentId}`);
      }
    })();
  };

  return (
    <AcademicContext.Provider
      value={{
        ...state,
        authReady,
        authUser,
        authLoading,
        authError,
        isCloudAdmin,
        currentAccount,
        accountStatus,
        allAccounts,
        pendingAccountCount,
        accessSettings,
        isAccountLinked,
        dataLoaded,
        signIn,
        signOut,
        activeUser,
        hasRegisteredUserForActiveRole,
        switchRole,
        switchPreviewUser,
        resetDemoData,
        updateOwnAccountNote,
        updateAccountAccess,
        deleteAccount,
        updateAccessSettings,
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
        submitAssignment,
        submitQuizAttempt,
        saveAttendanceBatch,
        deleteAttendancesBatch,
        markNotificationRead,
        updateStudentGrade,
        addExtracurricular,
        deleteExtracurricular,
        addP5Assessment,
        updateReportNote,
      }}
    >
      {children}
    </AcademicContext.Provider>
  );
};

export function useAcademic(): AcademicContextValue {
  const ctx = useContext(AcademicContext);
  if (!ctx) {
    throw new Error('useAcademic must be used inside AcademicProvider');
  }
  return ctx;
}
