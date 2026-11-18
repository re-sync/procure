import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import apiClient from '../api/client.js';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem('procura_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [storeId, setStoreId] = useState(() => {
    try {
      return localStorage.getItem('procura_cart_store_id') || null;
    } catch {
      return null;
    }
  });

  // Sync cart items and storeId to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('procura_cart', JSON.stringify(items));
      if (storeId) {
        localStorage.setItem('procura_cart_store_id', storeId);
      } else {
        localStorage.removeItem('procura_cart_store_id');
      }
    } catch (err) {
      console.warn('Gagal menyimpan cart ke localStorage:', err);
    }
  }, [items, storeId]);

  /**
   * Menambahkan produk ke keranjang belanja dan mengirim event ADD_TO_CART.
   * @param {Object} product - { id, name, price, image_url, max_stock }
   * @param {string} targetStoreId - ID toko pemilik produk
   */
  const addToCart = (product, targetStoreId) => {
    const activeStoreId = targetStoreId || storeId;

    setItems((prevItems) => {
      const existingIndex = prevItems.findIndex((item) => item.id === product.id);

      if (existingIndex > -1) {
        const updated = [...prevItems];
        const existing = updated[existingIndex];
        const newQty = existing.quantity + 1;
        const maxStock = product.max_stock ?? existing.max_stock;

        if (maxStock !== undefined && newQty > maxStock) {
          return prevItems; // Tidak melebihi batas stok
        }

        updated[existingIndex] = {
          ...existing,
          quantity: newQty,
        };
        return updated;
      }

      // Produk baru
      return [
        ...prevItems,
        {
          id: product.id,
          name: product.name,
          price: Number(product.price) || 0,
          image_url: product.image_url || '',
          quantity: 1,
          max_stock: product.max_stock,
        },
      ];
    });

    if (targetStoreId) {
      setStoreId(targetStoreId);
    }

    // Fire and forget ADD_TO_CART event tracking
    if (activeStoreId && product.id) {
      apiClient
        .post('/events', {
          store_id: activeStoreId,
          product_id: product.id,
          jenis: 'ADD_TO_CART',
        })
        .catch((err) => {
          // Log level debug agar tidak mengotori konsol pengguna
          console.debug('Failed to fire ADD_TO_CART event:', err?.message);
        });
    }
  };

  /**
   * Menghapus item dari keranjang berdasarkan ID produk
   * @param {string} productId
   */
  const removeFromCart = (productId) => {
    setItems((prevItems) => {
      const filtered = prevItems.filter((item) => item.id !== productId);
      if (filtered.length === 0) {
        setStoreId(null);
      }
      return filtered;
    });
  };

  /**
   * Memperbarui kuantitas produk dalam keranjang
   * @param {string} productId
   * @param {number} quantity
   */
  const updateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    setItems((prevItems) =>
      prevItems.map((item) => {
        if (item.id === productId) {
          const finalQty =
            item.max_stock !== undefined ? Math.min(quantity, item.max_stock) : quantity;
          return { ...item, quantity: finalQty };
        }
        return item;
      })
    );
  };

  /**
   * Mengosongkan seluruh keranjang belanja
   */
  const clearCart = () => {
    setItems([]);
    setStoreId(null);
  };

  const totalAmount = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.price) || 0) * item.quantity, 0);
  }, [items]);

  const totalCount = useMemo(() => {
    return items.reduce((sum, item) => sum + item.quantity, 0);
  }, [items]);

  const value = {
    items,
    storeId,
    totalAmount,
    totalCount,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export default CartContext;
