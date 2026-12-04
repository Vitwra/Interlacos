import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import './Ajuda.css';

/** Termos de uso e política de privacidade (LGPD, Lei nº 13.709/2018). */
export default function Termos() {
  return (
    <>
      <Header />
      <main className="container help legal">
        <h1>Termos de uso e política de privacidade</h1>
        <p className="muted">Versão de dezembro de 2026 · projeto acadêmico</p>

        <h2>O que é a Interlaços</h2>
        <p>
          Um espaço para encontrar produtoras artesanais e da roça da região de João Monlevade. O site registra
          pedidos, mas <b>não cobra nada</b>: o pagamento é feito direto com cada produtora, na retirada ou na entrega.
        </p>

        <h2>Quais dados guardamos e para quê</h2>
        <ul>
          <li><b>Nome, e-mail e senha</b> (a senha só como código, nunca o texto): para você entrar na conta.</li>
          <li><b>Telefone e endereços</b>, se você informar: para a produtora combinar e fazer a entrega.</li>
          <li><b>Pedidos, avaliações, chamados de atendimento e mensagens no fórum</b>: para o serviço funcionar.</li>
          <li><b>Data do aceite destes termos.</b></li>
        </ul>
        <p>Não guardamos cartão, conta bancária nem documentos.</p>

        <h2>Quem vê o quê</h2>
        <ul>
          <li>A produtora vê seu nome, telefone, e-mail e, se ela for entregar, o endereço — só dos pedidos feitos a ela.</li>
          <li>No fórum aparece só seu primeiro nome e a inicial do sobrenome.</li>
          <li>Nas avaliações, a nota média de cada produtora é pública. O recado que você escreve vai <b>só para ela</b>.</li>
          <li>A equipe da Interlaços vê os chamados de atendimento para poder responder.</li>
        </ul>

        <h2>Seus direitos</h2>
        <p>
          Você pode corrigir seus dados em <Link to="/perfil?aba=dados">Dados da conta</Link> e excluir sua conta quando
          quiser. Ao excluir, apagamos seus dados pessoais; os pedidos continuam no histórico das produtoras, sem seu nome
          e sem seu endereço. Para qualquer dúvida, abra um chamado na <Link to="/ajuda">Ajuda</Link>.
        </p>

        <h2>Regras de convivência</h2>
        <ul>
          <li>Respeito nas conversas do fórum e no atendimento. Mensagens ofensivas podem ser removidas pela equipe.</li>
          <li>Não publique dados pessoais (seus ou de outras pessoas) no fórum.</li>
          <li>Cada produtora é responsável pelos produtos que vende e pelo que combina com você.</li>
        </ul>
      </main>
      <Footer />
    </>
  );
}
