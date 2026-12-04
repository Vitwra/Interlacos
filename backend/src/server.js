import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
const app = createApp({
  dbFile: process.env.DB_FILE || 'data/db.json',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
});

app.listen(port, () => {
  console.log(`API do Interlaços rodando em http://localhost:${port}/api`);
});
