import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { startTabSession, sessionSharedWithOtherTabs, leaveTabSession } from '../session';

const AuthContext = createContext(null);
const OLD_TOKEN_KEY = 'interlacos:token'; // versões antigas guardavam o token aqui

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'checking' enquanto pergunta ao servidor se há sessão (cookie); depois 'ready'
  const [status, setStatus] = useState('checking');

  const saveSession = useCallback(({ usuario }) => {
    setUser(usuario);
    setStatus('ready');
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setStatus('ready');
  }, []);

  // Ao abrir o site, pergunta quem está logado. A sessão fica num cookie HttpOnly, que o
  // JavaScript não lê: um script malicioso na página não consegue roubar a sessão.
  useEffect(() => {
    localStorage.removeItem(OLD_TOKEN_KEY);
    let cancelled = false;
    api('/auth/eu')
      .then((u) => { if (!cancelled) saveSession({ usuario: u }); })
      .catch(() => { if (!cancelled) clearSession(); }); // 401 (sem sessão) ou servidor fora do ar
    return () => { cancelled = true; };
  }, [saveSession, clearSession]);

  const enterAccount = useCallback(async (path, body) => {
    const undo = startTabSession();
    try {
      saveSession(await api(path, { method: 'POST', body }));
    } catch (err) {
      undo(); // login recusado: a aba volta para a sessão que tinha
      throw err;
    }
  }, [saveSession]);

  const value = useMemo(() => ({
    user,
    /** Muda quando alguém entra ou sai: use nas dependências de efeitos que buscam dados da conta. */
    sessionId: user?.id ?? null,
    status,
    /** Depois de ativar o acesso de produtora, por exemplo. */
    setUser,
    // Entrar abre uma sessão nova só nesta aba: as outras abas continuam na conta delas.
    login: (email, senha) => enterAccount('/auth/login', { email, senha }),
    register: (nome, email, senha, aceite) => enterAccount('/auth/cadastro', { nome, email, senha, aceite }),
    /** Exclui a conta (pede a senha) e sai. */
    deleteAccount: async (senha) => {
      await api('/auth/eu', { method: 'DELETE', body: { senha } });
      clearSession();
    },
    logout: async () => {
      if (await sessionSharedWithOtherTabs()) {
        leaveTabSession(); // outra aba usa esta sessão: só esta aba sai
      } else {
        try { await api('/auth/sair', { method: 'POST' }); } catch { /* sai mesmo assim */ }
      }
      clearSession();
    },
    updateProfile: async (changes) => {
      const updated = await api('/auth/eu', { method: 'PATCH', body: changes });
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
        const favorites = await api(`/favoritos/${id}`, { method: was ? 'DELETE' : 'PUT' });
        setUser((u) => ({ ...u, favorites }));
      } catch (err) {
        setUser((u) => ({ ...u, favorites: user.favorites }));
        throw err;
      }
    },
    /** Chama uma rota de /enderecos e guarda a lista que ela devolve. */
    addressRequest: async (path, method, body) => {
      const addresses = await api(`/enderecos${path}`, { method, body });
      setUser((u) => ({ ...u, addresses }));
      return addresses;
    },
  }), [user, status, saveSession, clearSession, enterAccount]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}

/** Primeira letra do nome, para o avatar. */
export const initialOf = (user) => (user?.name?.trim()[0] ?? '?').toUpperCase();
