import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';

const TOKEN_KEY = 'interlacos:token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  // 'checking' enquanto confere um token salvo; depois 'ready'
  const [status, setStatus] = useState(() => (localStorage.getItem(TOKEN_KEY) ? 'checking' : 'ready'));

  const saveSession = useCallback(({ token: newToken, usuario }) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(usuario);
    setStatus('ready');
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setStatus('ready');
  }, []);

  // Ao abrir o site com um token salvo, busca quem é o usuário.
  useEffect(() => {
    if (!token || user) return;
    let cancelled = false;
    api('/auth/eu', { token })
      .then((u) => { if (!cancelled) { setUser(u); setStatus('ready'); } })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) clearSession();
        else setStatus('ready'); // servidor fora do ar: mantém o token e tenta depois
      });
    return () => { cancelled = true; };
  }, [token, user, clearSession]);

  const value = useMemo(() => ({
    user,
    token,
    status,
    login: async (email, senha) => saveSession(await api('/auth/login', { method: 'POST', body: { email, senha } })),
    register: async (nome, email, senha, aceite) => saveSession(await api('/auth/cadastro', { method: 'POST', body: { nome, email, senha, aceite } })),
    /** Exclui a conta (pede a senha) e sai. */
    deleteAccount: async (senha) => {
      await api('/auth/eu', { method: 'DELETE', token, body: { senha } });
      clearSession();
    },
    logout: async () => {
      try { await api('/auth/sair', { method: 'POST', token }); } catch { /* sai mesmo assim */ }
      clearSession();
    },
    updateProfile: async (changes) => {
      const updated = await api('/auth/eu', { method: 'PATCH', token, body: changes });
      setUser(updated);
      return updated;
    },
    isFavorite: (id) => !!user?.favorites?.includes(id),
    /** Marca/desmarca na hora e desfaz se a API recusar. */
    toggleFavorite: async (id) => {
      const was = user.favorites.includes(id);
      const optimistic = was ? user.favorites.filter((f) => f !== id) : [...user.favorites, id];
      setUser((u) => ({ ...u, favorites: optimistic }));
      try {
        const favorites = await api(`/favoritos/${id}`, { method: was ? 'DELETE' : 'PUT', token });
        setUser((u) => ({ ...u, favorites }));
      } catch (err) {
        setUser((u) => ({ ...u, favorites: user.favorites }));
        throw err;
      }
    },
    /** Chama uma rota de /enderecos e guarda a lista que ela devolve. */
    addressRequest: async (path, method, body) => {
      const addresses = await api(`/enderecos${path}`, { method, token, body });
      setUser((u) => ({ ...u, addresses }));
      return addresses;
    },
  }), [user, token, status, saveSession, clearSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}

/** Primeira letra do nome, para o avatar. */
export const initialOf = (user) => (user?.name?.trim()[0] ?? '?').toUpperCase();
