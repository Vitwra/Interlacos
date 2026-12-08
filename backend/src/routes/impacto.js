// Impacto na comunidade: números agregados, calculados dos dados reais do sistema.
// Público e sem dados pessoais (nada de nome de cliente nem quanto cada produtora ganhou).
import { Router } from 'express';
import { ensureMakerStatus, makerShares } from '../orders.js';
import { reviewSummary } from '../reviews.js';
import { upcomingFairs, today } from '../fairs.js';
import { CATEGORIES } from '../data/seed.js';

const round2 = (n) => Math.round(n * 100) / 100;

export function impactOf(db) {
  const craft = new Set(CATEGORIES.filter((c) => c.craft).map((c) => c.id));
  const productById = new Map(db.data.products.map((p) => [p.id, p]));

  let partesEntregues = 0;
  let valorProdutoras = 0;     // o que os clientes pagaram direto às produtoras (partes entregues)
  let itensEntregues = 0;
  let valorArtesanato = 0;
  let valorRoca = 0;
  const clientes = new Set();
  const produtorasVenderam = new Set();
  const recebimento = { feira: 0, retirada: 0, entrega: 0 };
  const pedidosComVariasProdutoras = { total: 0, varias: 0 };

  for (const order of db.data.orders) {
    ensureMakerStatus(order);
    const shares = makerShares(order);
    const makers = Object.keys(shares);
    pedidosComVariasProdutoras.total += 1;
    if (makers.length > 1) pedidosComVariasProdutoras.varias += 1;
    for (const m of makers) {
      if (order.makerStatus[m] !== 4) continue;
      partesEntregues += 1;
      valorProdutoras += shares[m].valor;
      produtorasVenderam.add(m);
      if (order.userId) clientes.add(order.userId);
      const tipo = order.fulfillment?.[m]?.tipo ?? order.delivery;
      if (recebimento[tipo] !== undefined) recebimento[tipo] += 1;
      for (const item of order.items.filter((i) => i.maker === m)) {
        itensEntregues += item.qtd;
        const value = item.price * item.qtd;
        if (craft.has(productById.get(item.id)?.category)) valorArtesanato += value; else valorRoca += value;
      }
    }
  }

  const vendasFeira = db.data.sales.reduce((s, v) => ({ unidades: s.unidades + v.qtd, valor: s.valor + v.qtd * v.preco }), { unidades: 0, valor: 0 });

  const allReviews = db.data.orders.flatMap((o) => Object.values(o.reviews ?? {}));
  const avaliacoes = reviewSummary(allReviews);

  const t = today();
  const fairs = upcomingFairs(db, { includePast: true });
  const feirasRealizadas = fairs.filter((f) => f.data < t).length;
  const proximasFeiras = fairs.filter((f) => f.data >= t).length;

  const topics = db.data.topics.filter((x) => !x.removido);
  const comentarios = topics.reduce((n, x) => n + x.comentarios.filter((c) => !c.removido).length, 0);
  const participantes = new Set(topics.flatMap((x) => [x.autorId ?? x.autorNome, ...x.comentarios.filter((c) => !c.removido).map((c) => c.autorId ?? c.autorNome)]));
  const trocaEntreProdutoras = topics.filter((x) => x.categoria === 'produtoras').length;

  const tickets = db.data.tickets;
  const resolvidos = tickets.filter((x) => x.status === 'resolvido').length;
  const comProdutora = tickets.filter((x) => x.mensagens.some((m) => m.autor.tipo === 'produtora') && x.userId && !db.makerOf(db.data.users.find((u) => u.id === x.userId)?.email ?? '')).length;

  // depoimentos públicos: tópicos de "Experiências de compra" escritos por clientes
  const depoimentos = topics
    .filter((x) => x.categoria === 'experiencias')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3)
    .map((x) => {
      const user = x.autorId ? db.data.users.find((u) => u.id === x.autorId) : null;
      const [first, ...rest] = (user?.name ?? x.autorNome ?? 'Cliente').trim().split(/\s+/);
      return { id: x.id, titulo: x.titulo, texto: x.corpo.slice(0, 260), autor: rest.length ? `${first} ${rest.at(-1)[0]}.` : first, produtora: x.produtora };
    });

  const produtorasAtivas = new Set(db.data.products.filter((p) => p.active !== false).map((p) => p.maker));
  const cidades = new Set(db.data.orders.filter((o) => o.address?.cidade).map((o) => o.address.cidade));

  return {
    economia: {
      valorProdutoras: round2(valorProdutoras),
      comissao: 0, // o site não cobra nada: o valor inteiro fica com quem produz
      valorArtesanato: round2(valorArtesanato),
      valorRoca: round2(valorRoca),
      vendasFeira: { unidades: vendasFeira.unidades, valor: round2(vendasFeira.valor) },
    },
    alcance: {
      produtorasAtivas: produtorasAtivas.size,
      produtorasVenderam: produtorasVenderam.size,
      produtosAVenda: db.data.products.filter((p) => p.active !== false).length,
      clientesAtendidos: clientes.size,
      contas: db.data.users.length,
      partesEntregues,
      itensEntregues,
      cidades: [...cidades].sort(),
      pedidos: pedidosComVariasProdutoras.total,
      pedidosVariasProdutoras: pedidosComVariasProdutoras.varias,
    },
    recebimento, // como os clientes receberam as partes entregues
    feiras: { realizadas: feirasRealizadas, proximas: proximasFeiras },
    satisfacao: { total: avaliacoes.total, media: avaliacoes.media, nps: avaliacoes.nps, aspectos: avaliacoes.aspectos },
    comunidade: { topicos: topics.length, comentarios, participantes: participantes.size, trocaEntreProdutoras },
    atendimento: { chamados: tickets.length, resolvidos, comProdutora },
    depoimentos,
  };
}

export default function impactoRouter(db) {
  const router = Router();
  router.get('/', (_req, res) => res.json(impactOf(db)));
  return router;
}
