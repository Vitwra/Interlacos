// Chamadas ao backend. Em desenvolvimento o Vite repassa /api para a porta 3001.
const BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * fetch com JSON e token. Lança ApiError com a mensagem do servidor ({ erro }).
 * @param {string} path ex.: '/auth/login'
 * @param {{ method?: string, body?: unknown, token?: string|null }} [options]
 */
export async function api(path, { method = 'GET', body, token } = {}) {
  const isFile = body instanceof Blob; // fotos vão como arquivo, o resto como JSON
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': isFile ? body.type : 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
