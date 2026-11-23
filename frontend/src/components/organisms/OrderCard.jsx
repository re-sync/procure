import React from 'react';
import { Clock, Phone, MapPin, ExternalLink, XCircle, CheckCircle } from 'lucide-react';
import Badge from '../atoms/Badge.jsx';
import Button from '../atoms/Button.jsx';
import { formatRupiah } from '../../utils/format.js';
import { getOrderStatusConfig, normalizePhone } from '../../utils/checkoutValidation.js';

export default function OrderCard({ order, isActionLoading, onUpdateStatus }) {
  const statusConfig = getOrderStatusConfig(order.status);
  const waNumber = normalizePhone(order.customer_phone);
  const waLink = waNumber ? `https://wa.me/${waNumber}` : null;

  return (
    <div className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-stone-100">
        <div className="flex items-center space-x-2.5">
          <span className="font-mono text-xs sm:text-sm font-bold text-stone-900">
            #{order.id.slice(0, 8)}
          </span>
          <span
            className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[11px] font-medium border ${statusConfig.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotClass}`} />
            <span>{statusConfig.label}</span>
          </span>
        </div>

        <div className="flex items-center space-x-1.5 text-xs text-stone-500">
          <Clock className="w-3.5 h-3.5" />
          <span>{new Date(order.created_at).toLocaleString('id-ID')}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
        <div className="space-y-1.5 text-stone-700 md:border-r md:border-stone-100 md:pr-4">
          <p className="font-bold text-stone-900">{order.customer_name}</p>
          {order.customer_phone && (
            <div className="flex items-center space-x-1.5">
              <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              {waLink ? (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-800 hover:text-emerald-950 font-medium hover:underline inline-flex items-center space-x-1"
                >
                  <span>{order.customer_phone}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span>{order.customer_phone}</span>
              )}
            </div>
          )}
          <div className="flex items-start space-x-1.5 text-xs">
            <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
            <span className="text-stone-600 leading-relaxed">{order.customer_address}</span>
          </div>
          {order.notes && (
            <div className="text-xs bg-stone-100 text-stone-800 p-2 rounded border border-stone-200 mt-1">
              <span className="font-semibold">Catatan:</span> {order.notes}
            </div>
          )}
        </div>

        <div className="md:col-span-2 space-y-2">
          <span className="text-xs font-semibold text-stone-600">Menu yang dipesan:</span>
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {(order.items || []).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-xs py-1 px-2.5 bg-stone-50 rounded border border-stone-100"
              >
                <span className="text-stone-800">
                  {item.product_name} <span className="text-stone-500">x{item.quantity}</span>
                </span>
                <span className="font-semibold text-stone-900">{formatRupiah(item.subtotal)}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-stone-100">
            <span className="text-xs font-semibold text-stone-600">Total Pembayaran:</span>
            <span className="text-sm sm:text-base font-bold text-stone-900">
              {formatRupiah(order.total_amount)}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          {waLink && (
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center space-x-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded transition"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Kirim Pesan WhatsApp</span>
            </a>
          )}
        </div>

        <div className="flex items-center space-x-2">
          {order.status === 'MENUNGGU_KONFIRMASI' && (
            <>
              <Button
                variant="danger"
                disabled={isActionLoading}
                onClick={() => onUpdateStatus(order.id, 'DITOLAK')}
                className="px-3 py-1.5 text-xs"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Tolak</span>
              </Button>
              <Button
                variant="primary"
                disabled={isActionLoading}
                onClick={() => onUpdateStatus(order.id, 'DIKONFIRMASI')}
                className="px-3 py-1.5 text-xs"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Konfirmasi</span>
              </Button>
            </>
          )}

          {order.status === 'DIKONFIRMASI' && (
            <Button
              variant="emerald"
              disabled={isActionLoading}
              onClick={() => onUpdateStatus(order.id, 'SELESAI')}
              className="px-3.5 py-1.5 text-xs"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Tandai Selesai</span>
            </Button>
          )}

          {order.status === 'SELESAI' && <Badge variant="emerald">Transaksi Selesai</Badge>}
          {order.status === 'DITOLAK' && <Badge variant="red">Ditolak (Stok Dipulihkan)</Badge>}
        </div>
      </div>
    </div>
  );
}
