import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { connectGoogleWorkspace, getWorkspaceAccessToken } from '../lib/firebase';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  listCalendarEvents,
  WorkspaceAuthError,
} from '../lib/googleWorkspace';
import {
  CalendarEventInput,
  formatCalendarEventTime,
  getCalendarEventLink,
  GoogleCalendarEventItem,
} from '../utils/workspaceComm';

interface GoogleCalendarPanelProps {
  title?: string;
  subtitle?: string;
  defaultSchoolName?: string;
}

export const GoogleCalendarPanel: React.FC<GoogleCalendarPanelProps> = ({
  title = 'Agenda & Kalender Akademik (Google Calendar)',
  subtitle = 'Lihat agenda mendatang dan jadwalkan ujian, pembagian rapor, atau rapat sekolah langsung ke Google Calendar.',
  defaultSchoolName = '',
}) => {
  const [hasToken, setHasToken] = useState(Boolean(getWorkspaceAccessToken()));
  const [connecting, setConnecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [events, setEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('10:00');
  const [eventLocation, setEventLocation] = useState(defaultSchoolName);
  const [eventDesc, setEventDesc] = useState('');

  const [pendingCreate, setPendingCreate] = useState<CalendarEventInput | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GoogleCalendarEventItem | null>(null);
  const [mutating, setMutating] = useState(false);

  const loadEvents = useCallback(async () => {
    if (!getWorkspaceAccessToken()) {
      setHasToken(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const items = await listCalendarEvents({ maxResults: 12 });
      setEvents(items);
      setHasToken(true);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setHasToken(false);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat agenda Google Calendar.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasToken) {
      void loadEvents();
    }
  }, [hasToken, loadEvents]);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      await connectGoogleWorkspace();
      setHasToken(true);
      await loadEvents();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungkan Google Calendar.');
    } finally {
      setConnecting(false);
    }
  };

  const handlePrepareCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!eventTitle.trim()) {
      setErrorMsg('Judul agenda wajib diisi.');
      return;
    }
    if (!allDay && endTime <= startTime) {
      setErrorMsg('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }
    setPendingCreate({
      title: eventTitle.trim(),
      date: eventDate,
      ...(allDay ? {} : { startTime, endTime }),
      location: eventLocation.trim() || undefined,
      description: eventDesc.trim() || undefined,
    });
  };

  const handleConfirmCreate = async () => {
    if (!pendingCreate) return;
    setMutating(true);
    setErrorMsg(null);
    try {
      const created = await createCalendarEvent(pendingCreate);
      setSuccessMsg(`Agenda "${created.summary ?? pendingCreate.title}" ditambahkan ke Google Calendar.`);
      setPendingCreate(null);
      setShowForm(false);
      setEventTitle('');
      setEventDesc('');
      await loadEvents();
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan agenda ke Google Calendar.');
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setMutating(true);
    setErrorMsg(null);
    try {
      await deleteCalendarEvent(pendingDelete.id);
      setSuccessMsg(`Agenda "${pendingDelete.summary ?? 'Tanpa judul'}" dihapus dari Google Calendar.`);
      setPendingDelete(null);
      await loadEvents();
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setHasToken(false);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus agenda kalender.');
    } finally {
      setMutating(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Calendar className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>{title}</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasToken && (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadEvents()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm((prev) => !prev);
                  setPendingCreate(null);
                  setErrorMsg(null);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showForm ? 'Tutup Form' : 'Tambah Agenda'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={connecting}
            onClick={() => void handleConnect()}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              hasToken
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'bg-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {connecting
                ? 'Menghubungkan...'
                : hasToken
                  ? 'Kalender Terhubung'
                  : 'Hubungkan Google Calendar'}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {hasToken && showForm && (
        <form
          onSubmit={handlePrepareCreate}
          className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
        >
          <p className="text-xs font-bold text-slate-900">Jadwalkan Agenda Sekolah Baru</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Judul Agenda</label>
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Contoh: Pembagian Rapor Semester Ganjil"
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">Tanggal</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Seharian penuh</span>
            </label>
            {!allDay && (
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="min-h-[32px] rounded-lg border border-slate-300 bg-white px-2"
                />
                <span className="text-slate-500">s/d</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="min-h-[32px] rounded-lg border border-slate-300 bg-white px-2"
                />
                <span className="text-[11px] text-slate-500">WIB</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Lokasi (Opsional)
              </label>
              <input
                type="text"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="Aula Sekolah / Ruang Kelas"
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Keterangan (Opsional)
              </label>
              <input
                type="text"
                value={eventDesc}
                onChange={(e) => setEventDesc(e.target.value)}
                placeholder="Catatan singkat agenda"
                className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setPendingCreate(null);
              }}
              className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[34px] rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Lanjut Konfirmasi
            </button>
          </div>
        </form>
      )}

      {pendingCreate && (
        <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-blue-950 space-y-0.5">
            <p className="font-bold">Tambahkan "{pendingCreate.title}" ke Google Calendar?</p>
            <p className="text-blue-900">
              Tanggal: {pendingCreate.date}
              {pendingCreate.startTime
                ? ` · ${pendingCreate.startTime}–${pendingCreate.endTime} WIB`
                : ' · Seharian'}
              {pendingCreate.location ? ` · ${pendingCreate.location}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={mutating}
              onClick={() => setPendingCreate(null)}
              className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={() => void handleConfirmCreate()}
              className="min-h-[34px] rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {mutating ? 'Menyimpan...' : 'Konfirmasi & Simpan'}
            </button>
          </div>
        </div>
      )}

      {pendingDelete && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-red-950 space-y-0.5">
            <p className="font-bold">Hapus agenda "{pendingDelete.summary ?? 'Tanpa judul'}"?</p>
            <p className="text-red-900">Agenda akan dihapus dari Google Calendar utama Anda.</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={mutating}
              onClick={() => setPendingDelete(null)}
              className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={() => void handleConfirmDelete()}
              className="min-h-[34px] rounded-lg bg-red-700 px-3.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
            >
              {mutating ? 'Menghapus...' : 'Konfirmasi Hapus'}
            </button>
          </div>
        </div>
      )}

      {hasToken && (
        <div className="space-y-2">
          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-12 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
              Belum ada agenda mendatang di Google Calendar Anda.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {events.map((ev) => {
                const link = getCalendarEventLink(ev);
                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {ev.summary || '(Tanpa judul)'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatCalendarEventTime(ev)}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          <span>Buka</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingDelete(ev)}
                        aria-label={`Hapus agenda ${ev.summary ?? ''}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
