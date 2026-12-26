import React, { useEffect, useState } from 'react';
import { CheckCircle2, Link2, Mail, Send, X } from 'lucide-react';
import { connectGoogleWorkspace, getWorkspaceAccessToken } from '../lib/firebase';
import { sendGmailMessage, WorkspaceAuthError } from '../lib/googleWorkspace';
import { parseRecipientEmails } from '../utils/workspaceComm';

interface GmailComposeModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  initialTo?: string[];
  initialBcc?: string[];
  initialSubject?: string;
  initialBody?: string;
  onSent?: (summary: string) => void;
}

export const GmailComposeModal: React.FC<GmailComposeModalProps> = ({
  open,
  onClose,
  title = 'Kirim Email via Gmail',
  initialTo = [],
  initialBcc = [],
  initialSubject = '',
  initialBody = '',
  onSent,
}) => {
  const [hasToken, setHasToken] = useState(Boolean(getWorkspaceAccessToken()));
  const [connecting, setConnecting] = useState(false);
  const [useBcc, setUseBcc] = useState(initialBcc.length > 0 && initialTo.length === 0);
  const [recipientsRaw, setRecipientsRaw] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentDone, setSentDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setHasToken(Boolean(getWorkspaceAccessToken()));
    const combined = initialBcc.length > 0 && initialTo.length === 0 ? initialBcc : initialTo;
    setUseBcc(initialBcc.length > 0 && initialTo.length === 0);
    setRecipientsRaw(combined.join(', '));
    setSubject(initialSubject);
    setBodyText(initialBody);
    setConfirming(false);
    setSending(false);
    setErrorMsg(null);
    setSentDone(false);
  }, [open, initialTo, initialBcc, initialSubject, initialBody]);

  if (!open) return null;

  const parsed = parseRecipientEmails(recipientsRaw);

  const handleConnect = async () => {
    setConnecting(true);
    setErrorMsg(null);
    try {
      await connectGoogleWorkspace();
      setHasToken(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungkan akun Google.');
    } finally {
      setConnecting(false);
    }
  };

  const handleRequestConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (parsed.invalid.length > 0) {
      setErrorMsg(`Format email tidak valid: ${parsed.invalid.join(', ')}`);
      return;
    }
    if (parsed.valid.length === 0) {
      setErrorMsg('Masukkan minimal satu alamat email penerima yang valid.');
      return;
    }
    if (!subject.trim()) {
      setErrorMsg('Subjek email wajib diisi.');
      return;
    }
    if (!bodyText.trim()) {
      setErrorMsg('Isi pesan email wajib diisi.');
      return;
    }
    setConfirming(true);
  };

  const handleSend = async () => {
    setSending(true);
    setErrorMsg(null);
    try {
      await sendGmailMessage({
        to: useBcc ? [] : parsed.valid,
        bcc: useBcc ? parsed.valid : undefined,
        subject: subject.trim(),
        bodyText,
      });
      setSentDone(true);
      setConfirming(false);
      onSent?.(`Email terkirim ke ${parsed.valid.length} penerima.`);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setHasToken(false);
        setConfirming(false);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim email via Gmail.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-red-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog email"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {!hasToken && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
              <span>Hubungkan akun Google Anda agar dapat mengirim email melalui Gmail.</span>
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnect()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{connecting ? 'Menghubungkan...' : 'Hubungkan Gmail'}</span>
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {errorMsg}
            </div>
          )}

          {sentDone ? (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Email Berhasil Dikirim</p>
                <p className="mt-1 text-xs text-slate-600">
                  Pesan telah dikirim melalui Gmail Anda ke {parsed.valid.length} penerima.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Selesai
              </button>
            </div>
          ) : confirming ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-2 text-xs text-blue-950">
                <p className="font-bold">Konfirmasi Pengiriman Email</p>
                <p>
                  Pesan ini akan dikirim langsung dari akun Gmail Anda dan tidak dapat dibatalkan
                  setelah terkirim.
                </p>
                <div className="mt-2 space-y-1 rounded-lg border border-blue-200/80 bg-white p-3 text-slate-800">
                  <p>
                    <span className="font-semibold">
                      {useBcc ? 'Penerima (BCC rahasia)' : 'Penerima'}:
                    </span>{' '}
                    {parsed.valid.length} alamat ({parsed.valid.slice(0, 3).join(', ')}
                    {parsed.valid.length > 3 ? `, +${parsed.valid.length - 3} lainnya` : ''})
                  </p>
                  <p>
                    <span className="font-semibold">Subjek:</span> {subject}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => setConfirming(false)}
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Kembali & Ubah
                </button>
                <button
                  type="button"
                  disabled={sending || !hasToken}
                  onClick={() => void handleSend()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{sending ? 'Mengirim...' : 'Konfirmasi & Kirim'}</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRequestConfirm} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Email Penerima (pisahkan dengan koma)
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBcc}
                      onChange={(e) => setUseBcc(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Kirim sebagai BCC (sembunyikan antar penerima)</span>
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={recipientsRaw}
                  onChange={(e) => setRecipientsRaw(e.target.value)}
                  placeholder="contoh@guru.sma.belajar.id, ortu@gmail.com"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                {parsed.valid.length > 0 && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    {parsed.valid.length} email valid siap dikirim.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Subjek</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subjek pemberitahuan sekolah"
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Isi Pesan</label>
                <textarea
                  rows={7}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 leading-relaxed focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!hasToken}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tinjau & Kirim</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
