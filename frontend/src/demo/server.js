// Demonstração no GitHub Pages: o backend de verdade (backend/src) roda dentro do navegador.
// As mesmas rotas e regras do servidor (estoque, convites, avaliações, quem vê o quê…) atendem o site;
// o que muda é onde os dados ficam: no localStorage deste navegador, em vez do db.json no servidor.
// Cada visitante começa com uma cópia dos dados de demonstração (gerados no CI por `npm run demo`).
import { Buffer } from 'buffer';

globalThis.Buffer ??= Buffer; // o backend usa Buffer (fotos, senhas)

const DB_KEY = 'interlacos:demo:db';
const SID_KEY = 'interlacos:demo:sid'; // versões antigas: um cookie só
const COOKIES_KEY = 'interlacos:demo:cookies'; // os "cookies" da demonstração: { nome: valor }
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

let booting = null;
// Com uma conta em cada aba, duas abas mexem nos mesmos dados. Cada aba guarda o texto que ela
// gravou ou leu por último; antes de cada chamada, se outra aba gravou algo mais novo, relê.
let lastSeen = null;

function syncFromOtherTabs(db) {
  const saved = localStorage.getItem(DB_KEY);
  if (!saved || saved === lastSeen) return;
  try {
    const data = JSON.parse(saved);
    for (const key of Object.keys(db.data)) delete db.data[key];
    Object.assign(db.data, data);
    lastSeen = saved;
  } catch { /* dado corrompido: segue com o que a aba tem */ }
}

async function boot() {
  const [{ createApp }, { stripMetadata }, { MAX_PHOTO_BYTES }] = await Promise.all([
    import('../../../backend/src/app.js'),
    import('../../../backend/src/imageMeta.js'),
    import('../../../backend/src/uploads.js'),
  ]);
  // mesma configuração usada por `npm run demo` (backend/.env.example)
  const app = createApp({
    admins: ['admin@exemplo.test'],
    produtoras: { 'boavista@exemplo.test': 'Sítio Boa Vista', 'horta@exemplo.test': 'Horta do Zé' },
    corsOrigin: location.origin,
    signupsPerHour: 50,
    uploadsDir: '/demo/uploads', // não há disco: as fotos viram data URLs (db.photos, abaixo)
  });
  const db = app.locals.db;

  const saved = localStorage.getItem(DB_KEY);
  const data = saved
    ? JSON.parse(saved)
    : await fetch(`${import.meta.env.BASE_URL}demo-db.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (data) {
    for (const key of Object.keys(db.data)) delete db.data[key];
    // primeira visita: sem as sessões e tentativas de quem gerou os dados
    Object.assign(db.data, data, saved ? {} : { sessions: [], limits: {} });
  }

  db.save = () => {
    try {
      const json = JSON.stringify(db.data);
      localStorage.setItem(DB_KEY, json);
      lastSeen = json;
    } catch {
      console.warn('[demo] O navegador não deixou guardar mais dados (fotos grandes ocupam espaço).');
    }
  };
  // fotos viram data URLs guardadas junto com os dados (sem os metadados, como no servidor)
  db.photos = {
    save: (_prefix, buf, ext) => `data:${MIME[ext]};base64,${Buffer.from(stripMetadata(buf, ext)).toString('base64')}`,
    remove: () => {},
  };
  db.save();
  return { app, db, maxPhoto: MAX_PHOTO_BYTES };
}

const clone = (value) => (value === undefined ? null : JSON.parse(JSON.stringify(value)));

/** Atende uma chamada como a API faria. @returns {Promise<{ status: number, data: unknown }>} */
const loadCookies = () => {
  try { return JSON.parse(localStorage.getItem(COOKIES_KEY)) ?? {}; } catch { return {}; }
};
const saveCookies = (jar) => localStorage.setItem(COOKIES_KEY, JSON.stringify(jar));

export async function demoApi(path, { method = 'GET', body, slot } = {}) {
  const { app, db, maxPhoto } = await (booting ??= boot());
  syncFromOtherTabs(db);
  const url = new URL(`/api${path}`, 'https://demo.local');
  const headers = {};
  let reqBody;
  if (body instanceof Blob) {
    if (body.size > maxPhoto) return { status: 413, data: { erro: 'Arquivo grande demais (máximo de 2 MB).' } };
    reqBody = Buffer.from(await body.arrayBuffer());
    headers['content-type'] = body.type;
  } else if (body !== undefined) {
    reqBody = clone(body); // como se tivesse passado pela rede
    headers['content-type'] = 'application/json';
  }
  if (slot) headers['x-session-slot'] = slot;
  const jar = loadCookies();
  const cookie = Object.entries(jar).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; ');
  if (cookie) headers.cookie = cookie;

  return new Promise((resolve) => {
    const finish = (status, data) => resolve({ status, data: clone(data) });
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      set() { return this; },
      json(data) { finish(this.statusCode, data); return this; },
      end() { finish(this.statusCode, null); return this; },
      cookie(name, value) { const j = loadCookies(); j[name] = value; saveCookies(j); return this; },
      clearCookie(name) { const j = loadCookies(); delete j[name]; saveCookies(j); return this; },
    };
    const req = {
      method,
      url: url.pathname + url.search,
      originalUrl: url.pathname + url.search,
      path: url.pathname,
      baseUrl: '',
      params: {},
      query: Object.fromEntries(url.searchParams),
      body: reqBody,
      headers,
      get: (name) => headers[name.toLowerCase()],
      ip: '127.0.0.1',
      secure: true,
      protocol: 'https',
    };
    app(req, res, (err) => finish(err?.status ?? 404, { erro: err?.message ?? 'Rota não encontrada.' }));
  });
}

/** Volta aos dados de demonstração do começo (apaga o que foi feito neste navegador). */
export function resetDemo() {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(SID_KEY);
  localStorage.removeItem(COOKIES_KEY);
}
