import { useState, useEffect, useMemo } from 'react';
import apiClient from '../api/client.js';
import { filterProducts } from '../utils/format.js';

export function useStoreCatalog(slug) {
  const [store, setStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      apiClient.get(`/stores/${slug}`),
      apiClient.get(`/stores/${slug}/products`),
    ])
      .then(([storeRes, productsRes]) => {
        if (!isMounted) return;
        setStore(storeRes.data);
        const prodData = productsRes.data;
        if (prodData && Array.isArray(prodData.items)) {
          setProducts(prodData.items);
        } else if (Array.isArray(prodData)) {
          setProducts(prodData);
        } else {
          setProducts([]);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('Gagal memuat etalase toko:', err);
        setError(
          err.response?.status === 404
            ? 'Toko tidak ditemukan'
            : 'Terjadi kesalahan saat memuat etalase toko'
        );
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  const categories = useMemo(() => {
    const defaultCats = ['Semua', 'Pizza', 'Frozen Food', 'Sides', 'Beverage'];
    if (!products || products.length === 0) return defaultCats;

    const merged = ['Semua'];
    products.forEach((p) => {
      const cat = p.category?.trim();
      if (cat && !merged.includes(cat)) merged.push(cat);
    });
    return merged;
  }, [products]);

  const filteredProducts = useMemo(
    () => filterProducts(products, selectedCategory, searchQuery),
    [products, selectedCategory, searchQuery]
  );

  const formattedWhatsAppUrl = useMemo(() => {
    if (!store?.phone) return null;
    const digits = store.phone.replace(/\D/g, '');
    const waPhone = digits.startsWith('0')
      ? `62${digits.slice(1)}`
      : digits.startsWith('8')
      ? `62${digits}`
      : digits;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(
      `Halo ${store.name}, saya melihat etalase Anda di Procura dan ingin bertanya.`
    )}`;
  }, [store]);

  return {
    store,
    products,
    loading,
    error,
    categories,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    filteredProducts,
    formattedWhatsAppUrl,
  };
}
