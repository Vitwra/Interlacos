import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
/** PRODUTORAS="email:Nome da produtora;outro@email:Outra produtora" */
function parseProdutoras(value = '') {
  return Object.fromEntries(
    value.split(';').map((pair) => pair.trim()).filter(Boolean).map((pair) => {
      const i = pair.indexOf(':');
      return [pair.slice(0, i), pair.slice(i + 1)];
    }),
  );
}

const app = createApp({
  produtoras: parseProdutoras(process.env.PRODUTORAS),
  admins: (process.env.ADMINS || '').split(','),
  dbFile: process.env.DB_FILE || 'data/db.json',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  siteDir: process.env.SITE_DIR || null, // produção: frontend/dist (veja o Dockerfile)
});

app.listen(port, () => {
  console.log(`API do Interlaços rodando em http://localhost:${port}/api${process.env.SITE_DIR ? ' (e o site em /)' : ''}`);
});
