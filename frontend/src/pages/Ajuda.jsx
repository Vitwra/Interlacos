import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Doodle from '../components/Doodle';
import { TicketsPanel } from '../components/Tickets';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import './Perfil.css';
import './Ajuda.css';

const FAQ = {
  clientes: [
    ['Como eu pago?', 'Direto com cada produtora, na retirada ou na entrega (dinheiro, Pix… combine com ela). O site não cobra nada e não pede cartão.'],
    ['Como recebo meu pedido?', 'No carrinho, você escolhe para cada produtora: buscar no local dela (casa ou outro ponto), retirar numa feira na data marcada, ou receber em casa, se ela fizer entrega — aí a taxa é paga a ela.'],
    ['Posso cancelar?', 'Sim, enquanto a produtora não começou o preparo (andamento "Recebido"): em Meus pedidos, use "Cancelar". Depois disso, abra um chamado aqui que a produtora e a equipe veem.'],
    ['O produto veio com problema. E agora?', 'Abra uma reclamação aqui embaixo e escolha o pedido. A produtora daquele pedido vê a conversa e pode responder, e a equipe acompanha.'],
    ['Como avalio uma compra?', 'Quando a produtora marcar como entregue, aparece "Avaliar" em Meus pedidos. A nota média dela fica pública; o recado que você escrever vai só para ela.'],
    ['Tenho cupom de desconto. Onde uso?', 'No carrinho, no campo "Cupom". O desconto é dividido entre as produtoras do pedido.'],
    ['Esqueci minha senha.', 'Na tela de entrar, toque em “Esqueci minha senha” (não precisa estar logada). A equipe liga para o telefone da sua conta, confirma que é você e passa um código; com ele você escolhe a senha nova.'],
    ['Como excluo minha conta?', 'Em Meu perfil → Dados da conta. Seus dados pessoais são apagados; os pedidos ficam no histórico das produtoras sem seu nome. Veja os termos e a política de privacidade.'],
  ],
  produtoras: [
    ['Como começo a vender?', 'Abra um chamado do tipo sugestão contando o que você produz. A equipe libera o acesso de produtora para o seu e-mail.'],
    ['Como cadastro meus produtos?', 'Na Área da produtora → Meus produtos: nome, preço, estoque, categoria e uma foto. Dá para pausar um produto sem apagar.'],
    ['Como digo onde o cliente busca?', 'Na aba "Perfil e entrega": seus locais fixos (sua casa ou outro ponto), se você faz entrega e por quanto, e as feiras em que vai estar.'],
    ['Não consigo atender um pedido.', 'No pedido, use "Recusar" (ou "Cancelar", se já começou) e explique o motivo: o cliente vê e o estoque volta. Se você já marcou o pagamento, devolva o valor e desfaça antes.'],
    ['Onde vejo as avaliações?', 'Na aba "Avaliações": média, notas por aspecto, índice de recomendação e os recados dos clientes, que só você vê.'],
    ['Recebi uma reclamação.', 'Ela aparece na aba "Atendimento" da sua área. Responda por lá: o cliente e a equipe acompanham a mesma conversa.'],
  ],
};

export default function Ajuda() {
  const { user, sessionId } = useAuth();
  const [params] = useSearchParams();
  const [group, setGroup] = useState(user?.role === 'produtora' ? 'produtoras' : 'clientes');
  const [orders, setOrders] = useState([]);

  // pedidos para ligar ao chamado: os que a pessoa fez e, se for produtora, os que recebeu
  useEffect(() => {
    if (!sessionId) return;
    const calls = [api('/pedidos')];
    if (user?.role === 'produtora') calls.push(api('/produtora/pedidos'));
    Promise.all(calls).then((lists) => {
      const seen = new Set();
      setOrders(lists.flat().filter((o) => !seen.has(o.code) && seen.add(o.code)));
    }).catch(() => setOrders([]));
  }, [sessionId, user?.role]);

  const pedido = params.get('pedido');
  const initialForm = pedido
    ? { tipo: params.get('tipo') ?? 'reclamacao', pedido, produtora: params.get('produtora') ?? '' }
    : params.get('assunto') === 'senha' ? { tipo: 'duvida', assunto: 'Esqueci minha senha' } : null;

  return (
    <>
      <Header />
      <main className="container profile help">
        <section className="greeting help-greeting">
          <div className="greeting-text">
            <p className="kicker">Ajuda</p>
            <h1>Como podemos ajudar?</h1>
            <p className="muted">Dúvidas, reclamações e sugestões. Para conversar com outras pessoas, use o <Link to="/forum">fórum da comunidade</Link>.</p>
          </div>
          <Doodle kind="chat" size={110} className="greeting-cow" />
        </section>

        <section className="help-section" aria-labelledby="faq-title">
          <h2 id="faq-title" className="panel-title">Perguntas frequentes</h2>
          <div className="maker-filters" role="tablist" aria-label="Perguntas para">
            {[['clientes', 'Para quem compra'], ['produtoras', 'Para produtoras']].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={group === id} className={`chip-btn${group === id ? ' is-active' : ''}`} onClick={() => setGroup(id)}>{label}</button>
            ))}
          </div>
          <div className="faq help-faq">
            {FAQ[group].map(([q, a]) => (
              <details key={q}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className="help-section" aria-labelledby="tk-title">
          <h2 id="tk-title" className="panel-title">Fale com a gente</h2>
          {user ? (
            <>
              <p className="muted">Acompanhe aqui a resposta. Se for sobre um pedido, a produtora dele também vê e responde.</p>
              <TicketsPanel orders={orders} empty="Você ainda não abriu nenhum chamado." initialOpen={params.get('chamado')} initialForm={initialForm} />
            </>
          ) : (
            <div className="card order-empty">
              <p>Entre na sua conta para abrir um chamado e acompanhar a resposta.</p>
              <Link to="/login" state={{ from: '/ajuda' }} className="btn btn-primary">Entrar</Link>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
