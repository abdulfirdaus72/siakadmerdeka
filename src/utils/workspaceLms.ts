import { LmsAssignment, QuizQuestion } from '../types/academic';
import { isSafeHttpsUrl } from './workspaceExport';

export interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  room?: string;
  courseState?: string;
  alternateLink?: string;
}

export interface ClassroomCourseWork {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  state?: string;
  maxPoints?: number;
  workType?: string;
  alternateLink?: string;
  dueDate?: { year?: number; month?: number; day?: number };
  dueTime?: { hours?: number; minutes?: number };
}

export interface ClassroomSubmission {
  id: string;
  userId?: string;
  state?: string;
  assignedGrade?: number;
  draftGrade?: number;
  late?: boolean;
}

export interface GoogleFormBody {
  formId?: string;
  info?: {
    title?: string;
    description?: string;
    documentTitle?: string;
  };
  responderUri?: string;
  items?: {
    itemId?: string;
    title?: string;
    description?: string;
    questionItem?: {
      question?: {
        questionId?: string;
        choiceQuestion?: {
          type?: string;
          options?: { value?: string }[];
        };
        grading?: {
          pointValue?: number;
          correctAnswers?: {
            answers?: { value?: string }[];
          };
        };
      };
    };
  }[];
}

export interface GoogleFormResponseItem {
  responseId: string;
  respondentEmail?: string;
  lastSubmittedTime?: string;
  totalScore?: number;
  answers?: Record<string, unknown>;
}

export interface ParsedFormQuiz {
  title: string;
  questions: QuizQuestion[];
  skippedCount: number;
}

export function extractGoogleFormId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(
    /^https:\/\/docs\.google\.com\/forms\/d\/([a-zA-Z0-9_-]{10,})(?:\/|$|\?)/
  );
  if (urlMatch) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9_-]{10,120}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function parseGoogleFormToQuizQuestions(form: GoogleFormBody): ParsedFormQuiz {
  const title =
    form.info?.title?.trim() || form.info?.documentTitle?.trim() || 'Kuis Google Form';
  const questions: QuizQuestion[] = [];
  let skippedCount = 0;

  for (const item of form.items ?? []) {
    const q = item.questionItem?.question;
    const choice = q?.choiceQuestion;
    const optionValues = (choice?.options ?? [])
      .map((o) => (o.value ?? '').trim())
      .filter(Boolean);

    if (!choice || optionValues.length < 2 || !item.title?.trim()) {
      skippedCount += 1;
      continue;
    }

    const correctValue = q?.grading?.correctAnswers?.answers?.[0]?.value?.trim();
    const matchedIdx = correctValue
      ? optionValues.findIndex((opt) => opt.toLowerCase() === correctValue.toLowerCase())
      : -1;

    questions.push({
      id: q?.questionId || item.itemId || `gf_q_${questions.length + 1}`,
      question: item.title.trim(),
      options: optionValues.slice(0, 5),
      correctIndex: matchedIdx >= 0 && matchedIdx < 5 ? matchedIdx : 0,
    });
  }

  return { title, questions, skippedCount };
}

export function summarizeGoogleFormResponses(responses: GoogleFormResponseItem[]): {
  count: number;
  averageScore: number | null;
  scoredCount: number;
  rows: {
    responseId: string;
    email: string;
    submittedAt: string;
    totalScore: number | null;
    answerCount: number;
  }[];
} {
  const rows = responses.map((r) => ({
    responseId: r.responseId,
    email: r.respondentEmail?.trim() || 'Anonim',
    submittedAt: r.lastSubmittedTime || '',
    totalScore: typeof r.totalScore === 'number' ? r.totalScore : null,
    answerCount: r.answers ? Object.keys(r.answers).length : 0,
  }));

  const scores = rows.map((r) => r.totalScore).filter((s): s is number => s !== null);
  const averageScore =
    scores.length > 0
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
      : null;

  return {
    count: rows.length,
    averageScore,
    scoredCount: scores.length,
    rows,
  };
}

export function formatClassroomDueDate(
  dueDate?: ClassroomCourseWork['dueDate']
): string {
  if (!dueDate?.year || !dueDate?.month || !dueDate?.day) {
    return new Date().toISOString().slice(0, 10);
  }
  const y = String(dueDate.year).padStart(4, '0');
  const m = String(dueDate.month).padStart(2, '0');
  const d = String(dueDate.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function mapClassroomCourseWorkToAssignment(
  cw: ClassroomCourseWork,
  defaults: { subjectId: string; classId: string; teacherId: string; tpId: string }
): Omit<LmsAssignment, 'id' | 'createdAt'> {
  const maxPoints =
    typeof cw.maxPoints === 'number' && cw.maxPoints > 0 && cw.maxPoints <= 1000
      ? Math.round(cw.maxPoints)
      : 100;
  return {
    subjectId: defaults.subjectId,
    classId: defaults.classId,
    teacherId: defaults.teacherId,
    tpId: defaults.tpId,
    title: cw.title.trim().slice(0, 180) || 'Tugas Classroom',
    instructions: (cw.description?.trim() || 'Diimpor dari Google Classroom.').slice(0, 2000),
    deadline: formatClassroomDueDate(cw.dueDate),
    maxScore: maxPoints,
  };
}

export function summarizeClassroomSubmissions(submissions: ClassroomSubmission[]): {
  total: number;
  turnedIn: number;
  graded: number;
  late: number;
  averageGrade: number | null;
} {
  let turnedIn = 0;
  let graded = 0;
  let late = 0;
  const grades: number[] = [];

  for (const s of submissions) {
    if (s.state === 'TURNED_IN' || s.state === 'RETURNED') turnedIn += 1;
    if (s.late) late += 1;
    if (typeof s.assignedGrade === 'number') {
      graded += 1;
      grades.push(s.assignedGrade);
    }
  }

  return {
    total: submissions.length,
    turnedIn,
    graded,
    late,
    averageGrade:
      grades.length > 0
        ? Math.round((grades.reduce((a, b) => a + b, 0) / grades.length) * 10) / 10
        : null,
  };
}

export function getSafeClassroomLink(url?: string): string | null {
  return isSafeHttpsUrl(url) ? url! : null;
}
