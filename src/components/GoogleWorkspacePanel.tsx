import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { connectGoogleWorkspace, getWorkspaceAccessToken } from '../lib/firebase';
import {
  createSpreadsheetWithTabs,
  DriveFileItem,
  findOrCreateDriveFolder,
  listDriveFiles,
  moveFileToDriveFolder,
  WorkspaceAuthError,
} from '../lib/googleWorkspace';
import {
  buildAttendanceExportRows,
  buildLegerExportRows,
  buildStudentsExportRows,
  isSafeHttpsUrl,
} from '../utils/workspaceExport';

const ARCHIVE_FOLDER_NAME = 'SIAKAD Merdeka - Arsip Sekolah';

type PendingExportAction =
  | { kind: 'students'; title: string; detail: string }
  | { kind: 'attendance'; title: string; detail: string }
  | { kind: 'leger'; title: string; detail: string }
  | { kind: 'folder'; title: string; detail: string };

export const GoogleWorkspacePanel: React.FC = () => {
  const {
    users,
    classes,
    subjects,
    tps,
    attendances,
    grades,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    weights,
    academicYears,
    schoolProfile,
  } = useAcademic();

  const [hasToken, setHasToken] = useState(Boolean(getWorkspaceAccessToken()));
  const [connecting, setConnecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [confirmAction, setConfirmAction] = useState<PendingExportAction | null>(null);
  const [lastResult, setLastResult] = useState<{ label: string; url: string } | null>(null);
  const [archiveFolder, setArchiveFolder] = useState<DriveFileItem | null>(null);
  const [archiveFiles, setArchiveFiles] = useState<DriveFileItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeYear = academicYears.find((ay) => ay.isActive) ?? academicYears[0];
  const studentCount = users.filter((u) => u.roleId === 'siswa').length;
  const schoolLabel = schoolProfile.schoolName || 'Sekolah';
  const periodLabel = activeYear ? `${activeYear.yearLabel} ${activeYear.semester}` : 'Aktif';

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      await connectGoogleWorkspace();
      setHasToken(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungkan Google Workspace.');
    } finally {
      setConnecting(false);
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction) return;
    setBusy(true);
    setErrorMsg(null);
    setLastResult(null);
    try {
      if (confirmAction.kind === 'folder') {
        const folder = await findOrCreateDriveFolder(ARCHIVE_FOLDER_NAME);
        setArchiveFolder(folder);
        const inside = await listDriveFiles({ folderId: folder.id, pageSize: 20 });
        setArchiveFiles(inside);
        if (isSafeHttpsUrl(folder.webViewLink)) {
          setLastResult({
            label: `Folder "${folder.name}" siap digunakan.`,
            url: folder.webViewLink!,
          });
        }
        setConfirmAction(null);
        return;
      }

      const folder = archiveFolder ?? (await findOrCreateDriveFolder(ARCHIVE_FOLDER_NAME));
      setArchiveFolder(folder);

      if (confirmAction.kind === 'students') {
        const rows = buildStudentsExportRows(users, classes);
        const created = await createSpreadsheetWithTabs(
          `Data Siswa - ${schoolLabel} (${periodLabel})`,
          [{ title: 'Data Siswa', rows }]
        );
        await moveFileToDriveFolder(created.spreadsheetId, folder.id);
        setLastResult({
          label: `Spreadsheet Data Siswa (${rows.length - 1} siswa) berhasil dibuat di Google Drive.`,
          url: created.spreadsheetUrl,
        });
      } else if (confirmAction.kind === 'attendance') {
        const { detailRows, summaryRows } = buildAttendanceExportRows(
          attendances,
          users,
          classes,
          subjects
        );
        const created = await createSpreadsheetWithTabs(
          `Rekap Presensi - ${schoolLabel} (${periodLabel})`,
          [
            { title: 'Rekapitulasi', rows: summaryRows },
            { title: 'Detail Presensi', rows: detailRows },
          ]
        );
        await moveFileToDriveFolder(created.spreadsheetId, folder.id);
        setLastResult({
          label: `Spreadsheet Rekap Presensi (${detailRows.length - 1} catatan) berhasil dibuat.`,
          url: created.spreadsheetUrl,
        });
      } else if (confirmAction.kind === 'leger') {
        const clsName = selectedClassId
          ? classes.find((c) => c.id === selectedClassId)?.name ?? 'Kelas'
          : 'Semua Kelas';
        const rows = buildLegerExportRows({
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
          classId: selectedClassId || undefined,
        });
        const created = await createSpreadsheetWithTabs(
          `Leger Nilai ${clsName} - ${schoolLabel} (${periodLabel})`,
          [{ title: 'Leger Nilai', rows }]
        );
        await moveFileToDriveFolder(created.spreadsheetId, folder.id);
        setLastResult({
          label: `Spreadsheet Leger Nilai ${clsName} (${rows.length - 1} siswa) berhasil dibuat.`,
          url: created.spreadsheetUrl,
        });
      }

      const refreshed = await listDriveFiles({ folderId: folder.id, pageSize: 20 });
      setArchiveFiles(refreshed);
      setConfirmAction(null);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setHasToken(false);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menjalankan aksi Google Workspace.');
    } finally {
      setBusy(false);
    }
  };

  const refreshArchiveFiles = async () => {
    if (!archiveFolder) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const inside = await listDriveFiles({ folderId: archiveFolder.id, pageSize: 20 });
      setArchiveFiles(inside);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat isi folder arsip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <span>Ekspor Google Sheets & Arsip Google Drive</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Buat spreadsheet resmi langsung ke folder <strong>{ARCHIVE_FOLDER_NAME}</strong> di
            Google Drive Anda tanpa unduh–unggah manual.
          </p>
        </div>

        <button
          type="button"
          disabled={connecting}
          onClick={() => void handleConnect()}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            hasToken
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'bg-blue-700 text-white hover:bg-blue-800'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {connecting
              ? 'Menghubungkan...'
              : hasToken
                ? 'Terhubung · Perbarui Izin'
                : 'Hubungkan Google Workspace'}
          </span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {lastResult && isSafeHttpsUrl(lastResult.url) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
            {lastResult.label}
          </span>
          <a
            href={lastResult.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
          >
            <span>Buka di Google</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      )}

      {hasToken && (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmAction({
                  kind: 'students',
                  title: 'Buat Spreadsheet Data Siswa?',
                  detail: `Akan membuat Google Sheet baru berisi ${studentCount} data siswa (beserta biodata rapor lengkap) di folder "${ARCHIVE_FOLDER_NAME}".`,
                })
              }
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/40 disabled:opacity-60 transition-colors"
            >
              <span className="text-xs font-semibold text-slate-900">Ekspor Data Siswa</span>
              <span className="text-[11px] text-slate-500">{studentCount} siswa · Format biodata</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmAction({
                  kind: 'attendance',
                  title: 'Buat Spreadsheet Rekap Presensi?',
                  detail: `Akan membuat Google Sheet baru (tab Rekapitulasi & Detail Presensi) berisi ${attendances.length} catatan kehadiran di folder "${ARCHIVE_FOLDER_NAME}".`,
                })
              }
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/40 disabled:opacity-60 transition-colors"
            >
              <span className="text-xs font-semibold text-slate-900">Ekspor Rekap Presensi</span>
              <span className="text-[11px] text-slate-500">{attendances.length} catatan H/S/I/A</span>
            </button>

            <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                aria-label="Pilih kelas untuk ekspor leger nilai"
                className="min-h-[32px] w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900"
              >
                <option value="">Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const label = selectedClassId
                    ? classes.find((c) => c.id === selectedClassId)?.name ?? 'Kelas'
                    : 'Semua Kelas';
                  setConfirmAction({
                    kind: 'leger',
                    title: `Buat Spreadsheet Leger Nilai (${label})?`,
                    detail: `Akan membuat Google Sheet baru berisi rekap nilai e-Rapor (${label}) berdasarkan bobot aktif di folder "${ARCHIVE_FOLDER_NAME}".`,
                  });
                }}
                className="min-h-[34px] w-full rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                Ekspor Leger Nilai
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfirmAction({
                  kind: 'folder',
                  title: 'Siapkan Folder Arsip Google Drive?',
                  detail: `Aplikasi akan mencari atau membuat folder "${ARCHIVE_FOLDER_NAME}" di Google Drive Anda lalu menampilkan isinya.`,
                })
              }
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left hover:border-blue-300 hover:bg-blue-50/40 disabled:opacity-60 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <FolderOpen className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                <span>Buka Folder Arsip</span>
              </span>
              <span className="text-[11px] text-slate-500">Lihat arsip Drive sekolah</span>
            </button>
          </div>

          {confirmAction && (
            <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5 text-xs text-blue-950">
                <p className="font-bold">{confirmAction.title}</p>
                <p className="text-blue-900">{confirmAction.detail}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmAction(null)}
                  className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runConfirmedAction()}
                  className="min-h-[36px] rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {busy ? 'Memproses...' : 'Konfirmasi & Buat'}
                </button>
              </div>
            </div>
          )}

          {archiveFolder && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  Isi Folder: {archiveFolder.name} ({archiveFiles.length})
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void refreshArchiveFiles()}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <RefreshCw className={`h-3 w-3 ${busy ? 'animate-spin' : ''}`} />
                    <span>Muat Ulang</span>
                  </button>
                  {isSafeHttpsUrl(archiveFolder.webViewLink) && (
                    <a
                      href={archiveFolder.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      <span>Buka Folder</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
              {archiveFiles.length === 0 ? (
                <p className="text-xs text-slate-500">Folder arsip masih kosong.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {archiveFiles.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-slate-800">{f.name}</span>
                      {isSafeHttpsUrl(f.webViewLink) && (
                        <a
                          href={f.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 shrink-0 hover:underline"
                        >
                          <span>Buka</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
