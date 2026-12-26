import React, { useEffect, useState } from 'react';
import {
  FileText,
  FolderOpen,
  Link2,
  RefreshCw,
  Search,
  Video,
  X,
} from 'lucide-react';
import { connectGoogleWorkspace, getWorkspaceAccessToken } from '../lib/firebase';
import { DriveFileItem, listDriveFiles, WorkspaceAuthError } from '../lib/googleWorkspace';
import { buildDriveResourceType, isSafeHttpsUrl } from '../utils/workspaceExport';
import { LmsMaterial } from '../types/academic';

interface DriveFilePickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (picked: {
    title: string;
    resourceType: LmsMaterial['resourceType'];
    resourceUrl: string;
    attachmentName: string;
  }) => void;
}

export const DriveFilePickerModal: React.FC<DriveFilePickerModalProps> = ({
  open,
  onClose,
  onSelect,
}) => {
  const [hasToken, setHasToken] = useState(Boolean(getWorkspaceAccessToken()));
  const [connecting, setConnecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [mimeFilter, setMimeFilter] = useState<'all' | 'pdf' | 'video' | 'docs'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchFiles = async (filter = mimeFilter, search = searchQuery) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listDriveFiles({
        mimeFilter: filter,
        searchQuery: search,
        pageSize: 30,
      });
      setFiles(list);
      setHasToken(true);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setHasToken(false);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat file Google Drive.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const tokenPresent = Boolean(getWorkspaceAccessToken());
    setHasToken(tokenPresent);
    if (tokenPresent) {
      void fetchFiles(mimeFilter, searchQuery);
    }
  }, [open]);

  if (!open) return null;

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      await connectGoogleWorkspace();
      setHasToken(true);
      await fetchFiles(mimeFilter, searchQuery);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungkan Google Drive.');
    } finally {
      setConnecting(false);
    }
  };

  const handlePick = (file: DriveFileItem) => {
    const safeLink = isSafeHttpsUrl(file.webViewLink)
      ? file.webViewLink!
      : `https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view`;
    onSelect({
      title: file.name.replace(/\.[^.]+$/, ''),
      resourceType: buildDriveResourceType(file.mimeType),
      resourceUrl: safeLink,
      attachmentName: file.name,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-picker-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="w-full max-w-2xl rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl max-h-[85vh] flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 id="drive-picker-title" className="text-base font-bold text-slate-900">
              Pilih File dari Google Drive
            </h2>
            <p className="text-xs text-slate-500">
              Lampirkan PDF, presentasi, dokumen, atau video langsung dari Google Drive Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemilih Google Drive"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!hasToken ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
            <FolderOpen className="mx-auto h-8 w-8 text-blue-700" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-900">
              Hubungkan Google Drive untuk Menelusuri File
            </p>
            <p className="text-xs text-slate-600">
              Akses file hanya disimpan sementara di memori selama sesi berlangsung.
            </p>
            {errorMsg && <p className="text-xs font-medium text-red-700">{errorMsg}</p>}
            <button
              type="button"
              disabled={connecting}
              onClick={() => void handleConnect()}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>{connecting ? 'Menghubungkan...' : 'Hubungkan Google Drive'}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'pdf', label: 'PDF' },
                    { id: 'docs', label: 'Docs/Slide' },
                    { id: 'video', label: 'Video' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMimeFilter(item.id);
                      void fetchFiles(item.id, searchQuery);
                    }}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      mimeFilter === item.id
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void fetchFiles(mimeFilter, searchQuery);
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1 sm:w-52">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama file..."
                    className="min-h-[36px] w-full rounded-lg border border-slate-300 pl-8 pr-2.5 py-1 text-xs text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-slate-700 hover:bg-slate-100"
                  aria-label="Muat ulang daftar file"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </form>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[200px]">
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((idx) => (
                    <div key={idx} className="h-14 animate-pulse rounded-xl bg-slate-100" />
                  ))}
                </div>
              ) : files.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  Tidak ada file Google Drive yang cocok dengan filter ini.
                </div>
              ) : (
                files.map((file) => {
                  const isPdf = file.mimeType === 'application/pdf';
                  const isVideo = file.mimeType.startsWith('video/');
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => handlePick(file)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-blue-700">
                          {isVideo ? (
                            <Video className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <FileText className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {file.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {isPdf
                              ? 'Dokumen PDF'
                              : isVideo
                                ? 'Video'
                                : 'Google Drive / Dokumen'}{' '}
                            {file.modifiedTime
                              ? `· Diubah ${new Date(file.modifiedTime).toLocaleDateString('id-ID')}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-blue-700 shrink-0">Pilih</span>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
