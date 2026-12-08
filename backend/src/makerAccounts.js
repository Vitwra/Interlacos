// Acesso de produtora pelo site, com código de convite.
//
// O problema: o site não confirma e-mail. Se a administração liberasse um e-mail, quem criasse a conta
// primeiro com ele viraria a produtora. Agora a administração gera um código de uso único, entrega à
// produtora pessoalmente (ou por telefone) e o acesso só vale quando a dona da conta digita o código.
import { randomInt } from 'node:crypto';
import { HttpError } from './errors.js';
import { sha256 } from './auth.js';
import { ensureMakerStatus } from './orders.js';

const INVITE_DAYS = 14;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem 0/O, 1/I/L: fácil de ditar e digitar
const normalizeCode = (code) => (typeof code === 'string' ? code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

/** Código novo no formato ABCD-EFGH (31^8 ≈ 850 bilhões de combinações). */
function newCode() {
  const chars = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** O acesso já foi ativado com o código? */
export const isActive = (account) => !!account.ativadaEm;

/** Situação para a administração: 'ativa', 'aguardando' (código válido) ou 'expirado'. */
export function accessStatus(account, now = Date.now()) {
  if (isActive(account)) return 'ativa';
  return account.convite && account.convite.expiraEm > now ? 'aguardando' : 'expirado';
}

/**
 * Gera (ou troca) o código de convite. Só o hash fica salvo; o código volta uma vez, para a
 * administração entregar à produtora.
 */
export function issueInvite(account, now = Date.now()) {
  if (isActive(account)) throw new HttpError(409, 'Essa produtora já ativou o acesso.');
  const codigo = newCode();
  account.convite = { hash: sha256(normalizeCode(codigo)), expiraEm: now + INVITE_DAYS * 24 * 60 * 60 * 1000 };
  return codigo;
}

/**
 * Tira o acesso de produtora (pelo site) de um e-mail: a administração tirando, ou a própria produtora
 * excluindo a conta. Se ninguém mais atende pela produção, os produtos saem da loja (pausados, não apagados).
 * Pedidos em andamento precisam ser concluídos ou cancelados antes.
 * @returns {boolean} se havia acesso para tirar
 */
export function revokeMakerAccess(db, email) {
  const account = db.data.makerAccounts.find((m) => m.email === email);
  if (!account) return false;
  // outra conta (do site ou do .env) ainda atende a mesma produção?
  const stillHasAccess = db.data.makerAccounts.some((m) => m !== account && m.maker === account.maker && isActive(m))
    || Object.values(db.envMakers).includes(account.maker);
  const open = !stillHasAccess && isActive(account) && db.data.orders.some((o) => {
    const st = ensureMakerStatus(o).makerStatus[account.maker];
    return st >= 1 && st <= 3;
  });
  if (open) throw new HttpError(409, `${account.maker} tem pedidos em andamento. É preciso concluir ou cancelar antes.`);
  db.data.makerAccounts = db.data.makerAccounts.filter((m) => m !== account);
  if (!stillHasAccess) db.data.products.filter((p) => p.maker === account.maker).forEach((p) => { p.active = false; });
  return true;
}

/** A dona da conta (mesmo e-mail) digita o código: o acesso de produtora passa a valer. */
export function claimInvite(db, user, code, now = Date.now()) {
  const account = db.data.makerAccounts.find((m) => m.email === user.email && !isActive(m));
  const valid = account?.convite && account.convite.expiraEm > now && account.convite.hash === sha256(normalizeCode(code));
  if (!valid) throw new HttpError(400, 'Código inválido ou vencido. Peça um novo à equipe Interlaços.');
  account.ativadaEm = new Date(now).toISOString();
  delete account.convite; // uso único
  return account;
}
