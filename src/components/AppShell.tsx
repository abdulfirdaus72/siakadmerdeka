import React, { useEffect, useState } from 'react';
import {
  Award,
  Ban,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Database,
  FileText,
  GraduationCap,
  Home,
  Layers,
  LogIn,
  LogOut,
  RotateCcw,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { ROLES } from '../data/seedData';
import { RoleId } from '../types/academic';
import { extractEmailDomain, isEmailInAllowedDomains } from '../utils/authLogic';
import { AdminViews } from './AdminViews';
import { DatabaseDocsView } from './DatabaseDocsView';
import { GuruViews } from './GuruViews';
import { KepsekViews } from './KepsekViews';
import { OrtuViews } from './OrtuViews';
import { SiswaViews } from './SiswaViews';
import { WaliKelasViews } from './WaliKelasViews';

interface NavTabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const AppShell: React.FC = () => {
  const {
    authReady,
    authUser,
    authLoading,
    authError,
    isCloudAdmin,
    currentAccount,
    accountStatus,
    pendingAccountCount,
    accessSettings,
    isAccountLinked,
    signIn,
    signOut,
    activeRole,
    activeUser,
    users,
    classes,
    switchRole,
    switchPreviewUser,
    resetDemoData,
    updateOwnAccountNote,
    notifications,
  } = useAcademic();
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [previewClassFilter, setPreviewClassFilter] = useState<string>('semua');
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState<string | null>(null);
  const [noteErrorMsg, setNoteErrorMsg] = useState<string | null>(null);

  const allStudents = React.useMemo(
    () =>
      users
        .filter((u) => u.roleId === 'siswa')
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [users]
  );

  const sortedClasses = React.useMemo(
    () =>
      classes
        .slice()
        .sort((a, b) => a.gradeLevel - b.gradeLevel || a.name.localeCompare(b.name, 'id')),
    [classes]
  );

  const studentsWithoutClassCount = React.useMemo(
    () => allStudents.filter((s) => !s.classId).length,
    [allStudents]
  );

  const filteredPreviewStudents = React.useMemo(() => {
    if (previewClassFilter === 'semua') return allStudents;
    if (previewClassFilter === '__none__') return allStudents.filter((s) => !s.classId);
    return allStudents.filter((s) => s.classId === previewClassFilter);
  }, [allStudents, previewClassFilter]);

  const classNameMap = React.useMemo(
    () => new Map(classes.map((c) => [c.id, c.name])),
    [classes]
  );

  const handlePreviewClassChange = (nextClassId: string) => {
    setPreviewClassFilter(nextClassId);
    const list =
      nextClassId === 'semua'
        ? allStudents
        : nextClassId === '__none__'
          ? allStudents.filter((s) => !s.classId)
          : allStudents.filter((s) => s.classId === nextClassId);
    if (list.length > 0) {
      switchPreviewUser('siswa', list[0].id);
    }
  };

  const handlePreviewStudentChange = (studentId: string) => {
    switchPreviewUser('siswa', studentId);
  };

  useEffect(() => {
    setNoteInput(currentAccount?.note ?? '');
  }, [currentAccount?.note]);

  const unreadOrtuNotifs = notifications.filter(
    (n) => !n.isRead && (activeUser.childId ? n.studentId === activeUser.childId : true)
  ).length;

  const getTabsForRole = (role: RoleId): NavTabItem[] => {
    switch (role) {
      case 'admin':
        return [
          { id: 'beranda', label: 'Beranda', icon: Home },
          { id: 'master', label: 'Master', icon: Layers },
          {
            id: 'pengguna',
            label: 'Pengguna',
            icon: Users,
            badge: pendingAccountCount > 0 ? pendingAccountCount : undefined,
          },
          { id: 'bobot', label: 'Bobot', icon: Settings },
          { id: 'db', label: 'Skema DB', icon: Database },
        ];
      case 'kepsek':
        return [
          { id: 'ringkasan', label: 'Ringkasan', icon: BarChart3 },
          { id: 'kehadiran', label: 'Kehadiran', icon: ClipboardCheck },
          { id: 'progres', label: 'e-Rapor', icon: GraduationCap },
          { id: 'db', label: 'Skema DB', icon: Database },
        ];
      case 'guru':
        return [
          { id: 'beranda', label: 'Beranda', icon: Home },
          { id: 'lms', label: 'LMS & Kuis', icon: BookOpen },
          { id: 'presensi', label: 'Presensi', icon: ClipboardCheck },
          { id: 'erapor', label: 'e-Rapor', icon: GraduationCap },
          { id: 'db', label: 'Skema DB', icon: Database },
        ];
      case 'walikelas':
        return [
          { id: 'rekap', label: 'Absen', icon: ClipboardCheck },
          { id: 'nonakademik', label: 'Sikap/Ekskul', icon: Users },
          { id: 'p5', label: 'Projek P5', icon: Award },
          { id: 'rapor', label: 'Rapor PDF', icon: FileText },
          { id: 'db', label: 'Skema DB', icon: Database },
        ];
      case 'siswa':
        return [
          { id: 'beranda', label: 'Beranda', icon: Home },
          { id: 'lms', label: 'Kelas LMS', icon: BookOpen },
          { id: 'presensi', label: 'Presensi', icon: ClipboardCheck },
          // Disembunyikan sementara untuk pengguna siswa:
          // { id: 'erapor', label: 'e-Rapor', icon: GraduationCap },
          // { id: 'db', label: 'Skema DB', icon: Database },
        ];
      case 'ortu':
        return [
          { id: 'beranda', label: 'Beranda', icon: Home },
          {
            id: 'notifikasi',
            label: 'Notifikasi',
            icon: Bell,
            badge: unreadOrtuNotifs > 0 ? unreadOrtuNotifs : undefined,
          },
          { id: 'tugas', label: 'Tugas Anak', icon: BookOpen },
          { id: 'rapor', label: 'Rapor Anak', icon: FileText },
          { id: 'db', label: 'Skema DB', icon: Database },
        ];
    }
  };

  const tabs = getTabsForRole(activeRole);
  const [activeTab, setActiveTab] = useState<string>(tabs[0].id);

  // Ensure activeTab is valid when role changes
  useEffect(() => {
    const roleTabs = getTabsForRole(activeRole);
    if (!roleTabs.some((t) => t.id === activeTab)) {
      setActiveTab(roleTabs[0].id);
    }
  }, [activeRole]);

  const currentRoleDef = ROLES.find((r) => r.id === activeRole) ?? ROLES[0];

  const handleSelectRole = (role: RoleId) => {
    switchRole(role);
    if (role === 'siswa') {
      setPreviewClassFilter('semua');
    }
    const nextTabs = getTabsForRole(role);
    setActiveTab(nextTabs[0].id);
    if (role !== 'siswa') {
      setRoleModalOpen(false);
    }
  };

  const renderMainContent = () => {
    if (activeTab === 'db' && activeRole !== 'siswa') {
      return <DatabaseDocsView />;
    }
    switch (activeRole) {
      case 'admin':
        return <AdminViews activeTab={activeTab} onNavigateTab={setActiveTab} />;
      case 'kepsek':
        return <KepsekViews activeTab={activeTab} />;
      case 'guru':
        return <GuruViews activeTab={activeTab} onNavigateTab={setActiveTab} />;
      case 'walikelas':
        return <WaliKelasViews activeTab={activeTab} />;
      case 'siswa':
        return (
          <SiswaViews
            activeTab={activeTab === 'erapor' || activeTab === 'db' ? 'beranda' : activeTab}
            onNavigateTab={setActiveTab}
          />
        );
      case 'ortu':
        return <OrtuViews activeTab={activeTab} onNavigateTab={setActiveTab} />;
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-2">
          <p className="text-base font-bold text-slate-900">
            SIAKAD <span className="text-blue-700">Merdeka</span>
          </p>
          <p className="text-xs text-slate-600">
            Menghubungkan sesi dan database akademik online...
          </p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs font-semibold text-blue-700">
              Sistem Informasi Akademik Terpadu · Kurikulum Merdeka
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              SIAKAD <span className="text-blue-700">Merdeka</span>
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Masuk dengan akun Google untuk mengelola LMS, Presensi, dan e-Rapor. Seluruh data tersimpan langsung di database cloud sekolah tanpa penyimpanan lokal browser.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>Akses Terautentikasi & Sinkronisasi Cloud</span>
            </div>
            <p className="text-slate-600">
              Mendukung 6 peran RBAC (Admin, Kepala Sekolah, Guru Mapel, Wali Kelas, Siswa, dan Orang Tua) secara real-time.
            </p>
          </div>

          {authError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signIn()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{authLoading ? 'Membuka Login Google...' : 'Masuk dengan Akun Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!isCloudAdmin && (accountStatus === 'pending' || accountStatus === 'blocked')) {
    const email = authUser.email ?? '';
    const domain = extractEmailDomain(email);
    const domainAllowed = isEmailInAllowedDomains(
      email,
      accessSettings.allowedDomains,
      accessSettings.requireDomainMatch
    );
    const isBlocked = accountStatus === 'blocked';

    const handleSubmitNote = async (e: React.FormEvent) => {
      e.preventDefault();
      setSavingNote(true);
      setNoteErrorMsg(null);
      setNoteSavedMsg(null);
      try {
        await updateOwnAccountNote(noteInput);
        setNoteSavedMsg('Keterangan berhasil dikirim ke Admin sekolah.');
      } catch (err) {
        setNoteErrorMsg(
          err instanceof Error ? err.message : 'Gagal mengirim keterangan.'
        );
      } finally {
        setSavingNote(false);
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <div
              className={`inline-flex items-center gap-2 text-xs font-semibold ${
                isBlocked ? 'text-red-700' : 'text-amber-700'
              }`}
            >
              {isBlocked ? (
                <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isBlocked ? 'Akses Akun Dinonaktifkan' : 'Menunggu Persetujuan Admin'}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {isBlocked ? 'Akun Anda Diblokir Sementara' : 'Permintaan Akses Terkirim'}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isBlocked
                ? 'Akun Google Anda sedang dinonaktifkan oleh Admin sekolah. Silakan hubungi Admin atau operator SIAKAD Merdeka jika ini kekeliruan.'
                : 'Akun Google Anda sudah terverifikasi, tetapi belum diaktifkan oleh Admin sekolah. Halaman akan terbuka otomatis setelah Admin menyetujui dan menetapkan peran Anda.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
            <p className="font-semibold text-slate-900">
              {currentAccount?.displayName || authUser.displayName || 'Pengguna'}
            </p>
            <p className="text-slate-600 break-all">{email}</p>
            {!domainAllowed && accessSettings.allowedDomains.length > 0 && (
              <p className="pt-1 text-[11px] font-medium text-amber-800">
                Catatan: Domain @{domain} berada di luar daftar domain utama sekolah (
                {accessSettings.allowedDomains.map((d) => `@${d}`).join(', ')}). Admin tetap
                dapat menyetujui akun Anda secara manual (misalnya untuk akun Orang Tua).
              </p>
            )}
          </div>

          {!isBlocked && (
            <form onSubmit={(e) => void handleSubmitNote(e)} className="space-y-3">
              <div>
                <label
                  htmlFor="pending-note-input"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Keterangan untuk Admin (opsional: NISN / NIP / Nama Anak / Kelas)
                </label>
                <input
                  id="pending-note-input"
                  type="text"
                  maxLength={200}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Contoh: Siswa XII 7, NISN 0088899509"
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              {noteSavedMsg && (
                <p className="text-xs font-medium text-emerald-700">{noteSavedMsg}</p>
              )}
              {noteErrorMsg && (
                <p className="text-xs font-medium text-red-700">{noteErrorMsg}</p>
              )}
              <button
                type="submit"
                disabled={savingNote}
                className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {savingNote ? 'Mengirim...' : 'Kirim / Perbarui Keterangan'}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => void signOut()}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Keluar / Ganti Akun Google</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header Bar: 1-row contract, <= 52px on mobile */}
      <header className="no-print sticky top-0 z-30 h-[52px] border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab(tabs[0].id);
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg"
          >
            SIAKAD <span className="text-blue-700">Merdeka</span>
          </a>

          <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Portal Akademik Sekolah</span>
            <span aria-hidden="true">·</span>
            <span>Kurikulum Merdeka</span>
          </div>

          {isCloudAdmin ? (
            <button
              type="button"
              onClick={() => setRoleModalOpen(true)}
              aria-label="Pratinjau Peran Admin"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                {activeRole === 'admin'
                  ? 'Peran: Admin'
                  : `Pratinjau: ${currentRoleDef.shortLabel}`}
              </span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                {currentRoleDef.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Keluar"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Responsive Workspace: Sidebar on Desktop, Full Content + Bottom Nav on Mobile */}
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-5 pb-24 sm:px-6 lg:py-7 lg:pb-10">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:gap-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Profil Aktif</p>
              <p className="mt-1 text-sm font-bold text-slate-900">{activeUser.name}</p>
              <p className="mt-0.5 text-xs text-slate-600">{currentRoleDef.name}</p>
            </div>
            <div className="border-t border-slate-100 pt-2 flex items-center justify-between gap-2">
              <span className="truncate text-[11px] text-slate-500" title={authUser.email ?? ''}>
                {authUser.email}
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-red-700 shrink-0"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          <nav aria-label="Menu utama" className="rounded-2xl border border-slate-200 bg-white p-2 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 font-semibold text-blue-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.badge ? (
                    <span className="font-mono text-xs font-bold text-amber-700">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Quick Desktop Role Preview Switcher — Admin Only */}
          {isCloudAdmin && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-1.5">
              <p className="px-2 text-xs font-semibold text-slate-500">Pratinjau Peran (Admin)</p>
              {ROLES.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleSelectRole(role.id)}
                  className={`flex min-h-[36px] w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    activeRole === role.id
                      ? 'bg-slate-900 font-semibold text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{role.shortLabel}</span>
                  {activeRole === role.id && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Main Content Viewport */}
        <main className="min-w-0 flex-1 space-y-4">
          {isCloudAdmin && activeRole !== 'admin' && (
            <div className="no-print rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Anda sedang dalam <strong>Mode Pratinjau Admin</strong> sebagai{' '}
                  <strong>{currentRoleDef.name}</strong>
                  {activeRole === 'siswa' && activeUser.id ? (
                    <>
                      {' '}
                      · <strong>{activeUser.name}</strong>
                      {activeUser.nickname ? ` (${activeUser.nickname})` : ''}
                      {activeUser.classId && classNameMap.get(activeUser.classId)
                        ? ` · Kelas ${classNameMap.get(activeUser.classId)}`
                        : ''}
                    </>
                  ) : null}
                  .
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectRole('admin')}
                  className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900 shrink-0"
                >
                  Kembali ke Admin
                </button>
              </div>

              {activeRole === 'siswa' && allStudents.length > 0 && (
                <div className="grid grid-cols-1 gap-2 border-t border-blue-200/70 pt-2.5 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-blue-900">
                      Filter Kelas Pratinjau
                    </span>
                    <select
                      aria-label="Filter kelas pratinjau siswa"
                      value={previewClassFilter}
                      onChange={(e) => handlePreviewClassChange(e.target.value)}
                      className="h-9 rounded-lg border border-blue-300 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      <option value="semua">Semua Kelas ({allStudents.length} siswa)</option>
                      {sortedClasses.map((cls) => {
                        const count = allStudents.filter((s) => s.classId === cls.id).length;
                        return (
                          <option key={cls.id} value={cls.id}>
                            Kelas {cls.name} ({count} siswa)
                          </option>
                        );
                      })}
                      {studentsWithoutClassCount > 0 && (
                        <option value="__none__">
                          Belum Ada Kelas ({studentsWithoutClassCount} siswa)
                        </option>
                      )}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-blue-900">
                      Pilih Siswa yang Ditinjau
                    </span>
                    <select
                      aria-label="Pilih siswa yang ditinjau"
                      value={
                        filteredPreviewStudents.some((s) => s.id === activeUser.id)
                          ? activeUser.id
                          : filteredPreviewStudents[0]?.id ?? ''
                      }
                      onChange={(e) => handlePreviewStudentChange(e.target.value)}
                      disabled={filteredPreviewStudents.length === 0}
                      className="h-9 rounded-lg border border-blue-300 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none disabled:opacity-60"
                    >
                      {filteredPreviewStudents.length === 0 ? (
                        <option value="">Tidak ada siswa di kelas ini</option>
                      ) : (
                        filteredPreviewStudents.map((stu) => {
                          const clsLabel = stu.classId
                            ? classNameMap.get(stu.classId) ?? '-'
                            : 'Tanpa Kelas';
                          const nick = stu.nickname ? ` (${stu.nickname})` : '';
                          return (
                            <option key={stu.id} value={stu.id}>
                              {stu.name}
                              {nick} — {clsLabel} · {stu.identifier}
                            </option>
                          );
                        })
                      )}
                    </select>
                  </label>
                </div>
              )}
            </div>
          )}
          {!isCloudAdmin && !isAccountLinked && (
            <div className="no-print rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              Akun Anda sudah aktif sebagai <strong>{currentRoleDef.name}</strong>, namun belum
              ditautkan ke profil data sekolah oleh Admin. Silakan hubungi Admin agar data kelas,
              nilai, dan laporan Anda tampil lengkap.
            </div>
          )}
          {renderMainContent()}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (<= 60px, thumb-friendly 44px+ hitboxes) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden pb-safe"
      >
        <div
          className="grid h-[60px] items-center"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex h-full min-h-[44px] flex-col items-center justify-center px-1 transition-colors ${
                  isActive ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {tab.badge ? (
                    <span className="absolute -right-2.5 -top-1.5 font-mono text-[10px] font-bold text-amber-700">
                      {tab.badge}
                    </span>
                  ) : null}
                </div>
                <span className="mt-1 max-w-full truncate text-[10px] font-semibold tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Role Preview Modal / Bottom Sheet — Admin Only */}
      {isCloudAdmin && roleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-modal-title"
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl max-h-[88vh] overflow-y-auto">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 id="role-modal-title" className="text-base font-bold text-slate-900">
                  Pratinjau Peran (Khusus Admin)
                </h2>
                <p className="text-xs text-slate-500">
                  Uji tampilan setiap peran. Akun non-Admin hanya melihat perannya sendiri.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                aria-label="Tutup dialog ganti peran"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {ROLES.map((role) => {
                const selected = activeRole === role.id;
                const isSiswaOption = role.id === 'siswa';
                return (
                  <div key={role.id} className="space-y-2">
                    <button
                      type="button"
                      onClick={() => handleSelectRole(role.id)}
                      className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-blue-700 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{role.name}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{role.description}</p>
                      </div>
                      {selected && (
                        <Check className="h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                      )}
                    </button>

                    {isSiswaOption && selected && allStudents.length > 0 && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-2">
                        <p className="text-xs font-semibold text-blue-950">
                          Pilih Kelas & Siswa untuk Ditinjau
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <label className="flex flex-col gap-1">
                            <span className="text-[11px] font-medium text-slate-700">Kelas</span>
                            <select
                              aria-label="Pilih kelas siswa di dialog pratinjau"
                              value={previewClassFilter}
                              onChange={(e) => handlePreviewClassChange(e.target.value)}
                              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                            >
                              <option value="semua">Semua Kelas ({allStudents.length})</option>
                              {sortedClasses.map((cls) => {
                                const count = allStudents.filter((s) => s.classId === cls.id).length;
                                return (
                                  <option key={cls.id} value={cls.id}>
                                    Kelas {cls.name} ({count})
                                  </option>
                                );
                              })}
                              {studentsWithoutClassCount > 0 && (
                                <option value="__none__">
                                  Belum Ada Kelas ({studentsWithoutClassCount})
                                </option>
                              )}
                            </select>
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[11px] font-medium text-slate-700">Siswa</span>
                            <select
                              aria-label="Pilih nama siswa di dialog pratinjau"
                              value={
                                filteredPreviewStudents.some((s) => s.id === activeUser.id)
                                  ? activeUser.id
                                  : filteredPreviewStudents[0]?.id ?? ''
                              }
                              onChange={(e) => handlePreviewStudentChange(e.target.value)}
                              disabled={filteredPreviewStudents.length === 0}
                              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 disabled:opacity-60"
                            >
                              {filteredPreviewStudents.length === 0 ? (
                                <option value="">Kosong</option>
                              ) : (
                                filteredPreviewStudents.map((stu) => (
                                  <option key={stu.id} value={stu.id}>
                                    {stu.name}
                                    {stu.nickname ? ` (${stu.nickname})` : ''} — {stu.identifier}
                                  </option>
                                ))
                              )}
                            </select>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRoleModalOpen(false)}
                          className="min-h-[38px] w-full rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          Lihat Kondisi Siswa Ini
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setRoleModalOpen(false);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kosongkan Data</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoleModalOpen(false);
                    void signOut();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
