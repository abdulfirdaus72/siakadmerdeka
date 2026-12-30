import {
  COMPRESSION_PRESETS,
  type CompressionPreset,
  type ScanFilterMode,
} from './scanUpload';

export interface ProcessedScanResult {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca gambar. Pastikan berkas berformat JPG, PNG, atau WebP.'));
    };
    img.src = objectUrl;
  });
}

function applyScanFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: ScanFilterMode
): void {
  if (mode === 'original') return;
  const imageData = ctx.getImageData(0, 0, width, height);
  const d = imageData.data;

  if (mode === 'document') {
    // Clean document look: brighten paper background while keeping ink crisp
    const contrast = 1.32;
    const brightness = 18;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Blend lightly toward luminance so shadows flatten cleanly while keeping highlights/ink colors
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const nr = r * 0.45 + lum * 0.55;
      const ng = g * 0.45 + lum * 0.55;
      const nb = b * 0.45 + lum * 0.55;
      d[i] = Math.min(255, Math.max(0, (nr - 128) * contrast + 128 + brightness));
      d[i + 1] = Math.min(255, Math.max(0, (ng - 128) * contrast + 128 + brightness));
      d[i + 2] = Math.min(255, Math.max(0, (nb - 128) * contrast + 128 + brightness));
    }
  } else if (mode === 'bw') {
    // Compute mean luminance for adaptive global threshold (works well on varied lighting)
    let sumLum = 0;
    const pixelCount = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      sumLum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    }
    const meanLum = pixelCount > 0 ? sumLum / pixelCount : 140;
    const threshold = Math.min(185, Math.max(95, meanLum - 18));

    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Soft knee keeps handwriting anti-aliased and readable
      let val: number;
      if (lum > threshold + 22) {
        val = 255;
      } else if (lum < threshold - 26) {
        val = 22;
      } else {
        const t = (lum - (threshold - 26)) / 48;
        val = Math.round(22 + t * 233);
      }
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

export async function processImageForScan(
  sourceBlob: Blob,
  options: {
    preset: CompressionPreset;
    filter: ScanFilterMode;
    rotationDeg: number;
  }
): Promise<ProcessedScanResult> {
  const cfg = COMPRESSION_PRESETS[options.preset];
  const img = await loadImageFromBlob(sourceBlob);
  const rotation = ((options.rotationDeg % 360) + 360) % 360;
  const swapDims = rotation === 90 || rotation === 270;

  const rawW = img.naturalWidth || img.width;
  const rawH = img.naturalHeight || img.height;
  const rotatedW = swapDims ? rawH : rawW;
  const rotatedH = swapDims ? rawW : rawH;

  const maxSide = Math.max(rotatedW, rotatedH, 1);
  const scale = maxSide > cfg.maxDimension ? cfg.maxDimension / maxSide : 1;
  const targetW = Math.max(1, Math.round(rotatedW * scale));
  const targetH = Math.max(1, Math.round(rotatedH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar Canvas.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);

  ctx.save();
  ctx.translate(targetW / 2, targetH / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  const drawW = swapDims ? targetH : targetW;
  const drawH = swapDims ? targetW : targetH;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  applyScanFilter(ctx, targetW, targetH, options.filter);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Gagal mengompresi gambar hasil foto/scan.'));
      },
      'image/jpeg',
      cfg.quality
    );
  });

  const previewUrl = URL.createObjectURL(blob);
  return {
    blob,
    previewUrl,
    width: targetW,
    height: targetH,
    originalSize: sourceBlob.size,
    compressedSize: blob.size,
  };
}
