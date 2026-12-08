import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Doodle, { DoodleGroup } from '../components/Doodle';
import { YarnDivider, YarnPath } from '../components/Yarn';
import { CATEGORIES, formatBRL } from '../data/products';
import { useProducts } from '../context/ProductsContext';
import ProductArt from '../components/ProductArt';
import './Home.css';

const FEATURED_IDS = ['b1', 'l1', 'q1', 'h1'];

const VALUES = [
  { kind: 'yarn', title: 'Feito à mão', text: 'Peças únicas, produzidas em pequena escala.' },
  { kind: 'cheese', title: 'Direto da roça', text: 'Queijos, quitandas e verduras sem atravessador.' },
  { kind: 'chat', title: 'Comunidade', text: 'Receitas, dicas e encontros para aprender junto.' },
];

const POST_COLORS = ['var(--butter)', 'var(--lilac)', 'var(--sage)'];

const CONTACTS = [
  ['E-mail', 'interlacos@interlacos.com'],
  ['Celular e WhatsApp', '(00) 9 8765-4321'],
  ['Instagram', '@interlacos'],
  ['X (Twitter)', '@interlacos'],
];

const FAQ = [
  ['Como funciona a entrega?', 'No carrinho você escolhe, para cada produtora: buscar no local dela, retirar numa feira na data marcada ou receber em casa, se ela entregar (com taxa paga a ela).'],
  ['Como eu pago?', 'Direto com a produtora, na retirada ou na entrega. O site não cobra nada.'],
  ['Quero vender na Interlaços', 'Abra um chamado na página de Ajuda contando o que você produz. A equipe libera seu acesso de produtora.'],
];

// O desenho principal ocupa x 0–1240; as laterais (-660 a 1900) continuam o fio e aparecem em telas largas.
const HERO_YARN = 'M-700 170 C-620 160 -560 300 -470 290 S-350 140 -250 150 S-130 300 -20 300 '
  + 'C90 300 120 170 230 180 S330 330 450 290 S560 110 650 120 S770 320 880 270 S990 100 1090 140 S1200 300 1260 280 '
  + 'S1360 140 1460 160 S1580 330 1690 290 S1820 150 1940 210';

function HeroScene() {
  return (
    <svg
      className="hero-scene"
      viewBox="-660 0 2560 380"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Um fio de lã passa por um novelo, um queijo, uma vaquinha, um biscoito, um morango, uma cenoura e um pote de doce de leite"
    >
      <ellipse cx="-470" cy="210" rx="160" ry="105" fill="#E8F1E6" />
      <ellipse cx="-170" cy="240" rx="140" ry="95" fill="#FBE6EC" />
      <ellipse cx="1420" cy="220" rx="150" ry="100" fill="#FCEFD9" />
      <ellipse cx="1730" cy="240" rx="160" ry="100" fill="#F3E9FA" />
      <ellipse cx="160" cy="250" rx="150" ry="90" fill="#F3E9FA" />
      <ellipse cx="470" cy="200" rx="170" ry="120" fill="#FCEFD9" />
      <ellipse cx="820" cy="230" rx="170" ry="110" fill="#FBE6EC" />
      <ellipse cx="1110" cy="200" rx="140" ry="110" fill="#E8F1E6" />
      <YarnPath d={HERO_YARN} color="lilac" width={11} twist="2 7" />
      <DoodleGroup kind="yarn" x={40} y={200} scale={1.8} />
      <DoodleGroup kind="cheese" x={190} y={60} scale={1.9} />
      <DoodleGroup kind="cow" x={375} y={150} scale={2.3} />
      <DoodleGroup kind="cookie" x={590} y={20} scale={1.8} />
      <DoodleGroup kind="berry" x={780} y={170} scale={1.9} />
      <DoodleGroup kind="carrot" x={980} y={20} scale={1.9} rotate={-12} />
      <DoodleGroup kind="jar" x={1110} y={190} scale={1.8} />
      <DoodleGroup kind="bread" x={-560} y={190} scale={1.8} />
      <DoodleGroup kind="ring" x={-300} y={40} scale={1.7} />
      <DoodleGroup kind="bag" x={1360} y={30} scale={1.8} />
      <DoodleGroup kind="scarf" x={1640} y={170} scale={1.8} rotate={8} />
      <path fill="#E9A8BA" d="M340 70l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" />
      <path fill="#C3A6E3" d="M760 60l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z" />
      <path fill="#A9C8A6" d="M1200 70l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
      <path fill="#C3A6E3" d="M-380 60l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
      <path fill="#E9A8BA" d="M1560 80l2.5 7 7 2.5-7 2.5-2.5 7-2.5-7-7-2.5 7-2.5z" />
    </svg>
  );
}

export default function Home() {
  const { getProduct } = useProducts();
  const [posts, setPosts] = useState([]);
  const [impacto, setImpacto] = useState(null);
  useEffect(() => { api('/impacto').then(setImpacto).catch(() => setImpacto(null)); }, []);
  useEffect(() => { api('/forum/topicos').then((list) => setPosts(list.slice(0, 3))).catch(() => setPosts([])); }, []);
  const featured = FEATURED_IDS.map(getProduct).filter(Boolean);
  return (
    <>
      <Header />

      <section className="hero container">
        <p className="hero-kicker">Feira online de pequenas produtoras</p>
        <h1 className="hero-title">Do novelo ao queijo, tudo feito por gente daqui</h1>
        <p className="hero-lead">
          Crochê, laticínios, quitandas e hortaliças de quem produz em pequena escala, e uma
          comunidade para trocar receitas e saberes.
        </p>
        <div className="hero-actions">
          <Link to="/produtos" className="btn btn-primary btn-lg">Ver produtos</Link>
          <a href="#comunidade" className="btn btn-ghost btn-lg">Conhecer a comunidade</a>
        </div>
      </section>
      <div className="hero-scene-wrap"><HeroScene /></div>

      <div className="divider-gap" />
      <YarnDivider color="pink" variant={0} />

      {/* SOBRE */}
      <section id="sobre" className="section container split">
        <div className="split-text">
          <h2 className="section-title">Sobre</h2>
          <p className="muted lead">
            A Interlaços nasceu do crochê e cresceu como uma feira: aqui cada peça, queijo ou biscoito
            tem nome e sobrenome de quem fez. Você compra direto da produtora, e ela recebe pelo
            trabalho dela.
          </p>
        </div>
        <div className="values">
          {VALUES.map((v) => (
            <div className="card value" key={v.title}>
              <Doodle kind={v.kind} size={56} />
              <h3>{v.title}</h3>
              <p className="muted">{v.text}</p>
            </div>
          ))}
        </div>
      </section>

      {impacto && (
        <section className="container home-impact" aria-label="Impacto na comunidade">
          <div className="home-impact-stat"><b>{formatBRL(impacto.economia.valorProdutoras)}</b><span>pagos direto às produtoras, sem comissão</span></div>
          <div className="home-impact-stat"><b>{impacto.alcance.produtorasAtivas}</b><span>produtoras da região vendendo</span></div>
          <div className="home-impact-stat"><b>{impacto.recebimento.feira + impacto.recebimento.retirada}</b><span>encomendas retiradas em feiras e na casa de quem produz</span></div>
          <Link to="/impacto" className="btn btn-ghost">Ver o impacto na comunidade →</Link>
        </section>
      )}

      <YarnDivider color="sage" variant={1} />

      {/* PRODUTOS */}
      <section id="produtos" className="section container">
        <div className="products-head">
          <h2 className="section-title">Produtos</h2>
          <div className="cat-chips">
            {CATEGORIES.filter((c) => c.id !== 'todos').map((c) => (
              <Link key={c.id} to={`/produtos?categoria=${c.id}`} style={{ background: c.color }}>
                {c.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="featured">
          {featured.map((p) => (
            <Link to="/produtos" className="featured-card" key={p.id}>
              <span className="featured-thumb" style={{ background: p.bg }}>
                <ProductArt product={p} size="58%" />
              </span>
              <span className="featured-name">{p.name}</span>
              <span className="featured-desc">{p.desc} · {p.maker}</span>
              <span className="price">{formatBRL(p.price)}</span>
            </Link>
          ))}
          <Link to="/produtos" className="featured-more">
            <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            Ver tudo
          </Link>
        </div>
      </section>

      <YarnDivider color="lilac" variant={2} />

      {/* COMUNIDADE */}
      <section id="comunidade" className="section container split center">
        <div className="split-text">
          <h2 className="section-title">Comunidade</h2>
          <p className="muted lead">
            A comunidade existe para ouvir você! Converse com outras participantes, compartilhe
            experiências e receitas de como criar uma peça especial e conte para a loja o que achou de
            um item comprado: dicas e sugestões são sempre bem-vindas.
          </p>
          <Link to="/forum" className="btn btn-accent btn-lg community-cta">Venha participar! :3</Link>
        </div>
        <div className="posts">
          {posts.map((post, i) => (
            <Link key={post.id} to={`/forum/${post.id}`} className={`post post-link ${i % 2 ? 'right' : 'left'}`} style={{ background: POST_COLORS[i % 3] }}>
              <p><b>{post.titulo}</b></p>
              <p className="post-excerpt">{post.resumo.length > 120 ? `${post.resumo.slice(0, 120)}…` : post.resumo}</p>
              <span className="post-by">{post.autor.nome} · {post.respostas} {post.respostas === 1 ? 'resposta' : 'respostas'}</span>
            </Link>
          ))}
        </div>
      </section>

      <YarnDivider color="butter" variant={3} />

      {/* CONTATO */}
      <section id="contato" className="section container">
        <h2 className="section-title">Contato e ajuda</h2>
        <div className="contact">
          <ul className="contact-list">
            {CONTACTS.map(([label, value]) => (
              <li key={label}><span>{label}</span>{value}</li>
            ))}
          </ul>
          <div className="faq">
            <Link to="/ajuda" className="more-link">Mais perguntas e atendimento →</Link>
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
