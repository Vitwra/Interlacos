import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const ProductsContext = createContext(null);

/** Carrega o catálogo da API uma vez e compartilha com todas as telas. */
export function ProductsProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState('loading'); // loading · ready · error
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await api('/produtos');
      setProducts(list);
      setStatus('ready');
      setError('');
    } catch (err) {
      setStatus((s) => (s === 'ready' ? s : 'error')); // se já tinha lista, mantém
      setError(err.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const value = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return {
      products,
      status,
      error,
      getProduct: (id) => byId.get(id),
      reload: () => { if (status === 'error') setStatus('loading'); return load(); },
    };
  }, [products, status, error, load]);

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error('useProducts precisa estar dentro de <ProductsProvider>');
  return ctx;
}
