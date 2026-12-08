// Recuperação de senha assistida pela equipe (RF03, enquanto o site não envia e-mail).
//
// 1. Quem esqueceu pede ajuda sem estar logado (e-mail e, se quiser, um telefone para contato).
//    A resposta é sempre a mesma: ninguém descobre por aqui se um e-mail tem conta.
// 2. A equipe confirma a identidade (ligando para o telefone da conta) e gera um código de uso único,
//    que vale 24 horas. Quando houver envio de e-mail, é este código que vai no e-mail.
// 3. A pessoa digita e-mail, código e a senha nova. Todas as sessões abertas dela são encerradas.
import { randomInt, randomUUID } from 'node:crypto';
import { HttpError } from './errors.js';
import { sha256, hashPassword, endUserSessions, MIN_PASSWORD, MAX_PASSWORD } from './auth.js';
import { readText } from './validate.js';

const CODE_HOURS = 24;
const MAX_OPEN = 200; // pedidos em aberto guardados (o resto é descartado, do mais antigo)

const normalize = (code) => (typeof code === 'string' ? code.replace(/\D/g, '') : '');

/** Registra o pedido de ajuda, só se o e-mail tiver conta. Não devolve nada que revele isso. */
export function requestReset(db, email, contato) {
  const user = db.data.users.find((u) => u.email === email);
  if (!user) return;
  const list = (db.data.passwordResets ??= []);
  const open = list.find((r) => r.userId === user.id && r.status !== 'concluido');
  const now = new Date().toISOString();
  if (open) Object.assign(open, { contato: contato || open.contato, em: now }); // pediu de novo: atualiza
  else list.push({ id: randomUUID(), userId: user.id, contato, em: now, status: 'aberto' });
  if (list.length > MAX_OPEN) list.splice(0, list.length - MAX_OPEN);
}

/** Pedidos para a equipe ver, com o telefone da conta para confirmar a identidade. */
export function listResets(db) {
  return (db.data.passwordResets ?? [])
    .filter((r) => r.status !== 'concluido')
    .map((r) => {
      const user = db.data.users.find((u) => u.id === r.userId);
      return user && { id: r.id, nome: user.name, email: user.email, telefoneConta: user.phone, contato: r.contato, em: r.em, status: r.status };
    })
    .filter(Boolean)
    .sort((a, b) => b.em.localeCompare(a.em));
}

/** A equipe gera o código (8 números) depois de confirmar quem é. Só o hash fica salvo. */
export function issueResetCode(db, requestId, now = Date.now()) {
  const request = (db.data.passwordResets ?? []).find((r) => r.id === requestId && r.status !== 'concluido');
  const user = request && db.data.users.find((u) => u.id === request.userId);
  if (!user) throw new HttpError(404, 'Pedido não encontrado.');
  const codigo = String(randomInt(0, 1e8)).padStart(8, '0');
  user.passwordReset = { hash: sha256(codigo), expiraEm: now + CODE_HOURS * 3600e3 };
  request.status = 'codigo_gerado';
  return { codigo: `${codigo.slice(0, 4)} ${codigo.slice(4)}`, email: user.email };
}

/** Troca a senha com o código. Uso único; encerra todas as sessões da pessoa. */
export function resetPassword(db, email, code, senha, now = Date.now()) {
  if (typeof senha !== 'string' || senha.length < MIN_PASSWORD) throw new HttpError(400, `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
  if (senha.length > MAX_PASSWORD) throw new HttpError(400, `A senha pode ter até ${MAX_PASSWORD} caracteres.`);
  const user = db.data.users.find((u) => u.email === email);
  const reset = user?.passwordReset;
  if (!reset || reset.expiraEm < now || reset.hash !== sha256(normalize(code))) {
    throw new HttpError(400, 'Código inválido ou vencido. Peça um novo à equipe.');
  }
  user.passwordHash = hashPassword(senha);
  delete user.passwordReset;
  endUserSessions(db, user.id); // quem estava usando a conta com a senha antiga sai
  for (const r of db.data.passwordResets ?? []) if (r.userId === user.id) r.status = 'concluido';
}

/** Contato opcional que a pessoa deixa ao pedir ajuda (telefone ou outro jeito de achá-la). */
export const readContact = (value) => readText(value, 'o contato', { max: 80 });
