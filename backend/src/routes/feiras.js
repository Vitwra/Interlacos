// Agenda de feiras e eventos: pública para ver; administração e produtoras cadastram.
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import { requireAuth, currentUser } from '../auth.js';
import { readFair, upcomingFairs, fairSnapshot, acceptsOrders } from '../fairs.js';
import { ensureMakerStatus } from '../orders.js';

export default function feirasRouter(db) {
  const router = Router();
  const auth = requireAuth(db);

  // Quem pode mexer: administração, ou a produtora que cadastrou.
  const canEdit = (user, fair) => !!user && (db.isAdmin(user.email)
    || (fair.criadaPor?.tipo === 'produtora' && fair.criadaPor.nome === db.makerOf(user.email)));

  const toPublic = (fair, user) => {
    const { criadaPor, ...rest } = fair;
    return { ...rest, criadaPor: criadaPor?.nome ?? null, podeEditar: canEdit(user, fair), aceitaPedidos: acceptsOrders(fair) };
  };

  // GET /api/feiras → próximas (com ?anteriores=1, também as que já passaram)
  router.get('/', (req, res) => {
    const user = currentUser(db, req); // opcional: só para saber o que a pessoa pode editar
    res.json(upcomingFairs(db, { includePast: req.query.anteriores === '1' }).map((f) => toPublic(f, user)));
  });

  router.post('/', auth, (req, res) => {
    const maker = db.makerOf(req.user.email);
    const admin = db.isAdmin(req.user.email);
    if (!maker && !admin) throw new HttpError(403, 'Só produtoras e a administração cadastram feiras.');
    const fair = {
      id: `fe-${randomUUID().slice(0, 8)}`,
      ...readFair(req.body, { isNew: true }),
      produtoras: maker ? [maker] : [], // quem cadastra já participa
      criadaPor: admin ? { tipo: 'admin', nome: 'Interlaços' } : { tipo: 'produtora', nome: maker },
    };
    db.data.fairs.push(fair);
    db.save();
    res.status(201).json(toPublic(fair, req.user));
  });

  const find = (req) => {
    const fair = db.data.fairs.find((f) => f.id === req.params.id);
    if (!fair) throw new HttpError(404, 'Feira não encontrada.');
    return fair;
  };

  /** Partes de pedido em andamento que vão ser retiradas nesta feira (de uma produtora, se informada). */
  const pendingPickups = (fair, maker = null) => db.data.orders.flatMap((o) => {
    ensureMakerStatus(o);
    return Object.entries(o.fulfillment ?? {})
      .filter(([m, f]) => f.tipo === 'feira' && f.feira?.id === fair.id && (!maker || m === maker)
        && o.makerStatus[m] >= 1 && o.makerStatus[m] <= 3)
      .map(([m]) => ({ order: o, maker: m }));
  });

  router.put('/:id', auth, (req, res) => {
    const fair = find(req);
    if (!canEdit(req.user, fair)) throw new HttpError(403, 'Só quem cadastrou (ou a administração) pode editar.');
    Object.assign(fair, readFair(req.body, { isNew: false }));
    // pedidos em andamento passam a mostrar a data, o horário e o endereço novos
    for (const { order, maker } of pendingPickups(fair)) order.fulfillment[maker].feira = fairSnapshot(fair);
    db.save();
    res.json(toPublic(fair, req.user));
  });

  router.delete('/:id', auth, (req, res) => {
    const fair = find(req);
    if (!canEdit(req.user, fair)) throw new HttpError(403, 'Só quem cadastrou (ou a administração) pode apagar.');
    const pending = pendingPickups(fair);
    if (pending.length) throw new HttpError(409, `Há ${pending.length === 1 ? '1 pedido' : `${pending.length} pedidos`} para retirar nesta feira. Entregue ou combine outro local antes de apagar.`);
    db.data.fairs = db.data.fairs.filter((f) => f !== fair);
    db.save();
    res.status(204).end(); // pedidos guardam uma cópia da feira escolhida
  });

  // POST /api/feiras/:id/participar { vou: true | false } → só produtoras
  router.post('/:id/participar', auth, (req, res) => {
    const maker = db.makerOf(req.user.email);
    if (!maker) throw new HttpError(403, 'Só produtoras participam de feiras.');
    const fair = find(req);
    if (typeof req.body?.vou !== 'boolean') throw new HttpError(400, 'Diga se vai ou não.');
    if (!req.body.vou) {
      const pending = pendingPickups(fair, maker);
      if (pending.length) throw new HttpError(409, `Você tem ${pending.length === 1 ? '1 pedido' : `${pending.length} pedidos`} para entregar nesta feira. Entregue ou cancele antes de desmarcar.`);
    }
    fair.produtoras = fair.produtoras.filter((m) => m !== maker);
    if (req.body.vou) fair.produtoras.push(maker);
    db.save();
    res.json(toPublic(fair, req.user));
  });

  return router;
}
