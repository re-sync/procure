export function restoreCart(savedItems, products) {
  if (!Array.isArray(savedItems)) return [];

  const catalog = new Map(products.map((product) => [product.id, product]));
  const quantities = new Map();
  for (const item of savedItems) {
    const product = catalog.get(item?.id);
    const quantity = Number(item?.quantity);
    if (!product || !Number.isSafeInteger(quantity) || quantity < 1) continue;
    const previousQuantity = quantities.get(product.id) ?? 0;
    quantities.set(product.id, Math.min(product.stock, previousQuantity + quantity));
  }

  return Array.from(quantities, ([id, quantity]) => ({ id, quantity }))
    .filter(({ quantity }) => quantity > 0)
    .map(({ id, quantity }) => cartItem(catalog.get(id), quantity));
}

function cartItem(product, quantity) {
  return {
    id: product.id,
    name: product.name,
    price: product.price,
    image_url: product.image_url,
    max_stock: product.stock,
    quantity,
  };
}

export function changeCartQuantity(items, product, delta) {
  const existing = items.find((item) => item.id === product.id);
  const previousQuantity = existing?.quantity ?? 0;
  const quantity = Math.min(previousQuantity + delta, product.stock);

  if (quantity === previousQuantity) return items;
  if (quantity <= 0) return items.filter((item) => item.id !== product.id);

  const updated = cartItem(product, quantity);
  if (!existing) return [...items, updated];
  return items.map((item) => (item.id === product.id ? updated : item));
}
