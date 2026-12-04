import { Router } from 'express';
import { CATEGORIES, MAKERS } from '../data/seed.js';
import { HttpError } from '../errors.js';

const craftIds = CATEGORIES.filter((c) => c.craft).map((c) => c.id);
const noteOf = (maker) => MAKERS.find((m) => m.name === maker)?.note ?? null;

/** Formato que o front-end usa (mesmo de src/data/products.js). */
export const toPublicProduct = (p) => ({
  ...p,
  tag: craftIds.includes(p.category) ? 'Feito à mão' : 'Da roça',
  makerNote: noteOf(p.maker),
});

const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default function produtosRouter(db) {
  const router = Router();

  router.get('/categorias', (_req, res) => {
    res.json(CATEGORIES.map(({ id, label }) => ({ id, label })));
  });

  // GET /api/produtos?categoria=laticinios&busca=queijo
  router.get('/produtos', (req, res) => {
    const { categoria, busca } = req.query;
    let list = db.data.products.filter((p) => p.active !== false); // pausados não aparecem

    if (categoria && categoria !== 'todos') {
      if (!CATEGORIES.some((c) => c.id === categoria)) throw new HttpError(400, 'Categoria desconhecida.');
      list = list.filter((p) => p.category === categoria);
    }
    if (typeof busca === 'string' && busca.trim()) {
      const q = normalize(busca.trim());
      list = list.filter((p) => normalize(`${p.name} ${p.desc} ${p.maker}`).includes(q));
    }
    res.json(list.map(toPublicProduct));
  });

  router.get('/produtos/:id', (req, res) => {
    const product = db.data.products.find((p) => p.id === req.params.id && p.active !== false);
    if (!product) throw new HttpError(404, 'Produto não encontrado.');
    res.json(toPublicProduct(product));
  });

  return router;
}
