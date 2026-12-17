import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';

import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { body, display, focusRing } from '../components/molecules/SellerUI.jsx';

const pill = `inline-flex h-10 items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-page transition hover:opacity-90 ${focusRing}`;

// Halaman tujuan tautan di email verifikasi: /verify-email?token=...
// Token dikirim lewat POST (bukan GET), supaya pemindai tautan di aplikasi email tidak memakai tokennya duluan.
export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const { isAuthenticated, markEmailVerified } = useAuth();
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // React StrictMode menjalankan efek dua kali di mode dev
    started.current = true;

    const token = params.get('token');
    // Hapus token dari address bar, supaya tidak tersimpan di riwayat atau terbawa saat halaman dibagikan
    window.history.replaceState(null, '', '/verify-email');

    if (!token) {
      setStatus('error');
      setMessage('Tautan verifikasi tidak lengkap. Buka lagi tautan dari emailmu.');
      return;
    }
    apiClient
      .post('/auth/verify-email', { token })
      .then(() => {
        markEmailVerified();
        setStatus('success');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.response?.data?.detail || 'Verifikasi gagal. Coba lagi beberapa saat lagi.');
      });
  }, [params, markEmailVerified]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 text-ink antialiased" style={body}>
      <main className="w-full max-w-md rounded-[28px] border border-line bg-card p-7 text-center sm:p-9">
        {status === 'loading' && (
          <div role="status" className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-muted" aria-hidden="true" />
            <p className="text-sm text-muted">Memverifikasi emailmu...</p>
          </div>
        )}

        {status === 'success' && (
          <div className="flex flex-col items-center gap-3">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" aria-hidden="true" />
            <h1 className="text-[24px] font-medium tracking-[-0.02em]" style={display}>
              Email terverifikasi
            </h1>
            <p className="text-sm text-muted">Tokomu sekarang aktif dan bisa dibuka pembeli.</p>
            <Link to={isAuthenticated ? '/seller/dashboard' : '/seller/login'} className={`${pill} mt-3`}>
              {isAuthenticated ? 'Ke dasbor' : 'Masuk'}
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3">
            <XCircle className="h-10 w-10 text-[#C85A4B]" aria-hidden="true" />
            <h1 className="text-[24px] font-medium tracking-[-0.02em]" style={display}>
              Verifikasi gagal
            </h1>
            <p className="text-sm text-muted" role="alert">{message}</p>
            <p className="text-sm text-muted">Masuk ke dasbor untuk mengirim tautan baru.</p>
            <Link to={isAuthenticated ? '/seller/dashboard' : '/seller/login'} className={`${pill} mt-3`}>
              {isAuthenticated ? 'Ke dasbor' : 'Masuk'}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
