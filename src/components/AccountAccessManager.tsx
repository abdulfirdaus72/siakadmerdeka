import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Globe,
  Link2,
  Mail,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { AccountRole, AccountStatus, RoleId, UserAccount } from '../types/academic';
import {
  extractEmailDomain,
  getAccountRoleLabel,
  inferRoleFromEmailDomain,
  isEmailInAllowedDomains,
  isRoleId,
  matchAccountToDirectoryUser,
  normalizeDomainList,
} from '../utils/authLogic';
import { buildAccountApprovedEmail } from '../utils/workspaceComm';
import { GmailComposeModal } from './GmailComposeModal';

const ROLE_OPTIONS: { value: RoleId; label: string }[] = [
  { value: 'admin', label: 'Admin Sekolah' },
  { value: 'kepsek', label: 'Kepala Sekolah' },
  { value: 'guru', label: 'Guru Mapel' },
  { value: 'walikelas', label: 'Wali Kelas' },
  { value: 'siswa', label: 'Siswa' },
  { value: 'ortu', label: 'Orang Tua' },
];

interface AccountDraft {
  role: RoleId;
  linkedUserId: string;
  linkedChildId: string;
}

export const AccountAccessManager: React.FC = () => {
  const {
    authUser,
    allAccounts,
    users,
    classes,
    accessSettings,
    schoolProfile,
    updateAccountAccess,
    deleteAccount,
    updateAccessSettings,
  } = useAcademic();

  const [domainInput, setDomainInput] = useState(accessSettings.allowedDomains.join(', '));
  const [requireDomainMatch, setRequireDomainMatch] = useState(accessSettings.requireDomainMatch);
  const [savingSettings, setSavingSettings] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'semua' | AccountStatus>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, AccountDraft>>({});
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [emailAccount, setEmailAccount] = useState<UserAccount | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDomainInput(accessSettings.allowedDomains.join(', '));
    setRequireDomainMatch(accessSettings.requireDomainMatch);
  }, [accessSettings]);

  const students = useMemo(() => users.filter((u) => u.roleId === 'siswa'), [users]);
  const classNameMap = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [classes]);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const getDraft = (account: UserAccount): AccountDraft => {
    if (drafts[account.uid]) return drafts[account.uid];
    const matched = matchAccountToDirectoryUser(account, users);
    const inferredRole = isRoleId(account.role)
      ? account.role
      : matched?.roleId ?? inferRoleFromEmailDomain(account.email) ?? 'guru';
    return {
      role: inferredRole,
      linkedUserId: account.linkedUserId || matched?.id || '',
      linkedChildId:
        account.linkedChildId || (inferredRole === 'ortu' ? matched?.childId ?? '' : ''),
    };
  };

  const updateDraft = (uid: string, account: UserAccount, patch: Partial<AccountDraft>) => {
    setDrafts((prev) => {
      const current = prev[uid] ?? getDraft(account);
      const next = { ...current, ...patch };
      if (patch.role && patch.role !== current.role) {
        if (patch.role !== 'ortu') next.linkedChildId = '';
        const selectedDir = users.find((u) => u.id === next.linkedUserId);
        if (selectedDir && selectedDir.roleId !== patch.role) {
          next.linkedUserId = '';
        }
      }
      if (patch.linkedUserId && next.role === 'ortu') {
        const parentDir = users.find((u) => u.id === patch.linkedUserId);
        if (parentDir?.childId) {
          next.linkedChildId = parentDir.childId;
        }
      }
      return { ...prev, [uid]: next };
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const domains = normalizeDomainList(domainInput);
      await updateAccessSettings({
        allowedDomains: domains,
        requireDomainMatch,
      });
      setDomainInput(domains.join(', '));
      showToast(
        domains.length > 0
          ? `Pengaturan domain tersimpan (${domains.map((d) => `@${d}`).join(', ')}).`
          : 'Pengaturan akses disimpan: semua domain Google yang terverifikasi dapat mengajukan akses.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan domain.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleFillBelajarIdPreset = () => {
    setDomainInput('guru.sma.belajar.id, sma.belajar.id');
    setRequireDomainMatch(false);
  };

  const handleUpdateAccount = async (
    account: UserAccount,
    nextStatus: AccountStatus,
    overrideRole?: AccountRole
  ) => {
    const draft = getDraft(account);
    const targetRole: AccountRole = overrideRole ?? draft.role;
    setSavingUid(account.uid);
    setErrorMsg(null);
    try {
      await updateAccountAccess(account.uid, {
        role: targetRole,
        status: nextStatus,
        linkedUserId: targetRole === 'admin' ? draft.linkedUserId : draft.linkedUserId,
        linkedChildId: targetRole === 'ortu' ? draft.linkedChildId : '',
        note: account.note ?? '',
      });
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[account.uid];
        return copy;
      });
      if (nextStatus === 'active') {
        showToast(`${account.displayName} aktif sebagai ${getAccountRoleLabel(targetRole)}.`);
      } else if (nextStatus === 'blocked') {
        showToast(`Akses akun ${account.displayName} telah dinonaktifkan.`);
      } else {
        showToast(`Status akun ${account.displayName} dikembalikan ke menunggu.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui hak akses akun.');
    } finally {
      setSavingUid(null);
    }
  };

  const handleAutoMatchAllPending = () => {
    const pendingAccounts = allAccounts.filter((a) => a.status === 'pending');
    if (pendingAccounts.length === 0) {
      showToast('Tidak ada akun yang menunggu persetujuan.');
      return;
    }
    const nextDrafts: Record<string, AccountDraft> = { ...drafts };
    let matchedCount = 0;
    for (const acc of pendingAccounts) {
      const matched = matchAccountToDirectoryUser(acc, users);
      if (matched) {
        nextDrafts[acc.uid] = {
          role: matched.roleId,
          linkedUserId: matched.id,
          linkedChildId: matched.roleId === 'ortu' ? matched.childId ?? '' : '',
        };
        matchedCount += 1;
      }
    }
    setDrafts(nextDrafts);
    if (matchedCount > 0) {
      showToast(
        `${matchedCount} akun berhasil dicocokkan ke direktori sekolah. Periksa lalu klik Setujui.`
      );
    } else {
      setErrorMsg(
        'Belum ada akun menunggu yang cocok dengan email atau NISN/NIP di Data Direktori.'
      );
    }
  };

  const handleDeleteAccount = async (uid: string, name: string) => {
    setSavingUid(uid);
    setErrorMsg(null);
    try {
      await deleteAccount(uid);
      setConfirmDeleteUid(null);
      showToast(`Akun login ${name} berhasil dihapus.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus akun.');
    } finally {
      setSavingUid(null);
    }
  };

  const counts = useMemo(() => {
    return {
      semua: allAccounts.length,
      pending: allAccounts.filter((a) => a.status === 'pending').length,
      active: allAccounts.filter((a) => a.status === 'active').length,
      blocked: allAccounts.filter((a) => a.status === 'blocked').length,
    };
  }, [allAccounts]);

  const filteredAccounts = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return [...allAccounts]
      .filter((acc) => {
        if (statusFilter !== 'semua' && acc.status !== statusFilter) return false;
        if (needle) {
          const hay = `${acc.displayName} ${acc.email} ${acc.note ?? ''} ${acc.role}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const order: Record<AccountStatus, number> = { pending: 0, active: 1, blocked: 2 };
        if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return a.displayName.localeCompare(b.displayName);
      });
  }, [allAccounts, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Domain Settings Card */}
      <form
        onSubmit={(e) => void handleSaveSettings(e)}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Globe className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Pengaturan Domain Google & belajar.id</span>
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Atur domain sekolah agar sistem menandai akun resmi (mis. guru/siswa belajar.id) dari
              akun luar sekolah saat persetujuan.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFillBelajarIdPreset}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Isi Domain belajar.id</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <label
              htmlFor="allowed-domains-input"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Daftar Domain Sekolah (pisahkan dengan koma)
            </label>
            <input
              id="allowed-domains-input"
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="Contoh: guru.sma.belajar.id, sma.belajar.id"
              className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <label className="flex min-h-[42px] items-center gap-2.5 self-end rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={requireDomainMatch}
              onChange={(e) => setRequireDomainMatch(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span className="leading-snug">
              Tandai wajib domain sekolah (orang tua Gmail tetap bisa disetujui manual)
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            Demi keamanan, setiap akun Google baru tetap masuk sebagai <strong>Menunggu Persetujuan</strong>{' '}
            hingga disetujui Admin.
          </p>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Domain'}</span>
          </button>
        </div>
      </form>

      {/* Accounts List & Approval */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>Daftar Akun Google Terdaftar ({allAccounts.length})</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Setujui akun baru, tetapkan peran, lalu tautkan ke profil Guru, Wali Kelas, Siswa, atau
              Orang Tua.
            </p>
          </div>
          {counts.pending > 0 && (
            <button
              type="button"
              onClick={handleAutoMatchAllPending}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cocokkan Otomatis ({counts.pending})</span>
            </button>
          )}
        </div>

        {/* Status Filter Tabs + Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'semua', label: `Semua (${counts.semua})` },
                { id: 'pending', label: `Menunggu (${counts.pending})` },
                { id: 'active', label: `Aktif (${counts.active})` },
                { id: 'blocked', label: `Diblokir (${counts.blocked})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab.id
                    ? tab.id === 'pending' && counts.pending > 0
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, email, NISN..."
              className="min-h-[38px] w-full rounded-xl border border-slate-300 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Account Cards */}
        {filteredAccounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
            Tidak ada akun Google yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAccounts.map((account) => {
              const isSelf = authUser?.uid === account.uid;
              const draft = getDraft(account);
              const domain = extractEmailDomain(account.email);
              const domainAllowed = isEmailInAllowedDomains(
                account.email,
                accessSettings.allowedDomains,
                accessSettings.requireDomainMatch
              );
              const matchedDir = matchAccountToDirectoryUser(account, users);
              const roleDirectoryOptions = users.filter((u) => u.roleId === draft.role);
              const isBusy = savingUid === account.uid;

              return (
                <div
                  key={account.uid}
                  className={`rounded-xl border p-4 space-y-3 ${
                    account.status === 'pending'
                      ? 'border-amber-200 bg-amber-50/40'
                      : account.status === 'blocked'
                        ? 'border-red-200 bg-red-50/30'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {account.displayName}
                        </p>
                        {isSelf && (
                          <span className="text-[11px] font-semibold text-blue-700">
                            (Akun Anda)
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-semibold ${
                            account.status === 'active'
                              ? 'text-emerald-700'
                              : account.status === 'pending'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          ·{' '}
                          {account.status === 'active'
                            ? `Aktif (${getAccountRoleLabel(account.role)})`
                            : account.status === 'pending'
                              ? 'Menunggu Persetujuan'
                              : 'Diblokir'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 truncate">
                        {account.email}{' '}
                        {domain && (
                          <span
                            className={`ml-1 text-[11px] font-medium ${
                              domainAllowed ? 'text-slate-500' : 'text-red-700'
                            }`}
                          >
                            {domainAllowed ? `(@${domain})` : `(Di luar domain sekolah: @${domain})`}
                          </span>
                        )}
                      </p>
                      {account.note && (
                        <p className="mt-1 text-xs text-slate-700">
                          <span className="font-semibold">Keterangan pengguna:</span>{' '}
                          {account.note}
                        </p>
                      )}
                      {matchedDir && account.status === 'pending' && (
                        <p className="mt-1 text-[11px] font-medium text-blue-700">
                          Saran kecocokan direktori: {matchedDir.name} ({matchedDir.identifier})
                        </p>
                      )}
                    </div>
                    {account.status === 'active' && account.email && !isSelf && (
                      <button
                        type="button"
                        onClick={() => setEmailAccount(account)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 shrink-0"
                      >
                        <Mail className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                        <span>Kirim Email</span>
                      </button>
                    )}
                  </div>

                  {!isSelf && (
                    <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 md:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Peran Akses
                        </label>
                        <select
                          value={draft.role}
                          onChange={(e) =>
                            updateDraft(account.uid, account, {
                              role: e.target.value as RoleId,
                            })
                          }
                          className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          {ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Tautkan ke Profil Direktori ({getAccountRoleLabel(draft.role)})
                        </label>
                        <select
                          value={draft.linkedUserId}
                          onChange={(e) =>
                            updateDraft(account.uid, account, {
                              linkedUserId: e.target.value,
                            })
                          }
                          className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          <option value="">-- Belum ditautkan --</option>
                          {roleDirectoryOptions.map((u) => {
                            const clsName = u.classId ? classNameMap.get(u.classId) : '';
                            return (
                              <option key={u.id} value={u.id}>
                                {u.name} · {u.identifier}
                                {clsName ? ` (${clsName})` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {draft.role === 'ortu' ? (
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Siswa (Anak) yang Dipantau
                          </label>
                          <select
                            value={draft.linkedChildId}
                            onChange={(e) =>
                              updateDraft(account.uid, account, {
                                linkedChildId: e.target.value,
                              })
                            }
                            className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          >
                            <option value="">-- Pilih siswa --</option>
                            {students.map((s) => {
                              const clsName = s.classId ? classNameMap.get(s.classId) : '';
                              return (
                                <option key={s.id} value={s.id}>
                                  {s.name} · {s.identifier}
                                  {clsName ? ` (${clsName})` : ''}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUpdateAccount(account, 'active')}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{account.status === 'active' ? 'Simpan' : 'Setujui'}</span>
                          </button>
                          {account.status !== 'blocked' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateAccount(account, 'blocked')}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                            >
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Blokir</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteUid(account.uid)}
                            aria-label={`Hapus akun ${account.displayName}`}
                            className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {!isSelf && draft.role === 'ortu' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateAccount(account, 'active')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{account.status === 'active' ? 'Simpan' : 'Setujui'}</span>
                      </button>
                      {account.status !== 'blocked' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleUpdateAccount(account, 'blocked')}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Blokir</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteUid(account.uid)}
                        aria-label={`Hapus akun ${account.displayName}`}
                        className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {confirmDeleteUid === account.uid && !isSelf && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                      <span>
                        Hapus catatan akses login <strong>{account.displayName}</strong>? Profil
                        siswa/guru di Data Direktori tidak ikut terhapus.
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUid(null)}
                          className="min-h-[32px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteAccount(account.uid, account.displayName)}
                          className="min-h-[32px] rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                        >
                          Ya, Hapus
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <GmailComposeModal
        open={Boolean(emailAccount)}
        onClose={() => setEmailAccount(null)}
        title={`Kirim Email ke ${emailAccount?.displayName ?? ''}`}
        initialTo={emailAccount?.email ? [emailAccount.email] : []}
        initialSubject={
          emailAccount
            ? buildAccountApprovedEmail({
                name: emailAccount.displayName,
                roleLabel: getAccountRoleLabel(emailAccount.role),
                schoolName: schoolProfile.schoolName,
              }).subject
            : ''
        }
        initialBody={
          emailAccount
            ? buildAccountApprovedEmail({
                name: emailAccount.displayName,
                roleLabel: getAccountRoleLabel(emailAccount.role),
                schoolName: schoolProfile.schoolName,
              }).bodyText
            : ''
        }
        onSent={(msg) => showToast(msg)}
      />
    </div>
  );
};
