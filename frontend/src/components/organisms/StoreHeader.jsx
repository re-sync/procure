import React from 'react';
import { Store, ShieldCheck, MapPin, Phone } from 'lucide-react';
import Badge from '../atoms/Badge.jsx';

export default function StoreHeader({ store, whatsappUrl }) {
  return (
    <section className="bg-white rounded-lg p-5 sm:p-6 border border-stone-200 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3.5">
          <div className="p-3 bg-amber-600 text-white rounded shrink-0">
            <Store className="w-6 h-6 sm:w-8 sm:h-8" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
                {store.name}
              </h1>
              <Badge variant="emerald" className="space-x-1 text-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 mr-1" />
                <span>Terverifikasi</span>
              </Badge>
            </div>

            <p className="text-xs text-stone-500 font-mono mb-1.5">procura.id/{store.slug}</p>

            {store.address && (
              <div className="flex items-center space-x-1.5 text-xs text-stone-600 mb-1">
                <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                <span>{store.address}</span>
              </div>
            )}

            <p className="text-xs text-stone-600 mt-1 max-w-xl">
              Etalase resmi {store.name}. Pilih menu yang ingin dipesan, lalu selesaikan pemesanan
              langsung via WhatsApp.
            </p>
          </div>
        </div>

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded transition shrink-0"
          >
            <Phone className="w-4 h-4" />
            <span>Chat Penjual</span>
          </a>
        )}
      </div>
    </section>
  );
}
