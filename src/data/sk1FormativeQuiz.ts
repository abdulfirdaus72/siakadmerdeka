import type {
  EssayAutoGradeResult,
  EssayPartScore,
  QuizQuestion,
} from '../types/academic';
import { calculateQuizResult, type QuizPenaltyEvaluation } from '../utils/academicLogic';

export interface QuizPreset {
  id: string;
  title: string;
  tpHint: string;
  durationMinutes: number;
  penaltyPerViolation: number;
  kktp: number;
  description: string;
  questions: QuizQuestion[];
}

export const SK1_ESSAY_QUESTION_ID = 'sk1_q9';

export const DEFAULT_KELAS_X_KKTP = 73;

export const SK1_FORMATIVE_QUIZ_PRESET: QuizPreset = {
  id: 'preset_informatika_x_sk1',
  title: 'Asesmen Formatif — Sistem Komputer (TP SK.1)',
  tpHint: 'SK.1',
  durationMinutes: 25,
  penaltyPerViolation: 10,
  kktp: DEFAULT_KELAS_X_KKTP,
  description:
    'Informatika Fase E (Kelas X) · 8 Pilihan Ganda (80 poin) + 1 Uraian Singkat dinilai otomatis oleh sistem sesuai rubrik resmi (20 poin) · KKTP 73.',
  questions: [
    {
      id: 'sk1_q1',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 1',
      question:
        'Raka menyalakan laptop temannya yang kondisinya normal. Namun, saat ingin membuat poster digital, ternyata di laptop tersebut belum terpasang aplikasi desain maupun pengolah kata sehingga ia tidak dapat mulai mengerjakan tugas. Berdasarkan prinsip sistem komputer, pernyataan yang paling tepat adalah...',
      options: [
        'Hardware saja sudah cukup untuk menyelesaikan seluruh tugas komputasi.',
        'Sistem komputer hanya bekerja optimal apabila hardware, software, dan brainware saling melengkapi.',
        'Brainware merupakan pengganti fungsi software apabila aplikasi belum tersedia.',
        'Komputer tersebut mengalami kerusakan pada komponen perangkat input.',
        'Sistem operasi secara otomatis menggantikan seluruh fungsi aplikasi desain.',
      ],
      correctIndex: 1,
      explanation:
        'Hardware tanpa software aplikasi tidak dapat menjalankan tugas spesifik, dan keduanya membutuhkan brainware untuk mengoperasikan. Ketiganya adalah satu kesatuan yang saling melengkapi.',
    },
    {
      id: 'sk1_q2',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 2',
      question:
        'Saat rapat daring pengurus OSIS, Dinda menggunakan microphone untuk berbicara, webcam untuk menampilkan wajahnya kepada peserta lain, dan speaker untuk mendengarkan arahan pembina. Klasifikasi perangkat keras tersebut secara berurutan adalah...',
      options: [
        'Output, input, dan process',
        'Input, storage, dan output',
        'Output, output, dan input',
        'Input, input, dan output',
        'Process, input, dan output',
      ],
      correctIndex: 3,
      explanation:
        'Microphone (suara masuk) dan webcam (gambar masuk) termasuk perangkat input, sedangkan speaker (suara keluar) termasuk perangkat output.',
    },
    {
      id: 'sk1_q3',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 2',
      question:
        'Ketika membuka banyak tab browser dan aplikasi penyunting gambar secara bersamaan, komputer di laboratorium menjadi lambat. Namun, saat digunakan untuk menyimpan puluhan file tugas, kapasitas ruang simpannya masih sangat lega. Komponen yang kapasitas kerjanya paling relevan ditingkatkan beserta kelompok fungsinya adalah...',
      options: [
        'Hard disk (HDD) — perangkat storage permanen',
        'Scanner — perangkat input',
        'RAM — memori sementara pendukung process',
        'Printer — perangkat output',
        'Flashdisk — perangkat storage eksternal',
      ],
      correctIndex: 2,
      explanation:
        'Kinerja lambat saat multitasking dengan ruang simpan masih lega mengindikasikan keterbatasan RAM (memori sementara pendukung process), bukan HDD/SSD (storage permanen).',
    },
    {
      id: 'sk1_q4',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 3',
      question:
        'Perhatikan daftar perangkat lunak berikut:\n(1) Microsoft Windows 11\n(2) Linux Ubuntu\n(3) Google Chrome\n(4) Microsoft Excel\n(5) Android\nKelompok yang termasuk sistem operasi adalah...',
      options: [
        '(1), (2), dan (5)',
        '(1), (3), dan (4)',
        '(2), (3), dan (5)',
        '(1), (4), dan (5)',
        '(3), (4), dan (5)',
      ],
      correctIndex: 0,
      explanation:
        'Microsoft Windows 11 (1), Linux Ubuntu (2), dan Android (5) adalah sistem operasi. Google Chrome (3) adalah aplikasi peramban dan Microsoft Excel (4) adalah aplikasi pengolah angka.',
    },
    {
      id: 'sk1_q5',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 3',
      question:
        'Sebuah printer baru di ruang TU dihubungkan ke komputer melalui kabel USB. Lampu indikator printer sudah menyala, tetapi dokumen belum dapat dicetak dan komputer belum mengenali perangkat tersebut hingga staf memasang program khusus dari situs resmi produsen printer. Jenis software yang dipasang tersebut adalah...',
      options: [
        'Perangkat lunak aplikasi pengolah kata',
        'Sistem operasi jaringan',
        'Perangkat lunak presentasi',
        'Aplikasi peramban (browser)',
        'Device driver (penghubung perangkat keras dengan sistem operasi)',
      ],
      correctIndex: 4,
      explanation:
        'Program khusus agar sistem operasi dapat mengenali dan berkomunikasi dengan perangkat keras tertentu (seperti printer baru) disebut device driver.',
    },
    {
      id: 'sk1_q6',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 4',
      question:
        'Sekolah mengembangkan sistem perpustakaan berbasis web. Andi bertugas menulis kode program situs web, Bu Rina menginput data peminjaman buku harian lewat sistem tersebut, sedangkan Pak Budi menjaga keamanan server dan mengatur hak akses jaringan sekolah. Peran brainware mereka berturut-turut adalah...',
      options: [
        'Operator, programmer, dan teknisi',
        'Programmer, operator, dan system administrator',
        'System administrator, user, dan programmer',
        'Programmer, teknisi, dan operator',
        'Teknisi, operator, dan system administrator',
      ],
      correctIndex: 1,
      explanation:
        'Andi menulis kode (programmer), Bu Rina menjalankan input data harian (operator), dan Pak Budi mengelola keamanan server serta hak akses jaringan (system administrator).',
    },
    {
      id: 'sk1_q7',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 4',
      question:
        'Di laboratorium komputer, satu unit PC tidak dapat terhubung ke jaringan kabel dan beberapa tombol keyboard-nya tidak merespons. Peran brainware yang paling tepat ditugaskan untuk memeriksa kabel, memperbaiki kerusakan fisik, atau mengganti keyboard tersebut adalah...',
      options: [
        'Programmer',
        'Database administrator',
        'Desainer grafis',
        'Teknisi komputer',
        'Operator data',
      ],
      correctIndex: 3,
      explanation:
        'Pemeriksaan kabel jaringan fisik, perbaikan kerusakan perangkat, dan penggantian keyboard merupakan tugas utama teknisi komputer.',
    },
    {
      id: 'sk1_q8',
      type: 'mcq',
      points: 10,
      iktp: 'IKTP 5',
      question:
        'Nadia mengetik laporan praktikum menggunakan keyboard di Microsoft Word, menyimpan berkasnya ke SSD, lalu menekan tombol Print. Saat dicetak, kertas keluar dalam keadaan kosong karena tinta printer habis. Kesimpulan analisis keterkaitan komponen yang paling tepat adalah...',
      options: [
        'Kesalahan terjadi pada brainware karena salah memilih aplikasi pengolah kata.',
        'Kesalahan terjadi pada software sistem operasi karena gagal membaca perintah simpan.',
        'Gangguan terjadi pada perangkat output (hardware) sehingga hasil proses gagal ditampilkan pada media kertas.',
        'Gangguan terjadi pada perangkat input sehingga huruf tidak dapat masuk ke CPU.',
        'Gangguan terjadi pada perangkat storage karena SSD tidak mampu menyimpan dokumen cetak.',
      ],
      correctIndex: 2,
      explanation:
        'Input, pemrosesan, dan penyimpanan berjalan normal, tetapi hasil tidak tampak di kertas akibat tinta printer habis — gangguan terjadi pada perangkat output (hardware).',
    },
    {
      id: SK1_ESSAY_QUESTION_ID,
      type: 'essay',
      points: 20,
      iktp: 'IKTP 2–5 (Terpadu)',
      rubricKey: 'sk1_q9',
      question:
        'Panitia pentas seni SMAN 1 Cililin mendata kehadiran peserta menggunakan formulir digital di laptop, mengolah rekap datanya menggunakan spreadsheet, lalu menampilkan grafik jumlah peserta melalui proyektor di aula sekolah.',
      options: [],
      correctIndex: 0,
      explanation:
        'Penilaian otomatis menggunakan rubrik resmi: 9a (Hardware 3 + Software 3 + Brainware 4 = 10 poin), 9b (Alur kerja sama = 5 poin), dan 9c (Analisis dampak kendala = 5 poin).',
      essayParts: [
        {
          id: 'a_hw',
          label: '9a. (i) Contoh Hardware & Kategorinya',
          prompt: 'Sebutkan minimal 2 contoh hardware beserta kategorinya (input/process/output/storage).',
          maxPoints: 3,
          placeholder:
            'Kriteria skor tertinggi (3 poin): Sebutkan minimal 2 contoh hardware beserta kedua kategorinya secara tepat.',
        },
        {
          id: 'a_sw',
          label: '9a. (ii) Contoh Software & Kategorinya',
          prompt: 'Sebutkan minimal 2 contoh software beserta kategorinya (sistem operasi/aplikasi/utilitas atau driver).',
          maxPoints: 3,
          placeholder:
            'Kriteria skor tertinggi (3 poin): Sebutkan minimal 2 contoh software beserta kedua kategorinya secara tepat.',
        },
        {
          id: 'a_bw',
          label: '9a. (iii) Peran Brainware & Tugasnya',
          prompt: 'Sebutkan minimal 2 peran brainware beserta tugasnya yang relevan dalam skenario tersebut.',
          maxPoints: 4,
          placeholder:
            'Kriteria skor tertinggi (4 poin): Sebutkan minimal 2 peran brainware beserta tugas keduanya secara tepat dan relevan.',
        },
        {
          id: 'b',
          label: '9b. Alur Kerja Sama Ketiga Komponen',
          prompt:
            'Jelaskan secara singkat bagaimana ketiga komponen tersebut saling bekerja sama sejak data dimasukkan hingga grafik tampil di layar aula!',
          maxPoints: 5,
          placeholder:
            'Kriteria skor tertinggi (5 poin): Alur runtut (input → proses dengan OS/aplikasi → simpan → tampil/output) dan mencakup ketiga komponen (hardware, software, brainware).',
        },
        {
          id: 'c',
          label: '9c. Analisis Dampak Kendala (Pilih Salah Satu)',
          prompt:
            'Jelaskan dampak yang terjadi apabila kabel HDMI proyektor terputus ATAU software pengolah angka belum terpasang (pilih salah satu)!',
          maxPoints: 5,
          placeholder:
            'Kriteria skor tertinggi (5 poin): Sebutkan pilihan kasus, lalu jelaskan dampak spesifik dan logis dengan menyebut komponen terdampak serta bagian yang tetap berjalan.',
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Helpers & Pure Deterministic Rubric Grader (No LLM / No External Calls)
// ---------------------------------------------------------------------------

function normalizeAnswerText(raw: string | undefined): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s/-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasAnyTerm(text: string, terms: string[]): boolean {
  if (!text) return false;
  return terms.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`);
    return re.test(text);
  });
}

function hasAnySubstring(text: string, terms: string[]): boolean {
  if (!text) return false;
  return terms.some((term) => text.includes(term));
}

function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

interface CatalogItem {
  id: string;
  aliases: string[];
  validCategories: string[];
}

const HARDWARE_CATALOG: CatalogItem[] = [
  { id: 'keyboard', aliases: ['keyboard', 'papan ketik', 'papan tombol'], validCategories: ['input', 'masukan'] },
  { id: 'touchpad', aliases: ['touchpad', 'trackpad'], validCategories: ['input', 'masukan'] },
  { id: 'mouse', aliases: ['mouse', 'tetikus'], validCategories: ['input', 'masukan'] },
  { id: 'scanner', aliases: ['scanner', 'pemindai'], validCategories: ['input', 'masukan'] },
  { id: 'mic', aliases: ['microphone', 'mikrofon', 'mic'], validCategories: ['input', 'masukan'] },
  { id: 'webcam', aliases: ['webcam', 'kamera'], validCategories: ['input', 'masukan'] },
  { id: 'cpu', aliases: ['cpu', 'processor', 'prosesor', 'prossesor', 'microprocessor'], validCategories: ['process', 'proses', 'pemrosesan', 'pengolah', 'processing'] },
  { id: 'ram', aliases: ['ram', 'memori sementara', 'memory', 'memori'], validCategories: ['process', 'proses', 'pemrosesan', 'memori', 'penyimpanan sementara', 'storage'] },
  { id: 'gpu', aliases: ['gpu', 'vga', 'kartu grafis'], validCategories: ['process', 'proses', 'pemrosesan', 'output', 'keluaran'] },
  { id: 'projector', aliases: ['proyektor', 'projector', 'infocus', 'lcd proyektor'], validCategories: ['output', 'keluaran', 'tampilan', 'display'] },
  { id: 'screen', aliases: ['layar', 'monitor', 'screen', 'lcd'], validCategories: ['output', 'keluaran', 'tampilan', 'display'] },
  { id: 'speaker', aliases: ['speaker', 'pengeras suara', 'audio'], validCategories: ['output', 'keluaran'] },
  { id: 'printer', aliases: ['printer', 'pencetak'], validCategories: ['output', 'keluaran'] },
  { id: 'ssd', aliases: ['ssd', 'solid state'], validCategories: ['storage', 'penyimpanan', 'simpan', 'memori permanen'] },
  { id: 'hdd', aliases: ['hdd', 'harddisk', 'hard disk', 'harddrive'], validCategories: ['storage', 'penyimpanan', 'simpan', 'memori permanen'] },
  { id: 'flashdisk', aliases: ['flashdisk', 'flash disk', 'usb drive', 'pendrive'], validCategories: ['storage', 'penyimpanan', 'simpan'] },
  { id: 'cable', aliases: ['kabel hdmi', 'hdmi', 'kabel'], validCategories: ['output', 'keluaran', 'penghubung', 'konektor', 'input', 'periferal', 'transmisi'] },
  { id: 'laptop', aliases: ['laptop', 'komputer', 'pc', 'notebook'], validCategories: ['input', 'process', 'proses', 'output', 'storage', 'perangkat utama', 'unit sistem'] },
];

const SOFTWARE_CATALOG: CatalogItem[] = [
  { id: 'windows', aliases: ['windows', 'win 11', 'win 10', 'microsoft windows'], validCategories: ['sistem operasi', 'operating system', 'os'] },
  { id: 'macos', aliases: ['macos', 'mac os', 'osx', 'mac'], validCategories: ['sistem operasi', 'operating system', 'os'] },
  { id: 'linux', aliases: ['linux', 'ubuntu', 'debian', 'fedora'], validCategories: ['sistem operasi', 'operating system', 'os'] },
  { id: 'android', aliases: ['android'], validCategories: ['sistem operasi', 'operating system', 'os'] },
  { id: 'ios', aliases: ['ios', 'ipados'], validCategories: ['sistem operasi', 'operating system', 'os'] },
  { id: 'spreadsheet', aliases: ['excel', 'microsoft excel', 'google sheets', 'sheets', 'spreadsheet', 'libreoffice calc', 'calc', 'wps spreadsheet', 'pengolah angka'], validCategories: ['aplikasi', 'pengolah angka', 'spreadsheet', 'program aplikasi', 'perkantoran', 'office'] },
  { id: 'forms', aliases: ['google forms', 'google form', 'g form', 'gform', 'formulir digital', 'form digital', 'microsoft forms', 'forms', 'formulir'], validCategories: ['aplikasi', 'pengumpulan data', 'web', 'survei', 'formulir', 'program aplikasi', 'daring'] },
  { id: 'browser', aliases: ['chrome', 'google chrome', 'firefox', 'mozilla', 'edge', 'safari', 'browser', 'peramban', 'opera', 'brave'], validCategories: ['aplikasi', 'peramban', 'browser', 'web', 'program aplikasi'] },
  { id: 'office_other', aliases: ['word', 'microsoft word', 'powerpoint', 'ppt', 'google slides', 'google docs', 'presentasi'], validCategories: ['aplikasi', 'pengolah kata', 'presentasi', 'perkantoran', 'office'] },
  { id: 'driver', aliases: ['driver proyektor', 'driver hdmi', 'device driver', 'driver display', 'driver'], validCategories: ['driver', 'utilitas', 'utility', 'penghubung', 'sistem', 'device driver'] },
  { id: 'utility', aliases: ['antivirus', 'utilitas', 'utility', 'file manager', 'winrar', 'zip', 'pdf reader'], validCategories: ['utilitas', 'utility', 'sistem'] },
];

const BRAINWARE_ROLES: { id: string; aliases: string[]; taskHints: string[] }[] = [
  {
    id: 'operator',
    aliases: ['operator', 'panitia', 'petugas', 'staf', 'pencatat', 'sekretaris', 'bendahara'],
    taskHints: ['input', 'menginput', 'mendata', 'mengolah', 'rekap', 'merekap', 'mencatat', 'menampilkan', 'presentasi', 'menjalankan', 'mengoperasikan', 'memasukkan', 'mengumpulkan', 'menyimpan', 'membuat grafik', 'grafik'],
  },
  {
    id: 'user',
    aliases: ['peserta', 'user', 'pengguna', 'end user', 'end-user', 'siswa', 'pengunjung', 'audiens', 'tamu'],
    taskHints: ['mengisi', 'isi', 'daftar', 'absen', 'hadir', 'kehadiran', 'formulir', 'form', 'data diri', 'melihat', 'menonton', 'menggunakan'],
  },
  {
    id: 'technician',
    aliases: ['teknisi', 'it support', 'support', 'tim teknis', 'jaringan', 'teknis'],
    taskHints: ['menjaga', 'memeriksa', 'memperbaiki', 'menghubungkan', 'memasang', 'kabel', 'hdmi', 'proyektor', 'koneksi', 'perangkat', 'hardware', 'gangguan', 'servis', 'pemeliharaan', 'troubleshooting', 'menyiapkan'],
  },
  {
    id: 'admin',
    aliases: ['admin', 'administrator', 'system administrator', 'sysadmin', 'pengelola', 'koordinator', 'ketua panitia', 'ketua'],
    taskHints: ['mengatur', 'mengelola', 'hak akses', 'akun', 'keamanan', 'izin', 'mengawasi', 'server', 'formulir', 'jaringan', 'spreadsheet', 'membagikan', 'mengontrol', 'akses'],
  },
  {
    id: 'programmer',
    aliases: ['programmer', 'developer', 'pengembang'],
    taskHints: ['membuat', 'menulis', 'kode', 'program', 'aplikasi', 'sistem', 'web', 'formulir'],
  },
  {
    id: 'presenter',
    aliases: ['pembina', 'guru', 'mc', 'pembawa acara', 'presenter', 'narasumber'],
    taskHints: ['memantau', 'melihat', 'menampilkan', 'mengarahkan', 'membimbing', 'presentasi', 'mengawasi', 'mengecek'],
  },
];

const GENERAL_HW_CATEGORIES = [
  'input',
  'masukan',
  'process',
  'proses',
  'pemrosesan',
  'processing',
  'output',
  'keluaran',
  'storage',
  'penyimpanan',
  'memori',
];

const GENERAL_SW_CATEGORIES = [
  'sistem operasi',
  'operating system',
  'os',
  'aplikasi',
  'program aplikasi',
  'utilitas',
  'utility',
  'driver',
  'device driver',
  'penghubung',
  'pengolah angka',
  'peramban',
];

const GENERAL_BW_TASKS = [
  'input',
  'menginput',
  'mendata',
  'mengisi',
  'isi',
  'mengolah',
  'rekap',
  'merekap',
  'mencatat',
  'mengelola',
  'mengatur',
  'menjaga',
  'memeriksa',
  'memperbaiki',
  'menghubungkan',
  'memasang',
  'menampilkan',
  'mengoperasikan',
  'menjalankan',
  'hak akses',
  'keamanan',
  'membuat',
  'memantau',
  'mengawasi',
  'menyiapkan',
  'koneksi',
  'absensi',
  'kehadiran',
  'grafik',
];

function evaluateCatalogPart(
  raw: string,
  catalog: CatalogItem[],
  generalCategories: string[],
  maxPoints: number,
  domainLabel: string
): { score: number; feedback: string } {
  const text = normalizeAnswerText(raw);
  if (!text || text.length < 2) {
    return {
      score: 0,
      feedback: `Belum diisi. Cantumkan minimal 2 contoh ${domainLabel} beserta kategorinya.`,
    };
  }

  // Split by common separators so each item's category check prefers local context
  const segments = raw
    .toLowerCase()
    .split(/[\n;•]+|(?:\d+[).]\s*)|,\s*(?=[a-z0-9])/)
    .map((s) => normalizeAnswerText(s))
    .filter(Boolean);

  const matchedItems: { id: string; alias: string; categoryValid: boolean; categoryMentioned: boolean }[] = [];

  for (const item of catalog) {
    const matchedAlias = item.aliases.find((a) =>
      a.includes(' ') ? hasAnySubstring(text, [a]) : hasAnyTerm(text, [a])
    );
    if (!matchedAlias) continue;

    // Look for category in local segment first, then fallback to whole text
    const localSegs = segments.filter((s) =>
      matchedAlias.includes(' ') ? s.includes(matchedAlias) : hasAnyTerm(s, [matchedAlias])
    );
    const searchScope = localSegs.length > 0 ? localSegs.join(' ') : text;

    const validInLocal = item.validCategories.some((c) =>
      c.includes(' ') ? searchScope.includes(c) : hasAnyTerm(searchScope, [c])
    );
    const validInFull = item.validCategories.some((c) =>
      c.includes(' ') ? text.includes(c) : hasAnyTerm(text, [c])
    );
    const mentionedInLocal = generalCategories.some((c) =>
      c.includes(' ') ? searchScope.includes(c) : hasAnyTerm(searchScope, [c])
    );
    const mentionedInFull = generalCategories.some((c) =>
      c.includes(' ') ? text.includes(c) : hasAnyTerm(text, [c])
    );

    matchedItems.push({
      id: item.id,
      alias: matchedAlias,
      categoryValid: validInLocal || (localSegs.length <= 1 && validInFull),
      categoryMentioned: mentionedInLocal || mentionedInFull,
    });
  }

  const uniqueCount = matchedItems.length;
  const validCatCount = matchedItems.filter((m) => m.categoryValid).length;
  const anyCatMentioned = matchedItems.some((m) => m.categoryMentioned);

  if (uniqueCount === 0) {
    return {
      score: 0,
      feedback: `Belum terdeteksi contoh ${domainLabel} yang relevan sesuai skenario.`,
    };
  }

  const foundLabels = matchedItems.slice(0, 4).map((m) => m.alias).join(', ');

  if (uniqueCount >= 2 && validCatCount >= 2) {
    return {
      score: maxPoints,
      feedback: `Sangat baik! Terdeteksi ${uniqueCount} contoh ${domainLabel} (${foundLabels}) dengan kategori tepat.`,
    };
  }

  if ((uniqueCount >= 2 && validCatCount === 1) || (uniqueCount === 1 && validCatCount === 1)) {
    return {
      score: Math.min(maxPoints, 2),
      feedback:
        uniqueCount >= 2
          ? `Terdeteksi ${uniqueCount} contoh ${domainLabel} (${foundLabels}), namun baru 1 kategori yang tepat.`
          : `Baru 1 contoh ${domainLabel} (${foundLabels}) dengan kategori tepat. Tambahkan 1 contoh lagi untuk skor penuh.`,
    };
  }

  if (uniqueCount >= 2 && anyCatMentioned) {
    return {
      score: Math.min(maxPoints, 2),
      feedback: `Terdeteksi ${uniqueCount} contoh ${domainLabel} (${foundLabels}), tetapi kesesuaian kategori masih kurang tepat.`,
    };
  }

  return {
    score: 1,
    feedback: `Terdeteksi contoh ${domainLabel} (${foundLabels}), namun belum menyertakan kategori yang tepat.`,
  };
}

function scoreBrainwarePart(raw: string): { score: number; feedback: string } {
  const text = normalizeAnswerText(raw);
  if (!text || text.length < 2) {
    return {
      score: 0,
      feedback: 'Belum diisi. Sebutkan minimal 2 peran brainware beserta tugasnya.',
    };
  }

  const segments = raw
    .toLowerCase()
    .split(/[\n;•]+|(?:\d+[).]\s*)/)
    .map((s) => normalizeAnswerText(s))
    .filter(Boolean);

  const matchedRoles: { id: string; alias: string; hasTask: boolean }[] = [];

  for (const role of BRAINWARE_ROLES) {
    const matchedAlias = role.aliases.find((a) =>
      a.includes(' ') ? hasAnySubstring(text, [a]) : hasAnyTerm(text, [a])
    );
    if (!matchedAlias) continue;

    const localSegs = segments.filter((s) =>
      matchedAlias.includes(' ') ? s.includes(matchedAlias) : hasAnyTerm(s, [matchedAlias])
    );
    const localScope = localSegs.length > 0 ? localSegs.join(' ') : text;
    const hasLocalTask =
      role.taskHints.some((t) => (t.includes(' ') ? localScope.includes(t) : hasAnyTerm(localScope, [t]))) ||
      GENERAL_BW_TASKS.some((t) => (t.includes(' ') ? localScope.includes(t) : hasAnyTerm(localScope, [t])));

    matchedRoles.push({
      id: role.id,
      alias: matchedAlias,
      hasTask: hasLocalTask,
    });
  }

  const distinctRoles = matchedRoles.length;
  const rolesWithTasks = matchedRoles.filter((r) => r.hasTask).length;
  const globalTaskMatches = GENERAL_BW_TASKS.filter((t) =>
    t.includes(' ') ? text.includes(t) : hasAnyTerm(text, [t])
  ).length;
  const roleList = matchedRoles.slice(0, 4).map((r) => r.alias).join(', ');

  if (distinctRoles === 0) {
    return {
      score: 0,
      feedback: 'Belum terdeteksi peran brainware yang relevan (mis. panitia/operator, peserta/user, teknisi, admin).',
    };
  }

  if (distinctRoles >= 2 && (rolesWithTasks >= 2 || globalTaskMatches >= 2)) {
    return {
      score: 4,
      feedback: `Sangat baik! Terdeteksi ${distinctRoles} peran brainware (${roleList}) beserta tugasnya.`,
    };
  }

  if (distinctRoles >= 2 && (rolesWithTasks === 1 || globalTaskMatches === 1)) {
    return {
      score: 3,
      feedback: `Terdeteksi ${distinctRoles} peran brainware (${roleList}), namun penjelasan tugas salah satunya kurang lengkap.`,
    };
  }

  if (distinctRoles === 1 && rolesWithTasks >= 1) {
    return {
      score: 2,
      feedback: `Terdeteksi 1 peran brainware (${roleList}) dengan tugas yang tepat. Tambahkan 1 peran lagi untuk skor penuh.`,
    };
  }

  if (distinctRoles >= 2) {
    return {
      score: 2,
      feedback: `Terdeteksi ${distinctRoles} peran brainware (${roleList}), namun belum menjelaskan tugas masing-masing.`,
    };
  }

  return {
    score: 1,
    feedback: `Terdeteksi 1 peran brainware (${roleList}), namun belum menjelaskan tugasnya.`,
  };
}

function scoreWorkflowPart(raw: string): { score: number; feedback: string } {
  const text = normalizeAnswerText(raw);
  if (!text || text.length < 3) {
    return {
      score: 0,
      feedback: 'Belum diisi. Jelaskan alur kerja sama hardware, software, dan brainware secara runtut.',
    };
  }

  const hasBrainware =
    hasAnySubstring(text, ['brainware', 'panitia', 'operator', 'peserta', 'user', 'pengguna', 'admin', 'teknisi', 'manusia', 'siswa']);
  const hasHardware =
    hasAnySubstring(text, ['hardware', 'perangkat keras', 'laptop', 'komputer', 'keyboard', 'touchpad', 'mouse', 'cpu', 'ram', 'prosesor', 'ssd', 'hdd', 'storage', 'proyektor', 'layar', 'monitor', 'hdmi', 'kabel']);
  const hasSoftware =
    hasAnySubstring(text, ['software', 'perangkat lunak', 'aplikasi', 'sistem operasi', 'os ', 'windows', 'linux', 'macos', 'spreadsheet', 'excel', 'sheets', 'formulir', 'form', 'browser', 'driver']);

  const componentCount = [hasBrainware, hasHardware, hasSoftware].filter(Boolean).length;

  const hasInputStage = hasAnySubstring(text, ['input', 'memasukkan', 'masukkan', 'masuk', 'mengisi', 'isi data', 'mendata', 'ketik', 'mengetik', 'formulir', 'form', 'keyboard', 'touchpad']);
  const hasProcessStage = hasAnySubstring(text, ['proses', 'diproses', 'memproses', 'olah', 'diolah', 'mengolah', 'rekap', 'hitung', 'dihitung', 'cpu', 'ram', 'spreadsheet', 'excel', 'sheets']);
  const hasStorageStage = hasAnySubstring(text, ['simpan', 'disimpan', 'menyimpan', 'tersimpan', 'storage', 'ssd', 'hdd', 'harddisk', 'hard disk', 'memori', 'database', 'cloud', 'drive', 'file', 'berkas', 'data tersimpan']);
  const hasOutputStage = hasAnySubstring(text, ['output', 'tampil', 'ditampilkan', 'menampilkan', 'muncul', 'keluar', 'proyektor', 'layar', 'aula', 'monitor', 'grafik', 'hasil']);

  const stageCount = [hasInputStage, hasProcessStage, hasStorageStage, hasOutputStage].filter(Boolean).length;
  const words = countWords(text);

  const missingStages: string[] = [];
  if (!hasInputStage) missingStages.push('input');
  if (!hasProcessStage) missingStages.push('proses/olah');
  if (!hasStorageStage) missingStages.push('simpan/storage');
  if (!hasOutputStage) missingStages.push('tampil/output');

  const missingComponents: string[] = [];
  if (!hasHardware) missingComponents.push('hardware');
  if (!hasSoftware) missingComponents.push('software');
  if (!hasBrainware) missingComponents.push('brainware');

  if (componentCount === 3 && stageCount === 4) {
    return {
      score: 5,
      feedback: 'Sangat baik! Alur lengkap (input → proses → simpan → output) dan mencakup ketiga komponen (HW, SW, BW).',
    };
  }

  if (componentCount === 3 && stageCount === 3) {
    return {
      score: 4,
      feedback: `Baik! Ketiga komponen sudah disebut, namun tahap ${missingStages.join(', ')} belum disebutkan secara jelas.`,
    };
  }

  if ((componentCount === 3 && stageCount === 2) || (componentCount === 2 && stageCount >= 3)) {
    const notes: string[] = [];
    if (missingComponents.length > 0) notes.push(`komponen belum disebut: ${missingComponents.join(', ')}`);
    if (missingStages.length > 0) notes.push(`tahap belum lengkap: ${missingStages.join(', ')}`);
    return {
      score: 3,
      feedback: `Cukup baik, tetapi masih perlu dilengkapi (${notes.join('; ')}).`,
    };
  }

  if (componentCount >= 2 || stageCount >= 2 || (words >= 5 && (componentCount >= 1 || stageCount >= 1))) {
    return {
      score: 2,
      feedback: 'Penjelasan masih umum atau alur kerja sama belum runtut. Pastikan mencakup input, proses, simpan, dan output.',
    };
  }

  if (componentCount >= 1 || stageCount >= 1) {
    return {
      score: 1,
      feedback: 'Jawaban terlalu singkat dan belum menunjukkan keterkaitan ketiga komponen.',
    };
  }

  return {
    score: 0,
    feedback: 'Jawaban belum relevan dengan alur kerja sama hardware, software, dan brainware.',
  };
}

function scoreImpactPart(raw: string): { score: number; feedback: string } {
  const text = normalizeAnswerText(raw);
  if (!text || text.length < 3) {
    return {
      score: 0,
      feedback: 'Belum diisi. Pilih salah satu kasus (HDMI terputus atau spreadsheet belum terpasang) lalu jelaskan dampaknya.',
    };
  }

  // Branch 1: Kabel HDMI proyektor terputus
  const mentionsHdmiCase = hasAnySubstring(text, ['hdmi', 'kabel', 'proyektor', 'projector', 'layar aula', 'terputus', 'putus', 'lepas', 'tidak tersambung']);
  const hdmiImpact = hasAnySubstring(text, [
    'gagal tampil',
    'gagal muncul',
    'gagal keluar',
    'gagal menampilkan',
    'tidak tampil',
    'tidak muncul',
    'tidak bisa tampil',
    'tidak bisa muncul',
    'tidak dapat tampil',
    'tidak dapat muncul',
    'tidak dapat ditampilkan',
    'tidak bisa ditampilkan',
    'tidak terlihat',
    'tidak bisa dilihat',
    'tidak keluar',
    'tidak menampilkan',
    'tanpa tampilan',
    'tampilan mati',
    'tampilan hilang',
    'gambar hilang',
    'blank',
    'gelap',
    'kosong',
    'output gagal',
    'output terganggu',
    'perangkat output',
    'proyektor mati',
    'tidak menyala',
    'tidak ada tampilan',
    'tidak ada gambar',
    'no signal',
    'tidak ada sinyal',
    'kehilangan sinyal',
  ]);
  const hdmiStillWorks = hasAnySubstring(text, ['tetap', 'masih', 'berjalan', 'normal', 'aman', 'tidak hilang', 'diproses', 'tersimpan', 'disimpan', 'ada di laptop', 'di laptop', 'di komputer', 'tetap ada', 'tetap bisa', 'masih bisa', 'input tetap', 'proses tetap', 'storage']);

  // Branch 2: Software pengolah angka / spreadsheet belum terpasang
  const mentionsSwCase = hasAnySubstring(text, ['spreadsheet', 'pengolah angka', 'excel', 'sheets', 'aplikasi', 'software', 'perangkat lunak', 'belum terpasang', 'tidak terpasang', 'belum diinstal', 'tidak ada aplikasi', 'tidak terinstal']);
  const swImpact = hasAnySubstring(text, [
    'tidak bisa diolah',
    'tidak dapat diolah',
    'gagal diolah',
    'gagal mengolah',
    'belum bisa diolah',
    'sulit diolah',
    'tidak bisa direkap',
    'tidak dapat direkap',
    'belum bisa direkap',
    'gagal merekap',
    'tidak bisa membuat grafik',
    'tidak dapat membuat grafik',
    'gagal membuat grafik',
    'grafik tidak',
    'rekap tidak',
    'tidak bisa dihitung',
    'tidak dapat dihitung',
    'tidak otomatis',
    'secara manual',
    'manual',
    'terhambat',
    'terkendala',
    'tidak bisa memproses',
    'tidak dapat memproses',
    'gagal memproses',
    'tidak dapat diproses',
    'tidak bisa diproses',
  ]);
  const swStillWorks = hasAnySubstring(text, ['data mentah', 'data tetap', 'tetap tersimpan', 'masih tersimpan', 'formulir tetap', 'tetap ada', 'masih ada', 'laptop tetap', 'hardware tetap', 'tetap normal', 'tetap menyala', 'tidak rusak', 'tetap berjalan', 'masih bisa diisi', 'masih bisa dikumpulkan', 'tetap masuk', 'aman', 'tetap']);

  const hdmiScore = !mentionsHdmiCase
    ? 0
    : hdmiImpact && hdmiStillWorks
      ? 5
      : hdmiImpact
        ? 4
        : hdmiStillWorks
          ? 2
          : 1;

  const swScore = !mentionsSwCase
    ? 0
    : swImpact && swStillWorks
      ? 5
      : swImpact
        ? 4
        : swStillWorks
          ? 2
          : 1;

  if (hdmiScore === 0 && swScore === 0) {
    if (countWords(text) >= 4 && hasAnySubstring(text, ['gagal', 'tidak bisa', 'tidak dapat', 'rusak', 'error', 'masalah', 'terganggu', 'berhenti'])) {
      return {
        score: 1,
        feedback: 'Penjelasan terlalu umum tanpa menyebut kasus kendala spesifik (HDMI terputus atau spreadsheet belum terpasang).',
      };
    }
    return {
      score: 0,
      feedback: 'Jawaban belum relevan dengan salah satu kasus kendala pada soal.',
    };
  }

  if (hdmiScore >= swScore) {
    if (hdmiScore === 5) {
      return {
        score: 5,
        feedback: 'Sangat baik! Dampak terputusnya HDMI pada output layar aula dijelaskan tepat beserta bagian yang tetap berjalan di laptop.',
      };
    }
    if (hdmiScore === 4) {
      return {
        score: 4,
        feedback: 'Dampak utama (tampilan/output ke proyektor terganggu) sudah tepat; tambahkan penjelasan bagian yang tetap berjalan di laptop untuk skor penuh.',
      };
    }
    return {
      score: Math.max(1, hdmiScore),
      feedback: 'Analisis kasus HDMI masih terlalu umum; jelaskan dampak pada output serta status data di laptop.',
    };
  }

  if (swScore === 5) {
    return {
      score: 5,
      feedback: 'Sangat baik! Dampak belum terpasangnya pengolah angka terhadap rekap/grafik dijelaskan tepat beserta bagian yang tetap aman.',
    };
  }
  if (swScore === 4) {
    return {
      score: 4,
      feedback: 'Dampak utama (data tidak dapat diolah menjadi rekap/grafik otomatis) sudah tepat; tambahkan status data mentah/hardware untuk skor penuh.',
    };
  }
  return {
    score: Math.max(1, swScore),
    feedback: 'Analisis kasus software masih terlalu umum; jelaskan dampaknya pada pengolahan data menjadi rekap/grafik.',
  };
}

export function scoreSk1EssayParts(
  partAnswers: Record<string, string>
): EssayAutoGradeResult {
  const hw = evaluateCatalogPart(
    partAnswers['a_hw'] ?? '',
    HARDWARE_CATALOG,
    GENERAL_HW_CATEGORIES,
    3,
    'hardware'
  );
  const sw = evaluateCatalogPart(
    partAnswers['a_sw'] ?? '',
    SOFTWARE_CATALOG,
    GENERAL_SW_CATEGORIES,
    3,
    'software'
  );
  const bw = scoreBrainwarePart(partAnswers['a_bw'] ?? '');
  const flow = scoreWorkflowPart(partAnswers['b'] ?? '');
  const impact = scoreImpactPart(partAnswers['c'] ?? '');

  const parts: EssayPartScore[] = [
    { partId: 'a_hw', label: '9a. (i) Hardware & Kategori', score: hw.score, maxPoints: 3, feedback: hw.feedback },
    { partId: 'a_sw', label: '9a. (ii) Software & Kategori', score: sw.score, maxPoints: 3, feedback: sw.feedback },
    { partId: 'a_bw', label: '9a. (iii) Brainware & Tugas', score: bw.score, maxPoints: 4, feedback: bw.feedback },
    { partId: 'b', label: '9b. Alur Kerja Sama', score: flow.score, maxPoints: 5, feedback: flow.feedback },
    { partId: 'c', label: '9c. Analisis Dampak', score: impact.score, maxPoints: 5, feedback: impact.feedback },
  ];

  const totalScore = parts.reduce((acc, p) => acc + p.score, 0);
  const maxScore = parts.reduce((acc, p) => acc + p.maxPoints, 0);
  const isComplete = ['a_hw', 'a_sw', 'a_bw', 'b', 'c'].every(
    (k) => String(partAnswers[k] ?? '').trim().length > 0
  );

  return { totalScore, maxScore, parts, isComplete };
}

export interface MixedQuizEvaluation extends QuizPenaltyEvaluation {
  mcqScore: number;
  mcqMaxScore: number;
  mcqTotalQuestions: number;
  essayScore: number;
  essayMaxScore: number;
  essayGrading?: Record<string, EssayAutoGradeResult>;
}

export function getEssayAnswerKey(questionId: string, partId: string): string {
  return `${questionId}:${partId}`;
}

export function extractQuestionPartAnswers(
  questionId: string,
  allEssayAnswers: Record<string, string> | undefined
): Record<string, string> {
  if (!allEssayAnswers) return {};
  const prefix = `${questionId}:`;
  const extracted: Record<string, string> = {};
  for (const [key, val] of Object.entries(allEssayAnswers)) {
    if (key.startsWith(prefix)) {
      extracted[key.slice(prefix.length)] = String(val ?? '');
    }
  }
  return extracted;
}

export function isWeightedOrEssayQuiz(questions: QuizQuestion[]): boolean {
  return questions.some((q) => q.type === 'essay' || (typeof q.points === 'number' && q.points > 0));
}

export function scoreCustomEssayParts(
  essayParts: NonNullable<QuizQuestion['essayParts']>,
  partAnswers: Record<string, string>
): EssayAutoGradeResult {
  const parts: EssayPartScore[] = essayParts.map((part) => {
    const raw = String(partAnswers[part.id] ?? '');
    const text = normalizeAnswerText(raw);
    const maxPts = Math.max(1, Math.round(part.maxPoints || 1));

    if (!text) {
      return {
        partId: part.id,
        label: part.label,
        score: 0,
        maxPoints: maxPts,
        feedback: 'Belum diisi.',
      };
    }

    const keywords = (part.rubricKeywords ?? [])
      .map((kw) => normalizeAnswerText(kw))
      .filter(Boolean);

    if (keywords.length > 0) {
      const matched = keywords.filter((kw) =>
        kw.includes(' ') ? text.includes(kw) : hasAnyTerm(text, [kw])
      );
      const score = Math.max(
        0,
        Math.min(maxPts, Math.round((matched.length / keywords.length) * maxPts))
      );
      const missing = keywords.filter((kw) => !matched.includes(kw));
      return {
        partId: part.id,
        label: part.label,
        score,
        maxPoints: maxPts,
        feedback:
          matched.length === keywords.length
            ? `Sangat baik! Seluruh kata kunci (${matched.join(', ')}) terdeteksi.`
            : matched.length > 0
              ? `Terdeteksi ${matched.length}/${keywords.length} kata kunci (${matched.join(', ')}). Belum muncul: ${missing.slice(0, 3).join(', ')}.`
              : `Kata kunci yang diharapkan belum terdeteksi.`,
      };
    }

    const words = countWords(text);
    const score = words >= 8 ? maxPts : words >= 4 ? Math.max(1, Math.round(maxPts * 0.6)) : Math.max(1, Math.round(maxPts * 0.3));
    return {
      partId: part.id,
      label: part.label,
      score,
      maxPoints: maxPts,
      feedback:
        words >= 8
          ? 'Jawaban lengkap dan relevan (dinilai otomatis dari kelengkapan; guru dapat meninjau ulang bila perlu).'
          : 'Jawaban masih singkat; lengkapi penjelasan untuk memperoleh skor maksimal.',
    };
  });

  const totalScore = parts.reduce((acc, p) => acc + p.score, 0);
  const maxScore = parts.reduce((acc, p) => acc + p.maxPoints, 0);
  const isComplete =
    essayParts.length > 0 &&
    essayParts.every((p) => String(partAnswers[p.id] ?? '').trim().length > 0);

  return { totalScore, maxScore, parts, isComplete };
}

export function calculateMixedQuizResult(
  questions: QuizQuestion[],
  mcqAnswers: Record<string, number>,
  essayAnswers: Record<string, string> = {},
  violationCount = 0,
  penaltyPerViolation = 10
): MixedQuizEvaluation {
  if (!isWeightedOrEssayQuiz(questions)) {
    const legacy = calculateQuizResult(questions, mcqAnswers, violationCount, penaltyPerViolation);
    return {
      ...legacy,
      mcqScore: legacy.rawScore,
      mcqMaxScore: 100,
      mcqTotalQuestions: legacy.totalQuestions,
      essayScore: 0,
      essayMaxScore: 0,
    };
  }

  let mcqScore = 0;
  let mcqMaxScore = 0;
  let mcqCorrect = 0;
  let mcqTotal = 0;
  let essayScore = 0;
  let essayMaxScore = 0;
  const essayGrading: Record<string, EssayAutoGradeResult> = {};

  for (const q of questions) {
    if (q.type === 'essay') {
      const partAnswers = extractQuestionPartAnswers(q.id, essayAnswers);
      const maxPts =
        typeof q.points === 'number' && q.points > 0
          ? q.points
          : (q.essayParts ?? []).reduce((sum, p) => sum + p.maxPoints, 0) || 20;
      const graded =
        q.rubricKey === 'sk1_q9'
          ? scoreSk1EssayParts(partAnswers)
          : scoreCustomEssayParts(
              q.essayParts && q.essayParts.length > 0
                ? q.essayParts
                : [
                    {
                      id: 'ans',
                      label: 'Jawaban Uraian',
                      prompt: q.question,
                      maxPoints: maxPts,
                    },
                  ],
              partAnswers
            );
      const normalized =
        graded.maxScore > 0 && graded.maxScore !== maxPts
          ? Math.round((graded.totalScore / graded.maxScore) * maxPts)
          : graded.totalScore;
      essayGrading[q.id] = graded;
      essayScore += normalized;
      essayMaxScore += maxPts;
    } else {
      const pts = typeof q.points === 'number' && q.points > 0 ? q.points : 10;
      mcqMaxScore += pts;
      mcqTotal += 1;
      if (mcqAnswers[q.id] === q.correctIndex) {
        mcqScore += pts;
        mcqCorrect += 1;
      }
    }
  }

  const totalMax = mcqMaxScore + essayMaxScore;
  const rawTotal = mcqScore + essayScore;
  const rawScore =
    totalMax > 0 ? Math.max(0, Math.min(100, Math.round((rawTotal / totalMax) * 100))) : 0;

  const safeViolations = Math.max(
    0,
    Math.min(100, Math.floor(Number.isFinite(violationCount) ? violationCount : 0))
  );
  const safePenaltyRate = Math.max(
    0,
    Math.min(50, Math.floor(Number.isFinite(penaltyPerViolation) ? penaltyPerViolation : 10))
  );
  const penaltyPoints = Math.min(rawScore, safeViolations * safePenaltyRate);
  const finalScore = Math.max(0, rawScore - penaltyPoints);

  return {
    score: finalScore,
    rawScore,
    correctCount: mcqCorrect,
    totalQuestions: questions.length,
    mcqScore,
    mcqMaxScore,
    mcqTotalQuestions: mcqTotal,
    essayScore,
    essayMaxScore,
    essayGrading: Object.keys(essayGrading).length > 0 ? essayGrading : undefined,
    violationCount: safeViolations,
    penaltyPoints,
  };
}

export interface KktpStatusInfo {
  category: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan';
  status: 'Tuntas' | 'Belum Tuntas';
  isTuntas: boolean;
  recommendation: string;
  badgeClass: string;
}

export function resolveQuizKktp(gradeLevel?: number, subjectKktp?: number): number {
  if (gradeLevel === 10) return DEFAULT_KELAS_X_KKTP;
  if (typeof subjectKktp === 'number' && Number.isFinite(subjectKktp) && subjectKktp > 0) {
    return Math.max(50, Math.min(100, Math.round(subjectKktp)));
  }
  return 75;
}

export function getSk1KktpStatus(
  score: number,
  kktp: number = DEFAULT_KELAS_X_KKTP
): KktpStatusInfo {
  const safeScore = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  const safeKktp = Math.max(50, Math.min(95, Math.round(Number.isFinite(kktp) ? kktp : DEFAULT_KELAS_X_KKTP)));
  if (safeScore >= 85) {
    return {
      category: 'Sangat Baik',
      status: 'Tuntas',
      isTuntas: true,
      recommendation:
        'Melanjutkan ke TP berikutnya serta dapat dilibatkan sebagai pengayaan / tutor sebaya saat praktik laboratorium.',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (safeScore >= safeKktp) {
    return {
      category: 'Baik',
      status: 'Tuntas',
      isTuntas: true,
      recommendation:
        `Telah mencapai KKTP (${safeKktp}); siap melanjutkan ke materi pertemuan berikutnya.`,
      badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    };
  }
  if (safeScore >= 60) {
    return {
      category: 'Cukup',
      status: 'Belum Tuntas',
      isTuntas: false,
      recommendation:
        `Penguatan terarah pada nomor soal/IKTP yang masih keliru untuk mencapai KKTP ${safeKktp} (remedial ringan 10–15 menit).`,
      badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    };
  }
  return {
    category: 'Perlu Bimbingan',
    status: 'Belum Tuntas',
    isTuntas: false,
    recommendation:
      `Pendampingan ulang menggunakan contoh fisik langsung di lab komputer dan latihan klasifikasi komponen sederhana (KKTP ${safeKktp}).`,
    badgeClass: 'bg-red-50 text-red-800 border-red-200',
  };
}
