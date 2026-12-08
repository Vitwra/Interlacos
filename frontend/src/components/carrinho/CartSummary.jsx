// Partes do resumo do pedido.
import { Link } from 'react-router-dom';
import { AddressText } from '../AddressForm';
import { fairWhen } from '../../data/pickup';

/** "Como recebe" de cada produtora, no resumo do pedido. */
export function ReceiveSummary({ makerNames, recebimento, getMaker, fairsOf }) {
  return (
    <ul className="receive-summary">
      {makerNames.map((n) => {
        const c = recebimento[n];
        const ponto = c?.tipo === 'retirada' && getMaker(n).pontos.find((p) => p.id === c.pontoId);
        const feira = c?.tipo === 'feira' && fairsOf(n).find((f) => f.id === c.feiraId);
        return (
          <li key={n}>
            <b>{n}</b>
            <span className="muted small">
              {!c ? 'sem forma de entrega'
                : c.tipo === 'entrega' ? 'entrega'
                  : c.tipo === 'feira' ? `${feira.nome}, ${fairWhen(feira).split(' · ')[0]}`
                    : `retirar: ${ponto.nome}`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Endereço de entrega: escolha entre os cadastrados, ou link para cadastrar. */
export function AddressPicker({ addresses, chosen, onChoose }) {
  return addresses.length === 0 ? (
    <p className="ship-address-empty">
      Para receber em casa, <Link to="/perfil?aba=enderecos">cadastre um endereço</Link>.
    </p>
  ) : (
    <div className="field">
      <label htmlFor="endereco">Entregar em</label>
      <select id="endereco" className="input" value={chosen.id} onChange={(e) => onChoose(e.target.value)}>
        {addresses.map((a) => <option key={a.id} value={a.id}>{a.apelido} · {a.rua}</option>)}
      </select>
      <small className="muted small"><AddressText address={chosen} /></small>
    </div>
  );
}
