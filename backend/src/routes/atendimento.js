// Atendimento: dúvidas, reclamações e sugestões, com conversa e andamento.
// Quem vê um chamado: quem abriu, a administração e as produtoras do pedido citado.
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';
import { createLimiter, displayName } from '../limits.js';

export const TICKET_TYPES = { duvida: 'Dúvida', reclamacao: 'Reclamação', sugestao: 'Sugestão' };
export const TICKET_STATUS = { aberto: 'Aberto', em_analise: 'Em análise', resolvido: 'Resolvido' };

const text = (value, label, min, max) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min) throw new HttpError(400, `Escreva ${label} (pelo menos ${min} letras).`);
  if (v.length > max) throw new HttpError(400, `${label[0].toUpperCase()}${label.slice(1)} pode ter até ${max} letras.`);
  return v;
};

export default function atendimentoRouter(db) {
  const router = Router();
  router.use(requireAuth(db));
  const perDay = createLimiter({ max: 10, windowMs: 24 * 60 * 60 * 1000, message: 'Você abriu muitos chamados hoje. Responda nos que já estão abertos.' });
  const perHour = createLimiter({ max: 40, windowMs: 60 * 60 * 1000, message: 'Muitas mensagens seguidas. Espere um pouco.' });

  // relação de quem pede com o chamado: dono · equipe · produtora · null (não vê)
  const relation = (user, t) => {
    if (t.userId === user.id) return 'dono';
    if (db.isAdmin(user.email)) return 'equipe';
    const maker = db.makerOf(user.email);
    if (maker && t.produtoras.includes(maker)) return 'produtora';
    return null;
  };

  const summary = (t, user) => ({
    code: t.code, tipo: t.tipo, tipoLabel: TICKET_TYPES[t.tipo], assunto: t.assunto, pedido: t.pedido,
    produtoras: t.produtoras, status: t.status, statusLabel: TICKET_STATUS[t.status],
    createdAt: t.createdAt, updatedAt: t.updatedAt, mensagens: t.mensagens.length,
    ultima: t.mensagens.at(-1)?.autor.tipo ?? null, // quem falou por último
    relacao: relation(user, t),
  });

  const full = (t, user) => {
    const rel = relation(user, t);
    const owner = db.data.users.find((u) => u.id === t.userId);
    return {
      ...summary(t, user),
      // e-mail de quem abriu: só para a equipe
      autor: { nome: owner?.name ?? 'Conta excluída', ...(rel === 'equipe' && owner ? { email: owner.email } : {}) },
      mensagens: t.mensagens.map(({ userId, ...m }) => ({ ...m, minha: userId === user.id })),
    };
  };

  const find = (req) => {
    const t = db.data.tickets.find((x) => x.code === req.params.code);
    if (!t || !relation(req.user, t)) throw new HttpError(404, 'Chamado não encontrado.');
    return t;
  };

  const authorOf = (user, t) => {
    const rel = relation(user, t);
    return { tipo: rel === 'dono' ? (db.makerOf(user.email) ? 'produtora' : 'cliente') : rel, nome: displayName(db, user) };
  };

  // GET /api/atendimentos → os meus e os que citam minha produção; ?todos=1 (equipe) → todos
  router.get('/', (req, res) => {
    const all = req.query.todos === '1' && db.isAdmin(req.user.email);
    const list = db.data.tickets
      .filter((t) => all || relation(req.user, t) === 'dono' || relation(req.user, t) === 'produtora')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json(list.map((t) => summary(t, req.user)));
  });

  // POST /api/atendimentos { tipo, assunto, mensagem, pedido?, produtora? }
  router.post('/', (req, res) => {
    perDay.check(req.user.id);
    const { tipo, pedido, produtora } = req.body ?? {};
    if (!TICKET_TYPES[tipo]) throw new HttpError(400, 'Escolha: dúvida, reclamação ou sugestão.');
    const assunto = text(req.body?.assunto, 'o assunto', 3, 100);
    const mensagem = text(req.body?.mensagem, 'a mensagem', 10, 2000);

    let produtoras = [];
    if (pedido) {
      const myMaker = db.makerOf(req.user.email);
      const order = db.data.orders.find((o) => o.code === pedido
        && (o.userId === req.user.id || (myMaker && o.items.some((i) => i.maker === myMaker))));
      if (!order) throw new HttpError(400, 'Pedido não encontrado na sua conta.');
      const makers = [...new Set(order.items.map((i) => i.maker))].filter((m) => m !== myMaker);
      if (produtora && !makers.includes(produtora)) throw new HttpError(400, 'Essa produtora não está no pedido.');
      // cliente falando de um pedido: a produtora citada (ou todas do pedido) acompanha
      if (order.userId === req.user.id) produtoras = produtora ? [produtora] : makers;
    }

    const now = new Date().toISOString();
    const ticket = {
      code: `AT-${1001 + db.data.tickets.length}`,
      id: randomUUID(),
      userId: req.user.id,
      tipo, assunto, pedido: pedido || null, produtoras,
      status: 'aberto', createdAt: now, updatedAt: now,
      mensagens: [],
    };
    ticket.mensagens.push({ id: randomUUID(), userId: req.user.id, autor: authorOf(req.user, ticket), texto: mensagem, em: now });
    db.data.tickets.push(ticket);
    perDay.hit(req.user.id);
    db.save();
    res.status(201).json(full(ticket, req.user));
  });

  router.get('/:code', (req, res) => res.json(full(find(req), req.user)));

  // POST /api/atendimentos/:code/mensagens { texto }
  router.post('/:code/mensagens', (req, res) => {
    perHour.check(req.user.id);
    const t = find(req);
    const texto = text(req.body?.texto, 'a mensagem', 2, 2000);
    const autor = authorOf(req.user, t);
    const now = new Date().toISOString();
    t.mensagens.push({ id: randomUUID(), userId: req.user.id, autor, texto, em: now });
    if (relation(req.user, t) === 'dono' && t.status === 'resolvido') t.status = 'aberto'; // voltou a falar: reabre
    if (autor.tipo === 'equipe' && t.status === 'aberto') t.status = 'em_analise';
    t.updatedAt = now;
    perHour.hit(req.user.id);
    db.save();
    res.status(201).json(full(t, req.user));
  });

  // PATCH /api/atendimentos/:code { status } → equipe muda qualquer um; quem abriu pode encerrar ou reabrir
  router.patch('/:code', (req, res) => {
    const t = find(req);
    const { status } = req.body ?? {};
    if (!TICKET_STATUS[status]) throw new HttpError(400, 'Andamento inválido.');
    const rel = relation(req.user, t);
    if (rel !== 'equipe' && !(rel === 'dono' && ['resolvido', 'aberto'].includes(status))) {
      throw new HttpError(403, 'Só a equipe muda o andamento deste chamado.');
    }
    t.status = status;
    t.updatedAt = new Date().toISOString();
    db.save();
    res.json(full(t, req.user));
  });

  return router;
}
