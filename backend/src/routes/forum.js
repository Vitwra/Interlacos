// Fórum da comunidade: tópicos e comentários. Ler é aberto; escrever pede login.
// Remover é lógico (removido = true): a conversa continua fazendo sentido.
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import { requireAuth, currentUser } from '../auth.js';
import { createLimiter, displayName, roleOf } from '../limits.js';
import { normalizeText } from './produtos.js';

export const FORUM_CATEGORIES = {
  duvidas: 'Dúvidas e ajuda',
  experiencias: 'Experiências de compra',
  receitas: 'Receitas e técnicas',
  produtoras: 'Para produtoras',
  geral: 'Conversa geral',
};

const text = (value, label, min, max) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min) throw new HttpError(400, `Escreva ${label} (pelo menos ${min} letras).`);
  if (v.length > max) throw new HttpError(400, `${label[0].toUpperCase()}${label.slice(1)} pode ter até ${max} letras.`);
  return v;
};

export default function forumRouter(db) {
  const router = Router();
  const auth = requireAuth(db);
  const topicLimit = createLimiter({ max: 5, windowMs: 60 * 60 * 1000, message: 'Você criou muitos tópicos na última hora. Espere um pouco.' });
  const commentLimit = createLimiter({ max: 30, windowMs: 60 * 60 * 1000, message: 'Muitos comentários seguidos. Espere um pouco.' });

  const canRemove = (user, item) => !!user && (item.autorId === user.id || db.isAdmin(user.email));
  const author = (item) => {
    const user = item.autorId ? db.data.users.find((u) => u.id === item.autorId) : null;
    // autores de exemplo (sem conta) guardam o nome e o papel
    return user ? { nome: displayName(db, user), papel: roleOf(db, user) } : { nome: item.autorNome ?? 'Conta excluída', papel: item.autorPapel ?? 'cliente' };
  };
  const lastActivity = (t) => t.comentarios.filter((c) => !c.removido).at(-1)?.createdAt ?? t.createdAt;

  const summary = (t, user) => ({
    id: t.id, titulo: t.titulo, categoria: t.categoria, categoriaLabel: FORUM_CATEGORIES[t.categoria],
    produtora: t.produtora ?? null, autor: author(t), createdAt: t.createdAt,
    resumo: t.corpo.slice(0, 180), respostas: t.comentarios.filter((c) => !c.removido).length,
    ultimaAtividade: lastActivity(t), podeRemover: canRemove(user, t),
  });

  const find = (req) => {
    const t = db.data.topics.find((x) => x.id === req.params.id && !x.removido);
    if (!t) throw new HttpError(404, 'Tópico não encontrado.');
    return t;
  };

  // GET /api/forum/categorias
  router.get('/categorias', (_req, res) => res.json(Object.entries(FORUM_CATEGORIES).map(([id, label]) => ({ id, label }))));

  // GET /api/forum/topicos?categoria=&q=&produtora=
  router.get('/topicos', (req, res) => {
    const user = currentUser(db, req);
    const q = normalizeText(String(req.query.q ?? '').trim());
    const list = db.data.topics
      .filter((t) => !t.removido)
      .filter((t) => !req.query.categoria || t.categoria === req.query.categoria)
      .filter((t) => !req.query.produtora || t.produtora === req.query.produtora)
      .filter((t) => !q || normalizeText(`${t.titulo} ${t.corpo}`).includes(q))
      .sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)));
    res.json(list.map((t) => summary(t, user)));
  });

  router.get('/topicos/:id', (req, res) => {
    const user = currentUser(db, req);
    const t = find(req);
    res.json({
      ...summary(t, user),
      corpo: t.corpo,
      comentarios: t.comentarios.map((c) => (c.removido
        ? { id: c.id, removido: true, createdAt: c.createdAt }
        : { id: c.id, corpo: c.corpo, autor: author(c), createdAt: c.createdAt, podeRemover: canRemove(user, c) })),
    });
  });

  // POST /api/forum/topicos { titulo, corpo, categoria, produtora? }
  router.post('/topicos', auth, (req, res) => {
    topicLimit.check(req.user.id);
    const { categoria, produtora } = req.body ?? {};
    if (!FORUM_CATEGORIES[categoria]) throw new HttpError(400, 'Escolha um assunto.');
    if (produtora && !db.data.makers.some((m) => m.name === produtora)) throw new HttpError(400, 'Produtora não encontrada.');
    const topic = {
      id: `tp-${randomUUID().slice(0, 8)}`,
      titulo: text(req.body?.titulo, 'o título', 5, 150),
      corpo: text(req.body?.corpo, 'o texto', 10, 5000),
      categoria, produtora: produtora || null,
      autorId: req.user.id, createdAt: new Date().toISOString(), removido: false, comentarios: [],
    };
    db.data.topics.push(topic);
    topicLimit.hit(req.user.id);
    db.save();
    res.status(201).json(summary(topic, req.user));
  });

  router.post('/topicos/:id/comentarios', auth, (req, res) => {
    commentLimit.check(req.user.id);
    const t = find(req);
    const comment = { id: randomUUID(), autorId: req.user.id, corpo: text(req.body?.corpo, 'o comentário', 2, 1000), createdAt: new Date().toISOString(), removido: false };
    t.comentarios.push(comment);
    commentLimit.hit(req.user.id);
    db.save();
    res.status(201).json({ id: comment.id, corpo: comment.corpo, autor: author(comment), createdAt: comment.createdAt, podeRemover: true });
  });

  // Remover: quem escreveu ou a administração (moderação)
  router.delete('/topicos/:id', auth, (req, res) => {
    const t = find(req);
    if (!canRemove(req.user, t)) throw new HttpError(403, 'Só quem escreveu ou a administração pode remover.');
    Object.assign(t, { removido: true, removidoPor: req.user.id, removidoEm: new Date().toISOString() });
    db.save();
    res.status(204).end();
  });

  router.delete('/topicos/:id/comentarios/:cid', auth, (req, res) => {
    const c = find(req).comentarios.find((x) => x.id === req.params.cid && !x.removido);
    if (!c) throw new HttpError(404, 'Comentário não encontrado.');
    if (!canRemove(req.user, c)) throw new HttpError(403, 'Só quem escreveu ou a administração pode remover.');
    Object.assign(c, { removido: true, removidoPor: req.user.id, removidoEm: new Date().toISOString() });
    db.save();
    res.status(204).end();
  });

  return router;
}
