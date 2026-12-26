import { AcademicUser, AccountRole, AccountStatus, RoleId } from '../types/academic';

const VALID_ROLES: ReadonlySet<string> = new Set([
  'admin',
  'kepsek',
  'guru',
  'walikelas',
  'siswa',
  'ortu',
  'pending',
]);

const ROLE_LABELS: Record<AccountRole, string> = {
  admin: 'Admin Sekolah',
  kepsek: 'Kepala Sekolah',
  guru: 'Guru Mapel',
  walikelas: 'Wali Kelas',
  siswa: 'Siswa',
  ortu: 'Orang Tua',
  pending: 'Menunggu Persetujuan',
};

const DOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function extractEmailDomain(email: string): string {
  const cleaned = email.trim().toLowerCase();
  const atIndex = cleaned.lastIndexOf('@');
  if (atIndex === -1 || atIndex === cleaned.length - 1) return '';
  return cleaned.slice(atIndex + 1);
}

export function normalizeDomainList(raw: string): string[] {
  const parts = raw
    .split(/[\s,;]+/)
    .map((p) => p.trim().toLowerCase().replace(/^@+/, ''))
    .filter(Boolean);

  const unique: string[] = [];
  for (const part of parts) {
    if (DOMAIN_REGEX.test(part) && !unique.includes(part)) {
      unique.push(part);
      if (unique.length >= 20) break;
    }
  }
  return unique;
}

export function isEmailInAllowedDomains(
  email: string,
  allowedDomains: string[],
  requireDomainMatch: boolean
): boolean {
  if (!requireDomainMatch || allowedDomains.length === 0) return true;
  const domain = extractEmailDomain(email);
  if (!domain) return false;
  return allowedDomains.some((allowed) => {
    const cleanAllowed = allowed.trim().toLowerCase().replace(/^@+/, '');
    return domain === cleanAllowed;
  });
}

export function getEffectiveAccountStatus(account: {
  role: string;
  status?: string;
}): AccountStatus {
  if (account.status === 'blocked') return 'blocked';
  if (account.status === 'pending') return 'pending';
  if (account.status === 'active' && VALID_ROLES.has(account.role) && account.role !== 'pending') {
    return 'active';
  }
  // Backward compatibility with legacy account records lacking explicit status field
  if (account.role === 'pending' || !VALID_ROLES.has(account.role)) return 'pending';
  return 'active';
}

export function isAccountActive(account: { role: string; status?: string } | null): boolean {
  if (!account) return false;
  return (
    account.role !== 'pending' &&
    VALID_ROLES.has(account.role) &&
    getEffectiveAccountStatus(account) === 'active'
  );
}

export function isRoleId(role: string): role is RoleId {
  return (
    role === 'admin' ||
    role === 'kepsek' ||
    role === 'guru' ||
    role === 'walikelas' ||
    role === 'siswa' ||
    role === 'ortu'
  );
}

export function getAccountRoleLabel(role: string): string {
  return ROLE_LABELS[role as AccountRole] ?? ROLE_LABELS.pending;
}

export function canPreviewRoles(isCloudAdmin: boolean): boolean {
  return Boolean(isCloudAdmin);
}

export function extractIdentifierCandidate(note?: string): string {
  if (!note) return '';
  const digitsMatch = note.replace(/\s+/g, '').match(/\d{6,24}/);
  if (digitsMatch) return digitsMatch[0];
  return note.trim().toLowerCase();
}

export function matchAccountToDirectoryUser(
  account: { email: string; displayName?: string; note?: string },
  directoryUsers: AcademicUser[]
): AcademicUser | null {
  const emailLower = account.email.trim().toLowerCase();
  if (emailLower) {
    const byEmail = directoryUsers.find(
      (u) => u.email && u.email.trim().toLowerCase() === emailLower
    );
    if (byEmail) return byEmail;
  }

  const candidate = extractIdentifierCandidate(account.note);
  if (candidate) {
    const byId = directoryUsers.find(
      (u) => u.identifier.replace(/\s+/g, '').toLowerCase() === candidate
    );
    if (byId) return byId;
  }

  return null;
}

export function inferRoleFromEmailDomain(email: string): RoleId | null {
  const domain = extractEmailDomain(email);
  if (domain.includes('guru.')) return 'guru';
  if (domain.endsWith('belajar.id') && !domain.includes('guru.')) return 'siswa';
  return null;
}
