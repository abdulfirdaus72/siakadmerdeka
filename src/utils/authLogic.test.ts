import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPreviewRoles,
  extractEmailDomain,
  getEffectiveAccountStatus,
  inferRoleFromEmailDomain,
  isAccountActive,
  isEmailInAllowedDomains,
  matchAccountToDirectoryUser,
  normalizeDomainList,
} from './authLogic';
import { AcademicUser } from '../types/academic';

test('extractEmailDomain and normalizeDomainList sanitize domain rules safely', () => {
  assert.equal(extractEmailDomain('  Budi@GURU.SMA.BELAJAR.ID '), 'guru.sma.belajar.id');
  assert.equal(extractEmailDomain('invalid-email'), '');

  assert.deepEqual(
    normalizeDomainList('@guru.sma.belajar.id, sma.belajar.id\nGURU.SMA.BELAJAR.ID; bad'),
    ['guru.sma.belajar.id', 'sma.belajar.id']
  );
});

test('isEmailInAllowedDomains enforces exact domain match when enabled', () => {
  const allowed = ['guru.sma.belajar.id', 'sma.belajar.id'];
  assert.equal(isEmailInAllowedDomains('guru@guru.sma.belajar.id', allowed, true), true);
  assert.equal(isEmailInAllowedDomains('siswa@sma.belajar.id', allowed, true), true);
  assert.equal(isEmailInAllowedDomains('orang@gmail.com', allowed, true), false);
  assert.equal(isEmailInAllowedDomains('orang@fake-sma.belajar.id', allowed, true), false);
  assert.equal(isEmailInAllowedDomains('orang@gmail.com', allowed, false), true);
  assert.equal(isEmailInAllowedDomains('orang@gmail.com', [], true), true);
});

test('getEffectiveAccountStatus and isAccountActive handle legacy and explicit statuses', () => {
  assert.equal(getEffectiveAccountStatus({ role: 'admin' }), 'active');
  assert.equal(getEffectiveAccountStatus({ role: 'pending' }), 'pending');
  assert.equal(getEffectiveAccountStatus({ role: 'guru', status: 'blocked' }), 'blocked');
  assert.equal(getEffectiveAccountStatus({ role: 'guru', status: 'pending' }), 'pending');
  assert.equal(getEffectiveAccountStatus({ role: 'siswa', status: 'active' }), 'active');
  assert.equal(isAccountActive({ role: 'pending', status: 'active' }), false);
  assert.equal(isAccountActive({ role: 'guru', status: 'active' }), true);
  assert.equal(isAccountActive({ role: 'guru', status: 'blocked' }), false);
});

test('matchAccountToDirectoryUser matches exact email first, then NISN/NIP from note', () => {
  const directory: AcademicUser[] = [
    {
      id: 'u-1',
      roleId: 'guru',
      name: 'Budi Santoso',
      identifier: '198001012005011001',
      email: 'budi@guru.sma.belajar.id',
    },
    {
      id: 'u-2',
      roleId: 'siswa',
      name: 'Naufal Alfi',
      identifier: '0088899509',
    },
  ];

  assert.equal(
    matchAccountToDirectoryUser({ email: 'BUDI@guru.sma.belajar.id' }, directory)?.id,
    'u-1'
  );
  assert.equal(
    matchAccountToDirectoryUser(
      { email: 'naufal@sma.belajar.id', note: 'Saya siswa NISN 0088899509 kelas XII 7' },
      directory
    )?.id,
    'u-2'
  );
  assert.equal(
    matchAccountToDirectoryUser({ email: 'asing@gmail.com', note: 'Halo' }, directory),
    null
  );
});

test('canPreviewRoles and inferRoleFromEmailDomain behave predictably', () => {
  assert.equal(canPreviewRoles(true), true);
  assert.equal(canPreviewRoles(false), false);
  assert.equal(inferRoleFromEmailDomain('guru@guru.sma.belajar.id'), 'guru');
  assert.equal(inferRoleFromEmailDomain('siswa@sma.belajar.id'), 'siswa');
  assert.equal(inferRoleFromEmailDomain('ortu@gmail.com'), null);
});
