const SESSION_STORAGE_KEY = 'procura_sesi_id';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Mendapatkan ID sesi dari localStorage atau membuat ID UUID v4 baru.
 * @returns {string} ID Sesi aktif (UUID v4)
 */
export function getOrCreateSessionId() {
  let sessionId = null;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      sessionId = window.localStorage.getItem(SESSION_STORAGE_KEY);
    }
  } catch (err) {
    console.warn('Gagal membaca localStorage:', err);
  }

  if (!sessionId || !UUID_REGEX.test(sessionId)) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      sessionId = crypto.randomUUID();
    } else {
      // Fallback RFC4122 v4 UUID generator jika crypto.randomUUID tidak tersedia
      sessionId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    }

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
      }
    } catch (err) {
      console.warn('Gagal menyimpan ID sesi ke localStorage:', err);
    }
  }

  return sessionId;
}

/**
 * Reset ID sesi saat ini (berguna untuk testing atau inisialisasi ulang sesi)
 */
export function resetSessionId() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch (err) {
    console.warn('Gagal menghapus ID sesi:', err);
  }
}

export default getOrCreateSessionId;
