import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Doodle from '../components/Doodle';
import { api } from '../api';
import { formatBRL } from '../data/products';
import './Perfil.css';
import './Impacto.css';

const RECEBIMENTO = [
  { id: 'feira', label: 'Retirada em feiras e encontros' },
  { id: 'retirada', label: 'Retirada na casa ou ponto da produtora' },
  { id: 'entrega', label: 'Entrega feita pela própria produtora' },
];

const ASPECTOS = {
  produto: 'Qualidade do produto',
  descricao: 'Igual à descrição e à foto',
  atendimento: 'Atendimento e combinação',
  recebimento: 'Entrega ou retirada',
};

const pct = (part, total) => (total ? Math.round((part / total) * 100) : 0);
const num = (n) => n.toLocaleString('pt-BR');

function Stat({ value, label, note }) {
  return (
    <div className="card impact-stat">
      <p className="impact-value">{value}</p>
      <p className="impact-label">{label}</p>
      {note && <p className="muted small">{note}</p>}
    </div>
  );
}

/** Barra horizontal de uma série só: rótulo, barra e número sempre visíveis (não depende da cor). */
function Bars({ rows, total, unit, format = num }) {
  return (
    <ul className="impact-bars">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${format(r.value)} ${unit} (${pct(r.value, total)}%)`}>
          <span className="impact-bar-label">{r.label}</span>
          <span className="impact-bar-track" aria-hidden="true">
            <span className="impact-bar-fill" style={{ width: `${pct(r.value, total)}%` }} />
          </span>
          <span className="impact-bar-value">{pct(r.value, total)}% <span className="muted">({format(r.value)})</span></span>
        </li>
      ))}
    </ul>
  );
}

export default function Impacto() {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });

  useEffect(() => {
    api('/impacto')
      .then((data) => setState({ status: 'ready', data, error: '' }))
      .catch((err) => setState({ status: 'error', data: null, error: err.message }));
  }, []);

  const d = state.data;
  const totalRecebimento = d ? d.recebimento.feira + d.recebimento.retirada + d.recebimento.entrega : 0;
  const totalVendido = d ? d.economia.valorArtesanato + d.economia.valorRoca : 0;

  return (
    <>
      <Header />
      <main className="container profile impact">
        <section className="greeting impact-greeting">
          <div className="greeting-text">
            <p className="kicker">Impacto na comunidade</p>
            <h1>O que a Interlaços já fez por quem produz aqui</h1>
            <p className="muted">
              Números calculados agora, a partir dos pedidos, feiras, avaliações e conversas registrados no sistema.
              Nenhum dado pessoal aparece nesta página.
            </p>
          </div>
          <Doodle kind="cow" size={120} className="greeting-cow" />
        </section>

        {state.status === 'loading' && <p className="muted" role="status" style={{ marginTop: 24 }}>Calculando…</p>}
        {state.status === 'error' && <p className="form-error" role="alert" style={{ marginTop: 24 }}>{state.error}</p>}

        {d && (
          <>
            <section className="impact-section" aria-labelledby="imp-renda">
              <h2 id="imp-renda">Renda que fica com quem produz</h2>
              <p className="muted">O cliente paga direto à produtora, na retirada ou na entrega. O site não cobra comissão nem taxa.</p>
              <div className="impact-grid">
                <Stat value={formatBRL(d.economia.valorProdutoras)} label="pagos direto às produtoras" note="em pedidos já entregues pelo site" />
                <Stat value="0%" label="de comissão" note="todo o valor fica com quem fez" />
                <Stat value={formatBRL(d.economia.vendasFeira.valor)} label="vendidos nas feiras" note={`${num(d.economia.vendasFeira.unidades)} unidades que sobraram da reserva do site`} />
                <Stat value={num(d.alcance.produtorasVenderam)} label={`de ${num(d.alcance.produtorasAtivas)} produtoras já venderam`} note={`${num(d.alcance.produtosAVenda)} produtos à venda hoje`} />
              </div>
              {totalVendido > 0 && (
                <div className="card impact-panel">
                  <h3>Para onde foi o dinheiro</h3>
                  <Bars
                    unit=""
                    format={formatBRL}
                    total={totalVendido}
                    rows={[
                      { label: 'Artesanato (crochê, tricô, fios)', value: Math.round(d.economia.valorArtesanato) },
                      { label: 'Agricultura familiar (queijos, quitandas, hortaliças)', value: Math.round(d.economia.valorRoca) },
                    ]}
                  />
                </div>
              )}
            </section>

            <section className="impact-section" aria-labelledby="imp-alcance">
              <h2 id="imp-alcance">Gente atendida e feiras fortalecidas</h2>
              <p className="muted">A compra on-line leva o cliente de volta à feira: a maior parte das encomendas é retirada pessoalmente.</p>
              <div className="impact-grid">
                <Stat value={num(d.alcance.clientesAtendidos)} label="clientes atendidos" note={`${num(d.alcance.itensEntregues)} itens entregues`} />
                <Stat value={num(d.alcance.pedidosVariasProdutoras)} label="pedidos com mais de uma produtora" note={`de ${num(d.alcance.pedidos)} pedidos: um carrinho só, cada uma recebe a sua parte`} />
                <Stat value={num(d.feiras.realizadas)} label="feiras e encontros já realizados" note={`${num(d.feiras.proximas)} marcados na agenda`} />
                <Stat value={d.alcance.cidades.length ? num(d.alcance.cidades.length) : '—'} label={d.alcance.cidades.length === 1 ? 'cidade com entregas' : 'cidades com entregas'} note={d.alcance.cidades.join(', ')} />
              </div>
              {totalRecebimento > 0 && (
                <div className="card impact-panel">
                  <h3>Como os clientes receberam</h3>
                  <Bars unit="entregas" total={totalRecebimento} rows={RECEBIMENTO.map((r) => ({ label: r.label, value: d.recebimento[r.id] }))} />
                </div>
              )}
            </section>

            <section className="impact-section" aria-labelledby="imp-voz">
              <h2 id="imp-voz">Clientes satisfeitos e produtoras ouvidas</h2>
              <p className="muted">Depois de cada entrega o cliente avalia. A média é pública; o recado vai só para a produtora melhorar.</p>
              <div className="impact-grid">
                <Stat value={d.satisfacao.media ? `${d.satisfacao.media.toLocaleString('pt-BR')} ★` : '—'} label="nota média" note={`${num(d.satisfacao.total)} avaliações`} />
                <Stat value={d.satisfacao.nps ?? '—'} label="índice de recomendação (NPS)" note="de −100 a 100; acima de 50 é excelente" />
                <Stat value={num(d.atendimento.resolvidos)} label="chamados resolvidos" note={`de ${num(d.atendimento.chamados)}; em ${num(d.atendimento.comProdutora)} a produtora conversou direto com o cliente`} />
              </div>
              {d.satisfacao.aspectos && (
                <div className="card impact-panel">
                  <h3>Média por aspecto (de 1 a 5)</h3>
                  <ul className="impact-bars">
                    {Object.entries(ASPECTOS).map(([k, label]) => (
                      <li key={k}>
                        <span className="impact-bar-label">{label}</span>
                        <span className="impact-bar-track" aria-hidden="true"><span className="impact-bar-fill" style={{ width: `${(d.satisfacao.aspectos[k] / 5) * 100}%` }} /></span>
                        <span className="impact-bar-value">{d.satisfacao.aspectos[k].toLocaleString('pt-BR')}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="impact-section" aria-labelledby="imp-comunidade">
              <h2 id="imp-comunidade">Uma comunidade que troca saberes</h2>
              <p className="muted">No fórum, produtoras trocam dicas entre si e clientes contam suas experiências, pedem receitas e tiram dúvidas.</p>
              <div className="impact-grid">
                <Stat value={num(d.comunidade.participantes)} label="pessoas conversando no fórum" />
                <Stat value={num(d.comunidade.topicos)} label="tópicos" note={`${num(d.comunidade.comentarios)} respostas`} />
                <Stat value={num(d.comunidade.trocaEntreProdutoras)} label="conversas entre produtoras" note="preço justo, feiras, embalagem, divulgação" />
              </div>
              {d.depoimentos.length > 0 && (
                <div className="impact-quotes">
                  {d.depoimentos.map((q) => (
                    <Link key={q.id} to={`/forum/${q.id}`} className="card impact-quote">
                      <p className="impact-quote-title">“{q.titulo}”</p>
                      <p className="muted">{q.texto}{q.texto.length >= 260 ? '…' : ''}</p>
                      <p className="small"><b>{q.autor}</b>{q.produtora ? ` sobre ${q.produtora}` : ''}</p>
                    </Link>
                  ))}
                </div>
              )}
              <div className="impact-cta">
                <Link to="/forum" className="btn btn-accent">Ver o fórum</Link>
                <Link to="/feiras" className="btn btn-ghost">Agenda de feiras</Link>
              </div>
            </section>

            <section className="impact-section" aria-labelledby="imp-limites">
              <h2 id="imp-limites">Limitações e próximos passos</h2>
              <div className="card impact-panel">
                <ul className="impact-list">
                  <li>Pagamento só presencial: Pix pelo site fica para uma próxima versão.</li>
                  <li>Avisos de pedido e recuperação de senha por e-mail ainda não existem.</li>
                  <li>Perfil público da produtora com foto, história e WhatsApp está planejado.</li>
                  <li>Migrar o protótipo para PostgreSQL e publicar em hospedagem com HTTPS.</li>
                </ul>
              </div>
            </section>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
