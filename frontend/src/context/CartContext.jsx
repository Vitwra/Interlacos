import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getProduct } from '../data/products';

const CartContext = createContext(null);
const STORAGE_KEY = 'interlacos:cart';

// Carrinho inicial de exemplo, só para a demonstração não começar vazia.
const DEMO_CART = { b1: 1, l1: 1, q1: 2 };

function loadCart() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : DEMO_CART;
  } catch {
    return DEMO_CART;
  }
}

export function CartProvider({ children }) {
  const [quantities, setQuantities] = useState(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities));
    } catch {
      /* armazenamento indisponível: segue só em memória */
    }
  }, [quantities]);

  const value = useMemo(() => {
    const lines = Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => ({ product: getProduct(id), qty }))
      .filter((line) => line.product);

    return {
      lines,
      count: lines.reduce((sum, l) => sum + l.qty, 0),
      subtotal: lines.reduce((sum, l) => sum + l.qty * l.product.price, 0),
      has: (id) => (quantities[id] ?? 0) > 0,
      add: (id) => setQuantities((q) => ({ ...q, [id]: (q[id] ?? 0) + 1 })),
      setQty: (id, qty) => setQuantities((q) => ({ ...q, [id]: Math.max(0, qty) })),
      clear: () => setQuantities({}),
    };
  }, [quantities]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart precisa estar dentro de <CartProvider>');
  return ctx;
}
