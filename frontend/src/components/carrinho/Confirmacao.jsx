// Tela de pedido feito.
import { Link } from 'react-router-dom';
import Doodle from '../Doodle';
import { formatBRL } from '../../data/products';
import { AddressText } from '../AddressForm';
import { receiveText } from '../../data/pickup';

/** Tela depois que o pedido foi criado. */
export default function Confirmacao({ order }) {
  return (
    <div className="card cart-done">
      <Doodle kind="cowHappy" size={130} />
      <p className="empty-title">Pedido {order.code} recebido!</p>
      <p className="muted">
        {order.items.reduce((n, i) => n + i.qtd, 0)} {order.items.length === 1 && order.items[0].qtd === 1 ? 'item' : 'itens'} ·
        total de <b>{formatBRL(order.total)}</b>
        {order.discount > 0 && <> (com {formatBRL(order.discount)} de desconto do cupom {order.coupon.codigo})</>}
      </p>
      <ul className="done-list">
        {Object.entries(order.porProdutora).map(([maker, share]) => {
          const f = order.fulfillment[maker];
          return (
            <li key={maker}>
              <b>{maker}</b> · pague {formatBRL(share.valor)} a ela<br />
              <span className="muted small">
                {receiveText(f)}{f.tipo === 'entrega' && f.taxa ? ` (taxa de ${formatBRL(f.taxa)} incluída)` : ''}
              </span>
            </li>
          );
        })}
      </ul>
      {order.address && <p className="muted small">Endereço da entrega: <AddressText address={order.address} /></p>}
      <p className="muted">O pagamento é feito direto com cada produtora, na retirada ou na entrega. Acompanhe tudo em “Meus pedidos”.</p>
      <div className="cart-done-actions">
        <Link to="/perfil" className="btn btn-primary btn-lg">Ver meus pedidos</Link>
        <Link to="/produtos" className="btn btn-ghost btn-lg">Continuar comprando</Link>
      </div>
    </div>
  );
}
