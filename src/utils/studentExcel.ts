import writeXlsxFile from 'write-excel-file/browser';
import readXlsxFile from 'read-excel-file/browser';
import { SchoolClass } from '../types/academic';

export interface ExcelSheetData {
  name: string;
  rows: unknown[][];
}

export async function downloadStudentTemplate(classes: SchoolClass[]): Promise<void> {
  const headerTitles = [
    'Nama Lengkap *',
    'NISN *',
    'Nama Panggilan',
    'Kelas',
    'Jenis Kelamin (L/P)',
    'NIS',
    'Tempat Lahir',
    'Tanggal Lahir',
    'Agama',
    'Status dalam Keluarga',
    'Anak ke',
    'Alamat Peserta Didik',
    'No Telepon Siswa',
    'Sekolah Asal',
    'Diterima di Kelas',
    'Tanggal Diterima',
    'Nama Ayah',
    'Nama Ibu',
    'Alamat Orang Tua',
    'No Telepon Orang Tua',
    'Pekerjaan Ayah',
    'Pekerjaan Ibu',
    'Nama Wali Siswa',
    'Alamat Wali',
    'No Telepon Wali',
    'Pekerjaan Wali',
  ];

  const headerRow = headerTitles.map((title) => ({
    value: title,
    fontWeight: 'bold' as const,
  }));

  const sampleClass = classes[0]?.name ?? 'X-1';
  const guideRows = [
    [
      { value: 'Kolom', fontWeight: 'bold' as const },
      { value: 'Keterangan', fontWeight: 'bold' as const },
      { value: 'Contoh Isian', fontWeight: 'bold' as const },
    ],
    ['Nama Lengkap *', 'Wajib diisi (maksimal 120 karakter)', 'NAUFAL ALFI AL JAWI'],
    [
      'NISN *',
      'Wajib diisi, unik per siswa (maksimal 64 karakter). Gunakan format Teks (awali tanda petik \') agar angka 0 di depan tidak hilang.',
      "'0088899509",
    ],
    ['Nama Panggilan', 'Opsional. Nama panggilan siswa sehari-hari.', 'Naufal'],
    [
      'Kelas',
      'Opsional. Isi nama kelas di Data Master (format fleksibel: contoh XII 7, XII-7, atau 12-7 otomatis dicocokkan). Atau kosongkan lalu pilih Kelas Default saat upload.',
      sampleClass,
    ],
    ['Jenis Kelamin (L/P)', 'Opsional. Isi L/P (atau Laki-Laki / Perempuan / LK / PR).', 'L'],
    ['NIS', 'Opsional. Nomor Induk Siswa di sekolah.', '242510282'],
    ['Tempat Lahir', 'Opsional. Kota/Kabupaten kelahiran.', 'Bandung Barat'],
    ['Tanggal Lahir', 'Opsional. Format YYYY-MM-DD atau teks tanggal.', '2008-04-06'],
    ['Agama', 'Opsional. Contoh: Islam, Kristen, Katolik, Hindu, Buddha, Konghucu.', 'Islam'],
    ['Status dalam Keluarga', 'Opsional. Contoh: Anak Kandung.', 'Anak Kandung'],
    ['Anak ke', 'Opsional. Urutan anak dalam keluarga.', '1'],
    ['Alamat Peserta Didik', 'Opsional. Alamat lengkap domisili siswa.', 'Kp. Saar Mutiara RT/RW 003/006'],
    ['No Telepon Siswa', 'Opsional. Nomor telepon/HP siswa.', '088223041014'],
    ['Sekolah Asal', 'Opsional. Nama SMP/MTs asal.', 'SMP NEGERI 1 CILILIN'],
    ['Diterima di Kelas', 'Opsional. Tingkat saat pertama diterima (misal: X).', 'X'],
    ['Tanggal Diterima', 'Opsional. Format YYYY-MM-DD atau teks tanggal.', '2024-07-15'],
    ['Nama Ayah / Nama Ibu', 'Opsional. Nama lengkap orang tua kandung.', 'Samsul Anwar / Risma Hesty'],
    ['Alamat & Telp Orang Tua', 'Opsional. Alamat dan nomor telepon orang tua.', 'Kp. Saar Mutiara RT/RW 003/006'],
    ['Pekerjaan Ayah / Ibu', 'Opsional. Pekerjaan masing-masing orang tua.', 'Buruh / Karyawan Swasta'],
    ['Data Wali (4 kolom)', 'Opsional. Diisi jika siswa tinggal bersama wali.', ''],
    ['', '', ''],
    [
      { value: 'Daftar Kelas Aktif di Sekolah', fontWeight: 'bold' as const },
      { value: 'Tingkat', fontWeight: 'bold' as const },
      { value: 'Program', fontWeight: 'bold' as const },
    ],
    ...classes.map((c) => [c.name, `Kelas ${c.gradeLevel}`, c.program]),
  ];

  await writeXlsxFile([
    {
      sheet: 'Format Import Siswa',
      data: [headerRow],
      columns: headerTitles.map((_, i) => ({
        width: i === 0 || i === 11 || i === 18 || i === 23 ? 30 : i === 2 ? 28 : 20,
      })),
    },
    {
      sheet: 'Panduan & Daftar Kelas',
      data: guideRows,
      columns: [{ width: 28 }, { width: 66 }, { width: 32 }],
    },
  ]).toFile('format-import-siswa.xlsx');
}

function sheetHasNonEmptyRow(rows: unknown[][]): boolean {
  return rows.some((row) =>
    Array.isArray(row) &&
    row.some((cell) => String(cell ?? '').replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ').trim() !== '')
  );
}

function isGuideSheetName(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return lower.includes('panduan') || lower.includes('daftar kelas') || lower.includes('petunjuk');
}

function sheetLooksLikeStudentHeader(rows: unknown[][]): boolean {
  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const text = row
      .map((c) => String(c ?? '').toLowerCase())
      .join(' | ');
    if ((text.includes('nama') && (text.includes('nisn') || text.includes('nis') || text.includes('kelas'))) ||
        text.includes('format import')) {
      return true;
    }
  }
  return false;
}

export async function readStudentExcelSheets(file: File): Promise<ExcelSheetData[]> {
  try {
    const sheets = await readXlsxFile(file);
    return sheets.map((s) => ({
      name: s.sheet,
      rows: Array.isArray(s.data) ? (s.data as unknown[][]) : [],
    }));
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new Error(
      rawMsg
        ? `File Excel tidak dapat dibaca (${rawMsg}). Pastikan file berekstensi .xlsx yang tidak rusak atau tidak dikunci kata sandi.`
        : 'File Excel tidak dapat dibaca. Pastikan formatnya .xlsx yang valid.'
    );
  }
}

export function pickDefaultStudentSheet(
  sheets: ExcelSheetData[],
  preferredClassName?: string
): ExcelSheetData | null {
  if (sheets.length === 0) return null;

  const nonGuide = sheets.filter((s) => !isGuideSheetName(s.name));
  const pool = nonGuide.length > 0 ? nonGuide : sheets;

  const exactTemplate = pool.find(
    (s) => s.name.trim().toLowerCase() === 'format import siswa' && sheetHasNonEmptyRow(s.rows)
  );
  if (exactTemplate) return exactTemplate;

  if (preferredClassName) {
    const target = preferredClassName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const classMatch = pool.find(
      (s) => s.name.toLowerCase().replace(/[^a-z0-9]/g, '') === target && sheetHasNonEmptyRow(s.rows)
    );
    if (classMatch) return classMatch;
  }

  const headerMatch = pool.find((s) => sheetLooksLikeStudentHeader(s.rows));
  if (headerMatch) return headerMatch;

  const firstNonEmpty = pool.find((s) => sheetHasNonEmptyRow(s.rows));
  return firstNonEmpty ?? pool[0] ?? sheets[0];
}

export async function readStudentExcelFile(file: File): Promise<unknown[][]> {
  const sheets = await readStudentExcelSheets(file);
  const picked = pickDefaultStudentSheet(sheets);
  return picked ? picked.rows : [];
}
