import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccountApprovedEmail,
  buildAssignmentCalendarEvent,
  buildAssignmentReminderEmail,
  buildAttendanceAlertEmail,
  buildCalendarEventPayload,
  encodeMimeMessageBase64Url,
  isValidEmailAddress,
  parseRecipientEmails,
  sanitizeEmailHeader,
} from './workspaceComm';

test('isValidEmailAddress and sanitizeEmailHeader reject CRLF injection', () => {
  assert.equal(isValidEmailAddress('guru@sekolah.sch.id'), true);
  assert.equal(isValidEmailAddress('guru@sekolah.sch.id\r\nBcc: evil@x.com'), false);
  assert.equal(isValidEmailAddress('bukan-email'), false);
  assert.equal(sanitizeEmailHeader('Subjek\r\nBcc: attacker@x.com'), 'Subjek Bcc: attacker@x.com');
});

test('parseRecipientEmails splits, deduplicates, and separates invalid addresses', () => {
  const result = parseRecipientEmails(
    'a@belajar.id, b@belajar.id; A@belajar.id\ninvalid-addr, c@guru.sma.belajar.id'
  );
  assert.deepEqual(result.valid, ['a@belajar.id', 'b@belajar.id', 'c@guru.sma.belajar.id']);
  assert.deepEqual(result.invalid, ['invalid-addr']);
});

test('encodeMimeMessageBase64Url encodes UTF-8 Indonesian headers and body cleanly', () => {
  const encoded = encodeMimeMessageBase64Url({
    to: ['orangtua@example.com'],
    subject: 'Pemberitahuan Kehadiran — Kelas X',
    bodyText: 'Halo Bapak/Ibu,\nMohon perhatiannya.',
  });
  assert.equal(/[+/=]/.test(encoded), false);
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const decoded = Buffer.from(padded, 'base64').toString('utf8');
  assert.match(decoded, /^To: orangtua@example\.com/m);
  assert.match(decoded, /^Subject: =\?UTF-8\?B\?/m);
  assert.match(decoded, /Halo Bapak\/Ibu,\r\nMohon perhatiannya\./);
});

test('email templates produce structured Indonesian copy', () => {
  const att = buildAttendanceAlertEmail({
    studentName: 'Budi Santoso',
    className: 'X-1',
    date: '2026-12-26',
    status: 'A',
    schoolName: 'SMA Negeri 1',
  });
  assert.match(att.subject, /Tanpa Keterangan/);
  assert.match(att.bodyText, /Budi Santoso/);

  const asg = buildAssignmentReminderEmail({
    title: 'Tugas Matriks',
    subjectName: 'Matematika',
    className: 'XI-2',
    deadline: '2026-12-30',
  });
  assert.match(asg.subject, /Pengingat Tugas Matematika/);

  const acc = buildAccountApprovedEmail({
    name: 'Siti',
    roleLabel: 'Guru Mapel',
    schoolName: 'SMA Merdeka',
  });
  assert.match(acc.subject, /Telah Aktif/);
});

test('buildCalendarEventPayload supports all-day and timed Asia/Jakarta events', () => {
  const allDay = buildCalendarEventPayload({
    title: 'Pembagian Rapor',
    date: '2026-12-31',
  });
  assert.deepEqual(allDay.start, { date: '2026-12-31' });
  assert.deepEqual(allDay.end, { date: '2027-01-01' });

  const timed = buildCalendarEventPayload({
    title: 'Rapat Wali Murid',
    date: '2026-12-28',
    startTime: '09:00',
    endTime: '10:30',
  });
  assert.equal(timed.start.dateTime, '2026-12-28T09:00:00');
  assert.equal(timed.end.dateTime, '2026-12-28T10:30:00');
  assert.equal(timed.start.timeZone, 'Asia/Jakarta');

  assert.throws(() =>
    buildCalendarEventPayload({
      title: 'Invalid Time',
      date: '2026-12-28',
      startTime: '10:00',
      endTime: '09:00',
    })
  );
});

test('buildAssignmentCalendarEvent extracts deadline ISO date', () => {
  const ev = buildAssignmentCalendarEvent(
    {
      id: 'a1',
      classId: 'c1',
      subjectId: 's1',
      tpId: 'tp1',
      teacherId: 't1',
      title: 'Esai Ekosistem',
      instructions: 'Tulis 500 kata',
      deadline: '2026-12-29T23:59',
      maxScore: 100,
      createdAt: '2026-12-26',
    },
    'Biologi',
    'X-1'
  );
  assert.equal(ev.date, '2026-12-29');
  assert.match(ev.title, /\[Tugas\] Biologi: Esai Ekosistem/);
});
