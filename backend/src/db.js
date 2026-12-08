// Banco simples em arquivo JSON. Bom para o protótipo; troque por um banco
// de verdade (SQLite, PostgreSQL…) quando o projeto crescer.
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { PRODUCTS, MAKERS, seedFairs, seedTopics } from './data/seed.js';

const empty = () => ({ users: [], sessions: [], orders: [], products: structuredClone(PRODUCTS), makerAccounts: [], coupons: [],
  makers: structuredClone(MAKERS), // perfil de entrega/retirada de cada produtora
  fairs: seedFairs(), // feiras e eventos
  limits: {},
  passwordResets: [],   // pedidos de "esqueci minha senha" (recuperação assistida pela equipe)           // tentativas recentes (login, cadastro, códigos), para não zerar ao reiniciar
  sales: [],            // vendas fora do site (feira, evento) que baixaram a reserva do site
  tickets: [],          // atendimento (dúvidas, reclamações, sugestões)
  topics: seedTopics() }); // fórum

/**
 * Ajusta bancos criados antes das feiras: locais do tipo feira/evento/encontro
 * viraram a agenda de feiras; os locais fixos (casa e outro) continuam.
 */
function migrate(data) {
  if (data.fairs) return data;
  data.fairs = seedFairs();
  for (const profile of data.makers ?? []) {
    profile.pontos = (profile.pontos ?? []).filter((p) => ['casa', 'outro'].includes(p.tipo));
    const seed = MAKERS.find((m) => m.name === profile.name);
    for (const p of seed?.pontos ?? []) {
      if (!profile.pontos.some((x) => x.id === p.id)) profile.pontos.push({ ...p });
    }
  }
  return data;
}

/** Acessos de produtora criados antes do código de convite continuam valendo. */
function migrateMakerAccess(data) {
  for (const m of data.makerAccounts ?? []) {
    if (m.ativadaEm === undefined && !m.convite) m.ativadaEm = m.criadoEm ?? new Date().toISOString();
  }
  return data;
}

export function createDb(file) {
  const path = file ? resolve(file) : null;
  let data;

  if (path && existsSync(path)) {
    const saved = migrateMakerAccess(migrate(JSON.parse(readFileSync(path, 'utf8'))));
    data = { ...empty(), ...saved };
  } else {
    data = empty();
  }

  function save() {
    if (!path) return; // sem arquivo: só em memória (usado nos testes)
    mkdirSync(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    // 0o600: só o dono do processo lê (tem hashes de senha, e-mails e endereços). No Windows é ignorado.
    writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
    renameSync(tmp, path);
  }

  save();
  return { data, save };
}
