import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useProducts } from './ProductsContext';

const CartContext = createContext(null);
const STORAGE_KEY = 'interlacos:cart';

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

export function CartProvider({ children }) {
  const { getProduct } = useProducts();
  const [quantities, setQuantities] = useState(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities));
    } catch {
      /* armazenamento indisponível: segue só em memória */
    }
  }, [quantities]);

  const value = useMemo(() => {
    // Não deixa passar do estoque que a API informou.
    const limit = (id, qty) => {
      const stock = getProduct(id)?.stock;
      return Math.max(0, stock === undefined ? qty : Math.min(qty, stock));
    };

    // Se o estoque baixou desde que o item entrou no carrinho, vale o estoque.
    const lines = Object.entries(quantities)
      .map(([id, qty]) => ({ product: getProduct(id), qty: limit(id, qty) }))
      .filter((line) => line.product && line.qty > 0);

    // itens que estavam no carrinho e esgotaram no site (para avisar em vez de sumirem calados)
    const soldOut = Object.entries(quantities)
      .map(([id, qty]) => (qty > 0 ? getProduct(id) : null))
      .filter((p) => p && p.stock === 0);

    return {
      lines,
      soldOut,
      count: lines.reduce((sum, l) => sum + l.qty, 0),
      subtotal: lines.reduce((sum, l) => sum + l.qty * l.product.price, 0),
      qtyOf: (id) => quantities[id] ?? 0,
      has: (id) => (quantities[id] ?? 0) > 0,
      add: (id) => setQuantities((q) => ({ ...q, [id]: limit(id, (q[id] ?? 0) + 1) })),
      setQty: (id, qty) => setQuantities((q) => ({ ...q, [id]: limit(id, qty) })),
      clear: () => setQuantities({}),
    };
  }, [quantities, getProduct]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart precisa estar dentro de <CartProvider>');
  return ctx;
}
