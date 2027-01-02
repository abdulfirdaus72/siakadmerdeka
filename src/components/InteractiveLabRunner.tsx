import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { CheckCircle2, Lock, X } from 'lucide-react';
import {
  AcademicUser,
  LearningObjectiveTP,
  LmsAssignment,
  LmsSubmission,
  SchoolClass,
} from '../types/academic';
import {
  buildLabInitPayload,
  formatLabSubmissionText,
  LAB_MESSAGE_READY,
  LAB_MESSAGE_RESULT,
  LAB_MESSAGE_SAVE_ERROR,
  LAB_MESSAGE_SAVED,
  validateLabResultMessage,
  ValidatedLabResult,
} from '../utils/interactiveLab';

interface InteractiveLabRunnerProps {
  assignment: LmsAssignment;
  subjectName?: string;
  tp?: LearningObjectiveTP;
  classes: SchoolClass[];
  users: AcademicUser[];
  activeUser: AcademicUser;
  allowFullRoster: boolean;
  existingSubmission?: LmsSubmission;
  onSaveResult: (payload: {
    studentId: string;
    result: ValidatedLabResult;
    answerText: string;
  }) => Promise<void>;
  onClose: () => void;
}

export const InteractiveLabRunner: React.FC<InteractiveLabRunnerProps> = ({
  assignment,
  subjectName,
  tp,
  classes,
  users,
  activeUser,
  allowFullRoster,
  existingSubmission,
  onSaveResult,
  onClose,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const savingRef = useRef(false);
  const savedInSessionRef = useRef(false);
  const hasLoadedInitRef = useRef(false);

  const initPayload = useMemo(
    () =>
      buildLabInitPayload({
        assignmentId: assignment.id,
        assignmentTitle: assignment.title,
        classes,
        users,
        activeUser,
        allowFullRoster,
        existingSubmission,
      }),
    [
      assignment.id,
      assignment.title,
      classes,
      users,
      activeUser,
      allowFullRoster,
      existingSubmission,
    ]
  );

  const initPayloadRef = useRef(initPayload);
  initPayloadRef.current = initPayload;

  const sendInitToIframe = useCallback((force = false) => {
    if (!force && savedInSessionRef.current) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(initPayloadRef.current, window.location.origin);
      hasLoadedInitRef.current = true;
    } catch {
      // Ignore postMessage failure while frame is still mounting
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedInitRef.current && !savedInSessionRef.current) {
      sendInitToIframe();
    }
  }, [sendInitToIframe, assignment.id]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (iframeRef.current && event.source !== iframeRef.current.contentWindow) return;

      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === LAB_MESSAGE_READY) {
        sendInitToIframe(true);
        return;
      }

      if (data.type !== LAB_MESSAGE_RESULT) return;
      const validated = validateLabResultMessage(data);
      if (!validated || savingRef.current) return;

      const targetStudentId =
        allowFullRoster &&
        validated.studentId &&
        users.some((u) => u.id === validated.studentId && u.roleId === 'siswa')
          ? validated.studentId
          : activeUser.id;

      savingRef.current = true;
      const answerText = formatLabSubmissionText(validated);

      void (async () => {
        try {
          await onSaveResult({
            studentId: targetStudentId,
            result: validated,
            answerText,
          });
          savedInSessionRef.current = true;
          iframeRef.current?.contentWindow?.postMessage(
            { type: LAB_MESSAGE_SAVED, score: validated.totalSkor },
            window.location.origin
          );
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Gagal menyimpan hasil simulasi ke database.';
          iframeRef.current?.contentWindow?.postMessage(
            { type: LAB_MESSAGE_SAVE_ERROR, message },
            window.location.origin
          );
        } finally {
          savingRef.current = false;
        }
      })();
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeUser.id, allowFullRoster, onSaveResult, sendInitToIframe, users]);

  const iframeSrc = useMemo(() => {
    const raw = assignment.interactiveUrl ?? '';
    if (raw.startsWith('/assets/')) {
      const sep = raw.includes('?') ? '&' : '?';
      return `${raw}${sep}v=20270102-4`;
    }
    return raw;
  }, [assignment.interactiveUrl]);

  return (
    <div className="rounded-2xl border border-blue-200 bg-white overflow-hidden shadow-sm">
      <div className="flex flex-col gap-2 border-b border-slate-200 bg-blue-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-blue-800">
            <span>{subjectName ?? 'Mata Pelajaran'}</span>
            {tp && <span>· {tp.code}</span>}
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-emerald-700 border border-emerald-200">
              {existingSubmission ? (
                <>
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Tersimpan</span>
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>1x Pengerjaan</span>
                </>
              )}
            </span>
          </div>
          <h2 className="mt-0.5 truncate text-sm font-bold text-slate-900">
            {assignment.interactiveTitle || assignment.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Tutup Simulasi</span>
        </button>
      </div>

      <iframe
        ref={iframeRef}
        src={iframeSrc}
        title={assignment.interactiveTitle || assignment.title}
        onLoad={() => sendInitToIframe()}
        sandbox="allow-scripts allow-same-origin"
        className="block w-full border-0 bg-slate-100 h-[calc(100dvh-140px)] min-h-[420px] sm:h-[78vh] sm:min-h-[600px]"
      />
    </div>
  );
};
