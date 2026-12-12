// Chamadas ao backend. Em desenvolvimento o Vite repassa /api para a porta 3001.
import { sessionSlot } from './session';
const BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * fetch com JSON. Lança ApiError com a mensagem do servidor ({ erro }).
 * A sessão vai sozinha num cookie HttpOnly (o JavaScript da página nunca vê o token). O cabeçalho
 * X-Session-Slot diz de qual aba é a chamada, para cada aba ter a sua sessão (ver session.js).
 * @param {string} path ex.: '/auth/login'
 * @param {{ method?: string, body?: unknown }} [options]
 */
// Demonstração no GitHub Pages (build com --mode pages): o backend roda no próprio navegador.
const DEMO = import.meta.env.VITE_DEMO === '1';

export async function api(path, { method = 'GET', body } = {}) {
  if (DEMO) {
    const { demoApi } = await import('virtual:demo');
    const { status, data } = await demoApi(path, { method, body, slot: sessionSlot() });
    if (status >= 400) throw new ApiError(status, data?.erro ?? 'Algo deu errado. Tente de novo.');
    return data;
  }
  const isFile = body instanceof Blob; // fotos vão como arquivo, o resto como JSON
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: 'include', // manda o cookie de sessão
      headers: {
        'X-Session-Slot': sessionSlot(),
        ...(body !== undefined ? { 'Content-Type': isFile ? body.type : 'application/json' } : {}),
      },
      body: body === undefined || isFile ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Não conseguimos falar com o servidor. Ele está ligado?');
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* resposta sem JSON */ }

  if (!res.ok) {
    const fallback = res.status >= 500 || !data
      ? 'Não conseguimos falar com o servidor. Ele está ligado?'
      : 'Algo deu errado. Tente de novo.';
    throw new ApiError(res.status, data?.erro ?? fallback);
  }
  return data;
}
