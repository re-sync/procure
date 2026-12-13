import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import apiClient from '../api/client.js';
import { changeCartQuantity, restoreCart } from '../utils/cart.js';
import { calculateCartTotals } from '../utils/format.js';

const CartContext = createContext(null);

export function CartProvider({ children, storeId, products }) {
  const storageKey = `procura_cart:${storeId}`;
  const catalog = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const [items, setItems] = useState(() => {
    if (!storeId) return [];
    try {
      const saved = localStorage.getItem(storageKey);
      const legacy = saved === null && localStorage.getItem('procura_cart_store_id') === storeId
        ? localStorage.getItem('procura_cart')
        : null;
      return restoreCart(JSON.parse(saved ?? legacy), products);
    } catch {
      return [];
    }
  });
  const currentItems = useRef(items);

  useEffect(() => {
    if (!storeId) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch (err) {
      console.warn('Gagal menyimpan keranjang:', err);
    }
  }, [items, storageKey, storeId]);

  const saveItems = (nextItems) => {
    currentItems.current = nextItems;
    setItems(nextItems);
  };

  const changeQuantity = (productId, delta) => {
    const product = catalog.get(productId);
    if (!storeId || !product) return false;

    const previousItems = currentItems.current;
    const nextItems = changeCartQuantity(previousItems, product, delta);
    if (nextItems === previousItems) return false;
    saveItems(nextItems);

    if (delta > 0) {
      apiClient.post('/events', { store_id: storeId, product_id: productId, jenis: 'ADD_TO_CART' })
        .catch((err) => console.debug('Gagal mencatat ADD_TO_CART:', err?.message));
    }
    return true;
  };

  const value = {
    items,
    storeId,
    ...calculateCartTotals(items),
    addToCart: (productId) => changeQuantity(productId, 1),
    changeQuantity,
    removeFromCart: (productId) => saveItems(currentItems.current.filter((item) => item.id !== productId)),
    clearCart: () => saveItems([]),
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}

export default CartContext;
