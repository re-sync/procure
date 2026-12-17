import React, { useState } from 'react';
import { MailWarning, Send, Check } from 'lucide-react';

import apiClient from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { focusRing } from '../molecules/SellerUI.jsx';

// Muncul di dasbor selama email seller belum diverifikasi.
// Backend mengirim email_verified=true untuk semua akun bila fitur verifikasi dimatikan, jadi banner ini otomatis tersembunyi.
export default function EmailVerificationBanner() {
  const { seller } = useAuth();
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [message, setMessage] = useState('');

  const user = seller?.user;
  if (!user || user.email_verified !== false) return null;

  const resend = async () => {
    setState('sending');
    setMessage('');
    try {
      const { data } = await apiClient.post('/auth/resend-verification');
      setState('sent');
      setMessage(data?.message || 'Tautan verifikasi baru sudah dikirim.');
    } catch (err) {
      setState('error');
      setMessage(err.response?.data?.detail || 'Gagal mengirim email. Coba lagi nanti.');
    }
  };

  return (
    <section
      aria-labelledby="verifikasi-email-judul"
      className="flex flex-col gap-3 rounded-[28px] border border-[#E5CF9A] bg-[#FBF3DF] p-5 text-[#4A3A12] sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="flex items-start gap-3">
        <MailWarning className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <h2 id="verifikasi-email-judul" className="text-[15px] font-semibold">
            Verifikasi emailmu untuk mengaktifkan toko
          </h2>
          <p className="mt-1 text-sm">
            Kami sudah mengirim tautan ke <span className="font-semibold">{user.email}</span>. Sampai email diverifikasi,
            tokomu belum bisa dibuka dan dipesan pembeli. Cek juga folder spam.
          </p>
          {message && (
            <p className="mt-2 text-sm font-medium" role={state === 'error' ? 'alert' : 'status'}>
              {message}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={resend}
        disabled={state === 'sending' || state === 'sent'}
        className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#4A3A12] px-4 text-sm font-semibold text-[#FBF3DF] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
      >
        {state === 'sent' ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
        {state === 'sending' ? 'Mengirim...' : state === 'sent' ? 'Terkirim' : 'Kirim ulang email'}
      </button>
    </section>
  );
}
