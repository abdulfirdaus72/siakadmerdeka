import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FolderUp,
  ImagePlus,
  Loader2,
  RotateCw,
  ScanText,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { connectGoogleWorkspace, getWorkspaceAccessToken } from '../lib/firebase';
import {
  findOrCreateDriveFolder,
  shareDriveFileAnyoneReader,
  uploadBlobToDriveFolder,
  WorkspaceAuthError,
} from '../lib/googleWorkspace';
import { processImageForScan } from '../utils/imageScanProcessor';
import {
  buildAssignmentFolderName,
  buildAssignmentScanFileName,
  COMPRESSION_PRESETS,
  computeCompressionSavingsPercent,
  DRIVE_ASSIGNMENT_ROOT_FOLDER,
  formatBytes,
  type CompressionPreset,
  type ScanFilterMode,
} from '../utils/scanUpload';
import { isSafeHttpsUrl } from '../utils/workspaceExport';

export interface UploadedDriveAsset {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
}

interface ScanPageItem {
  id: string;
  sourceBlob: Blob;
  originalSize: number;
  rotationDeg: number;
  compressedBlob: Blob | null;
  compressedSize: number;
  previewUrl: string;
  width: number;
  height: number;
}

interface AssignmentScanUploaderProps {
  assignmentTitle: string;
  subjectName?: string;
  studentName: string;
  studentIdentifier?: string;
  uploadedFiles: UploadedDriveAsset[];
  onUploaded: (result: {
    files: UploadedDriveAsset[];
    primaryUrl: string;
    primaryName: string;
    folderName: string;
  }) => void;
  onClearUploaded: () => void;
}

export const AssignmentScanUploader: React.FC<AssignmentScanUploaderProps> = ({
  assignmentTitle,
  subjectName,
  studentName,
  studentIdentifier,
  uploadedFiles,
  onUploaded,
  onClearUploaded,
}) => {
  const [pages, setPages] = useState<ScanPageItem[]>([]);
  const [preset, setPreset] = useState<CompressionPreset>('seimbang');
  const [scanFilter, setScanFilter] = useState<ScanFilterMode>('document');
  const [shareAnyone, setShareAnyone] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStepText, setUploadStepText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(Boolean(getWorkspaceAccessToken()));
  const [folderUrl, setFolderUrl] = useState<string | null>(null);

  // Live camera modal state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const pagesRef = useRef<ScanPageItem[]>([]);
  pagesRef.current = pages;

  // Bind live camera stream to <video> whenever both are ready
  useEffect(() => {
    if (!cameraOpen || !cameraStream || !videoRef.current) return;
    const videoEl = videoRef.current;
    videoEl.srcObject = cameraStream;
    void videoEl.play().catch(() => undefined);
  }, [cameraOpen, cameraStream]);

  // Cleanup object URLs and camera stream on unmount
  useEffect(() => {
    return () => {
      pagesRef.current.forEach((p) => {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraStream(null);
    setCameraOpen(false);
    setCameraError(null);
  };

  const openLiveCamera = async () => {
    setErrorMsg(null);
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      // Fallback straight to native camera file input
      cameraInputRef.current?.click();
      return;
    }
    setCameraOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraStream(stream);
    } catch {
      setCameraError(
        'Kamera langsung tidak dapat diakses di browser ini. Gunakan tombol "Kamera HP / Pilih Gambar" di bawah.'
      );
    }
  };

  const addSourceBlobs = async (blobs: Blob[]) => {
    if (blobs.length === 0) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const remainingSlots = Math.max(0, 8 - pagesRef.current.length);
      if (remainingSlots === 0) {
        setErrorMsg('Maksimal 8 halaman foto/scan per pengiriman tugas.');
        return;
      }
      const chosen = blobs.slice(0, remainingSlots);
      const processedItems: ScanPageItem[] = [];
      for (const blob of chosen) {
        const result = await processImageForScan(blob, {
          preset,
          filter: scanFilter,
          rotationDeg: 0,
        });
        processedItems.push({
          id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          sourceBlob: blob,
          originalSize: result.originalSize,
          rotationDeg: 0,
          compressedBlob: result.blob,
          compressedSize: result.compressedSize,
          previewUrl: result.previewUrl,
          width: result.width,
          height: result.height,
        });
      }
      setPages((prev) => [...prev, ...processedItems]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses gambar yang dipilih.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const captureFromVideo = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Kamera belum siap. Tunggu sebentar lalu coba lagi.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    );
    if (blob) {
      await addSourceBlobs([blob]);
      stopCamera();
    }
  };

  const reprocessAll = async (
    targetPages: ScanPageItem[],
    nextPreset: CompressionPreset,
    nextFilter: ScanFilterMode
  ) => {
    if (targetPages.length === 0) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const nextPages: ScanPageItem[] = [];
      for (const page of targetPages) {
        const result = await processImageForScan(page.sourceBlob, {
          preset: nextPreset,
          filter: nextFilter,
          rotationDeg: page.rotationDeg,
        });
        if (page.previewUrl) URL.revokeObjectURL(page.previewUrl);
        nextPages.push({
          ...page,
          compressedBlob: result.blob,
          compressedSize: result.compressedSize,
          previewUrl: result.previewUrl,
          width: result.width,
          height: result.height,
        });
      }
      setPages(nextPages);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses ulang gambar.');
    } finally {
      setProcessing(false);
    }
  };

  const rotatePage = async (pageId: string) => {
    const target = pagesRef.current.find((p) => p.id === pageId);
    if (!target) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const nextRotation = (target.rotationDeg + 90) % 360;
      const result = await processImageForScan(target.sourceBlob, {
        preset,
        filter: scanFilter,
        rotationDeg: nextRotation,
      });
      if (target.previewUrl) URL.revokeObjectURL(target.previewUrl);
      setPages((prev) =>
        prev.map((p) =>
          p.id === pageId
            ? {
                ...p,
                rotationDeg: nextRotation,
                compressedBlob: result.blob,
                compressedSize: result.compressedSize,
                previewUrl: result.previewUrl,
                width: result.width,
                height: result.height,
              }
            : p
        )
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memutar gambar.');
    } finally {
      setProcessing(false);
    }
  };

  const removePage = (pageId: string) => {
    setPages((prev) => {
      const target = prev.find((p) => p.id === pageId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== pageId);
    });
  };

  const totalOriginal = pages.reduce((sum, p) => sum + p.originalSize, 0);
  const totalCompressed = pages.reduce((sum, p) => sum + p.compressedSize, 0);
  const savingsPercent = computeCompressionSavingsPercent(totalOriginal, totalCompressed);
  const nowPreview = new Date();
  const folderNamePreview = buildAssignmentFolderName({
    subjectName,
    assignmentTitle,
    date: nowPreview,
  });
  const sampleFileName = buildAssignmentScanFileName({
    assignmentTitle,
    studentName,
    studentIdentifier,
    date: nowPreview,
    pageIndex: 0,
    totalPages: Math.max(1, pages.length),
  });

  const handleUploadToDrive = async () => {
    if (pages.length === 0) {
      setErrorMsg('Ambil foto atau pilih minimal 1 gambar terlebih dahulu.');
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    setUploadStepText('Menghubungkan akun Google Drive...');
    try {
      if (!getWorkspaceAccessToken()) {
        await connectGoogleWorkspace();
      }
      setHasToken(true);

      const uploadDate = new Date();
      const targetSubfolderName = buildAssignmentFolderName({
        subjectName,
        assignmentTitle,
        date: uploadDate,
      });

      setUploadStepText(`Menyiapkan folder "${DRIVE_ASSIGNMENT_ROOT_FOLDER}"...`);
      const rootFolder = await findOrCreateDriveFolder(DRIVE_ASSIGNMENT_ROOT_FOLDER);

      setUploadStepText(`Menyiapkan folder tugas "${targetSubfolderName}"...`);
      const assignmentFolder = await findOrCreateDriveFolder(
        targetSubfolderName,
        rootFolder.id
      );

      if (shareAnyone) {
        try {
          await shareDriveFileAnyoneReader(assignmentFolder.id);
        } catch {
          // Continue uploading even if folder sharing is restricted by school domain policy
        }
      }

      const uploaded: UploadedDriveAsset[] = [];
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const blobToUpload = page.compressedBlob ?? page.sourceBlob;
        const fileName = buildAssignmentScanFileName({
          assignmentTitle,
          studentName,
          studentIdentifier,
          date: uploadDate,
          pageIndex: i,
          totalPages: pages.length,
          extension: 'jpg',
        });
        setUploadStepText(
          `Mengunggah halaman ${i + 1}/${pages.length}: ${fileName}...`
        );
        const created = await uploadBlobToDriveFolder({
          folderId: assignmentFolder.id,
          fileName,
          mimeType: 'image/jpeg',
          blob: blobToUpload,
        });

        if (shareAnyone) {
          try {
            await shareDriveFileAnyoneReader(created.id);
          } catch {
            // Respect domain sharing restrictions silently
          }
        }

        const safeUrl = isSafeHttpsUrl(created.webViewLink)
          ? created.webViewLink!
          : `https://drive.google.com/file/d/${encodeURIComponent(created.id)}/view`;

        uploaded.push({
          id: created.id,
          name: created.name || fileName,
          url: safeUrl,
          sizeBytes: blobToUpload.size,
        });
      }

      const safeFolderUrl = isSafeHttpsUrl(assignmentFolder.webViewLink)
        ? assignmentFolder.webViewLink!
        : `https://drive.google.com/drive/folders/${encodeURIComponent(assignmentFolder.id)}`;
      setFolderUrl(safeFolderUrl);

      const primaryUrl = uploaded.length === 1 ? uploaded[0].url : safeFolderUrl;
      const primaryName =
        uploaded.length === 1
          ? uploaded[0].name
          : `${targetSubfolderName} (${uploaded.length} halaman)`;

      // Clean up local previews after successful upload
      pages.forEach((p) => {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
      setPages([]);

      onUploaded({
        files: uploaded,
        primaryUrl,
        primaryName,
        folderName: `${DRIVE_ASSIGNMENT_ROOT_FOLDER} / ${targetSubfolderName}`,
      });
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setHasToken(false);
        setErrorMsg(
          'Sesi Google Drive berakhir. Klik "Kompres & Upload ke Google Drive" untuk menghubungkan kembali.'
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal mengunggah foto/scan tugas ke Google Drive.'
        );
      }
    } finally {
      setUploading(false);
      setUploadStepText(null);
    }
  };

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <ScanText className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
            <span>Foto / Scan Tugas ke Google Drive</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            Otomatis dikompres, dinamai berdasarkan judul tugas & tanggal, lalu disimpan rapi ke Google Drive Anda.
          </p>
        </div>
        {hasToken && (
          <span className="text-[11px] font-semibold text-emerald-700">
            Drive Terhubung
          </span>
        )}
      </div>

      {/* Hidden file inputs for native mobile camera and gallery */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void addSourceBlobs(files);
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void addSourceBlobs(files);
        }}
      />

      {/* Capture / Pick Buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={processing || uploading}
          onClick={() => void openLiveCamera()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          <span>Foto / Scan Langsung</span>
        </button>
        <button
          type="button"
          disabled={processing || uploading}
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 sm:hidden"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          <span>Kamera HP</span>
        </button>
        <button
          type="button"
          disabled={processing || uploading}
          onClick={() => galleryInputRef.current?.click()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
        >
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          <span>Pilih Gambar ({pages.length}/8)</span>
        </button>
      </div>

      {/* Already Uploaded Success Panel */}
      {uploadedFiles.length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>
                {uploadedFiles.length} berkas berhasil masuk ke Google Drive!
              </span>
            </p>
            <button
              type="button"
              onClick={onClearUploaded}
              className="text-[11px] font-semibold text-slate-600 hover:text-red-700"
            >
              Ganti Lampiran
            </button>
          </div>
          <ul className="space-y-1">
            {uploadedFiles.map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between gap-2 text-[11px] text-emerald-950"
              >
                <span className="truncate font-mono">
                  {f.name} ({formatBytes(f.sizeBytes)})
                </span>
                <a
                  href={f.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline shrink-0"
                >
                  <span>Buka</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
          {folderUrl && (
            <a
              href={folderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 underline underline-offset-2"
            >
              <FolderUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lihat Folder Tugas di Google Drive</span>
            </a>
          )}
        </div>
      )}

      {/* Pending Pages Preview & Controls */}
      {pages.length > 0 && (
        <div className="space-y-3 border-t border-blue-200/70 pt-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-[11px] font-semibold text-slate-700">
                Mode Tampilan Scan
              </p>
              <div className="flex gap-1">
                {(
                  [
                    { id: 'original', label: 'Asli' },
                    { id: 'document', label: 'Scan Jelas' },
                    { id: 'bw', label: 'Hitam Putih' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={processing || uploading}
                    onClick={() => {
                      setScanFilter(opt.id);
                      void reprocessAll(pages, preset, opt.id);
                    }}
                    className={`min-h-[34px] flex-1 rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                      scanFilter === opt.id
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-semibold text-slate-700">
                Kualitas Kompresi
              </p>
              <div className="flex gap-1">
                {(['ringkas', 'seimbang', 'jernih'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    disabled={processing || uploading}
                    onClick={() => {
                      setPreset(key);
                      void reprocessAll(pages, key, scanFilter);
                    }}
                    title={COMPRESSION_PRESETS[key].description}
                    className={`min-h-[34px] flex-1 rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                      preset === key
                        ? 'bg-blue-700 text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {COMPRESSION_PRESETS[key].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col"
              >
                <div className="relative aspect-[3/4] bg-slate-100 overflow-hidden">
                  <img
                    src={p.previewUrl}
                    alt={`Halaman scan ${idx + 1}`}
                    className="h-full w-full object-contain"
                  />
                  <span className="absolute left-1.5 top-1.5 rounded bg-slate-900/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    Hal {idx + 1}
                  </span>
                </div>
                <div className="p-2 space-y-1.5">
                  <p className="font-mono text-[10px] text-slate-600">
                    {formatBytes(p.originalSize)} &rarr;{' '}
                    <strong className="text-emerald-700">
                      {formatBytes(p.compressedSize)}
                    </strong>
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={processing || uploading}
                      onClick={() => void rotatePage(p.id)}
                      aria-label={`Putar halaman ${idx + 1} 90 derajat`}
                      className="flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCw className="h-3 w-3" aria-hidden="true" />
                      <span>Putar</span>
                    </button>
                    <button
                      type="button"
                      disabled={processing || uploading}
                      onClick={() => removePage(p.id)}
                      aria-label={`Hapus halaman ${idx + 1}`}
                      className="flex min-h-[30px] min-w-[30px] items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 text-[11px] space-y-1">
            <p className="text-slate-700">
              Total ukuran:{' '}
              <span className="font-mono line-through text-slate-400">
                {formatBytes(totalOriginal)}
              </span>{' '}
              <strong className="font-mono text-emerald-700">
                {formatBytes(totalCompressed)}
              </strong>
              {savingsPercent > 0 && (
                <span className="ml-1.5 font-semibold text-emerald-700">
                  (hemat {savingsPercent}%)
                </span>
              )}
            </p>
            <p className="text-slate-600 break-all">
              Nama otomatis:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {sampleFileName}
              </span>
            </p>
            <p className="text-slate-600 break-words">
              Folder Drive:{' '}
              <span className="font-semibold text-slate-900">
                {DRIVE_ASSIGNMENT_ROOT_FOLDER} / {folderNamePreview}
              </span>
            </p>
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={shareAnyone}
              onChange={(e) => setShareAnyone(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>
              Izinkan guru membuka berkas melalui tautan (mengatur izin Google Drive menjadi{' '}
              <strong>Siapa saja yang memiliki tautan dapat melihat</strong>). Jika tidak dicentang,
              berkas bersifat pribadi dan perlu Anda bagikan manual.
            </span>
          </label>

          <button
            type="button"
            disabled={processing || uploading}
            onClick={() => void handleUploadToDrive()}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {uploading || processing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {uploading
                ? uploadStepText ?? 'Mengunggah ke Google Drive...'
                : processing
                  ? 'Memproses kompresi gambar...'
                  : `Upload ${pages.length} Foto/Scan ke Google Drive`}
            </span>
          </button>
        </div>
      )}

      {processing && pages.length === 0 && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-blue-800">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Memproses dan mengompres gambar...</span>
        </p>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-camera-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 p-4 text-white space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="scan-camera-title" className="text-sm font-bold">
                Foto / Scan Tugas
              </h3>
              <button
                type="button"
                onClick={stopCamera}
                aria-label="Tutup kamera"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {cameraError ? (
              <div className="rounded-xl bg-amber-950/70 border border-amber-500/40 p-4 text-xs text-amber-100 space-y-3">
                <p>{cameraError}</p>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    cameraInputRef.current?.click();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Gunakan Kamera HP / Pilih Gambar</span>
                </button>
              </div>
            ) : (
              <>
                <div className="relative overflow-hidden rounded-xl bg-black aspect-[3/4] max-h-[60vh] mx-auto">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                  {/* Subtle document guide frame */}
                  <div className="pointer-events-none absolute inset-5 rounded-xl border-2 border-dashed border-white/60" />
                </div>
                <p className="text-center text-[11px] text-slate-300">
                  Posisikan lembar tugas di dalam bingkai agar hasil scan jelas.
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void captureFromVideo()}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      galleryInputRef.current?.click();
                    }}
                    className="min-h-[46px] rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Pilih Galeri
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
