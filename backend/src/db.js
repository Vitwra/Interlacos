// Banco simples em arquivo JSON. Bom para o protótipo; troque por um banco
// de verdade (SQLite, PostgreSQL…) quando o projeto crescer.
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { PRODUCTS, MAKERS } from './data/seed.js';

const empty = () => ({ users: [], sessions: [], orders: [], products: structuredClone(PRODUCTS), makerAccounts: [], coupons: [],
  makers: structuredClone(MAKERS) }); // makers: perfil de entrega/retirada de cada produtora

export function createDb(file) {
  const path = file ? resolve(file) : null;
  let data;

  if (path && existsSync(path)) {
    data = { ...empty(), ...JSON.parse(readFileSync(path, 'utf8')) };
  } else {
    data = empty();
  }

  function save() {
    if (!path) return; // sem arquivo: só em memória (usado nos testes)
    mkdirSync(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, JSON.stringify(data, null, 2));
    renameSync(tmp, path);
  }

  save();
  return { data, save };
}
