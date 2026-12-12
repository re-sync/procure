/**
 * Utilitas validasi dan normalisasi untuk form checkout & integrasi WhatsApp.
 */

/**
 * Memeriksa apakah nomor telepon merupakan format nomor HP Indonesia yang valid.
 * Wajib diawali 08, 628, atau +628, dengan panjang total 10 sampai 15 digit.
 *
 * @param {string} phone
 * @returns {boolean}
 */
export function validatePhone(phone) {
  if (!phone || typeof phone !== 'string') {
    return false;
  }

  // Bersihkan spasi, tanda hubung, titik, dan tanda kurung
  const clean = phone.trim().replace(/[\s\-\.\(\)]/g, '');

  let digits = clean;
  if (clean.startsWith('+628')) {
    digits = clean.slice(1); // '628...'
  } else if (!clean.startsWith('628') && !clean.startsWith('08')) {
    return false;
  }

  // Wajib hanya berisi angka
  if (!/^\d+$/.test(digits)) {
    return false;
  }

  // Minimal 10 digit, maksimal 15 digit
  return digits.length >= 10 && digits.length <= 15;
}

/**
 * Mengubah nomor HP ke format standar internasional tanpa tanda tambah (628...)
 * untuk kompatibilitas URL WhatsApp (https://wa.me/628...).
 *
 * @param {string} phone
 * @returns {string}
 */
export function normalizePhone(phone) {
  if (!phone) return '';

  const clean = String(phone).trim().replace(/[\s\-\.\(\)]/g, '');

  if (clean.startsWith('+62')) {
    return '62' + clean.slice(3).replace(/\D/g, '');
  }

  if (clean.startsWith('0')) {
    return '62' + clean.slice(1).replace(/\D/g, '');
  }

  if (clean.startsWith('62')) {
    return clean.replace(/\D/g, '');
  }

  return clean.replace(/\D/g, '');
}

/**
 * Validasi form checkout pembeli.
 *
 * @param {Object} formData
 * @param {string} [formData.customer_name]
 * @param {string} [formData.customer_phone]
 * @param {string} [formData.customer_address]
 * @returns {{ isValid: boolean, errors: Record<string, string> }}
 */
export function validateCheckoutForm(formData = {}) {
  const errors = {};
  const name = (formData.customer_name || '').trim();
  const nameLength = Array.from(name).length;
  const phone = formData.customer_phone ? String(formData.customer_phone).trim() : '';
  const address = (formData.customer_address || '').trim();

  // Validasi Nama
  if (!name) {
    errors.customer_name = 'Nama lengkap wajib diisi';
  } else if (nameLength < 2) {
    errors.customer_name = 'Nama lengkap minimal 2 karakter';
  } else if (nameLength > 128) {
    errors.customer_name = 'Nama lengkap maksimal 128 karakter';
  }

  // Validasi Nomor WhatsApp
  if (!phone) {
    errors.customer_phone = 'Nomor WhatsApp wajib diisi';
  } else if (!validatePhone(phone)) {
    errors.customer_phone = 'Nomor WhatsApp tidak valid (contoh: 081234567890)';
  }

  // Validasi Alamat
  if (!address) {
    errors.customer_address = 'Alamat pengiriman wajib diisi';
  } else if (address.length < 5) {
    errors.customer_address = 'Alamat lengkap pengiriman minimal 5 karakter';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Membentuk payload pesanan sesuai kontrak endpoint POST /api/v1/orders/checkout.
 *
 * @param {Object} params
 * @param {string} params.storeId - ID toko tujuan pemesanan
 * @param {Object} params.formData - Data formulir pemesan
 * @param {Array<Object>} params.items - Daftar item keranjang belanja
 * @returns {Object} Payload siap dikirim ke backend
 */
export function buildOrderPayload({ storeId, formData = {}, items = [] }) {
  const notes = (formData.customer_note || formData.notes || '').trim();
  const cleanPhone = normalizePhone(formData.customer_phone || '');

  const payload = {
    store_id: storeId || formData.store_id,
    customer_name: (formData.customer_name || '').trim(),
    customer_phone: cleanPhone,
    customer_address: (formData.customer_address || '').trim(),
    items: items.map((item) => ({
      product_id: item.product_id || item.id,
      quantity: Number(item.quantity) || 1,
    })),
  };

  if (notes) {
    payload.notes = notes;
  }

  return payload;
}

/**
 * Mendapatkan konfigurasi label, styling badge warna, dan deskripsi status pesanan.
 *
 * @param {string} status
 * @returns {{ label: string, badgeClass: string, dotClass: string, color: string, description: string }}
 */
export function getOrderStatusConfig(status) {
  switch (status) {
    case 'MENUNGGU_KONFIRMASI':
      return {
        label: 'Menunggu Konfirmasi',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        dotClass: 'bg-amber-500',
        color: 'amber',
        description: 'Pesanan sedang menunggu konfirmasi dari penjual.',
      };
    case 'DIKONFIRMASI':
      return {
        label: 'Dikonfirmasi',
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
        dotClass: 'bg-blue-500',
        color: 'blue',
        description: 'Pesanan telah diterima dan sedang diproses oleh penjual.',
      };
    case 'DITOLAK':
      return {
        label: 'Ditolak',
        badgeClass: 'bg-red-50 text-red-700 border-red-200',
        dotClass: 'bg-red-500',
        color: 'red',
        description: 'Pesanan tidak dapat diproses oleh penjual.',
      };
    case 'SELESAI':
      return {
        label: 'Selesai',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
        color: 'emerald',
        description: 'Pesanan telah selesai diantar/diterima.',
      };
    default:
      return {
        label: status || 'Diproses',
        badgeClass: 'bg-gray-50 text-gray-700 border-gray-200',
        dotClass: 'bg-gray-500',
        color: 'gray',
        description: 'Status pesanan sedang diperbarui.',
      };
  }
}
