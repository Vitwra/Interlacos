// Público: catálogo, categorias e produtoras.
import { Router } from 'express';
import { CATEGORIES } from '../data/seed.js';
import { allMakers, publicMaker } from '../makers.js';
import { reviewsOf, reviewSummary } from '../reviews.js';
import { HttpError } from '../errors.js';
import { normalizeText } from '../validate.js';
import { toPublicProduct } from '../products.js';



export default function produtosRouter(db) {
  const router = Router();

  // GET /api/produtoras → como cada produtora entrega e onde dá para retirar
  router.get('/produtoras', (_req, res) => {
    // avaliação pública: só a média e o total (os recados ficam com a produtora)
    res.json(allMakers(db).map((m) => {
      const { total, media } = reviewSummary(reviewsOf(db, m.name));
      return { ...publicMaker(m), avaliacao: { total, media } };
    }));
  });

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
      const q = normalizeText(busca.trim());
      list = list.filter((p) => normalizeText(`${p.name} ${p.desc} ${p.maker}`).includes(q));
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
