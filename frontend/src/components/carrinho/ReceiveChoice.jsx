// Escolha de como receber os itens de uma produtora: locais dela, feiras ou entrega.
import { formatBRL } from '../../data/products';
import { fairLabel, fairWhen } from '../../data/pickup';
import PlaceIcon from '../PlaceIcon';

/** Opções de recebimento de uma produtora, separadas em: locais dela, feiras e entrega. */
export default function ReceiveChoice({ maker, fairs, name, value, onChange }) {
  if (!maker || (!maker.fazEntrega && maker.pontos.length === 0 && fairs.length === 0)) {
    return <p className="receive-none">Esta produtora ainda não informou como entrega.</p>;
  }
  const same = (c) => value && value.tipo === c.tipo && value.pontoId === c.pontoId && value.feiraId === c.feiraId;
  const radio = `rec-${name}`;
  // função (não componente) para o React não recriar o rádio a cada clique e manter o foco do teclado
  const option = ({ key, choice, icon, title, badge, detail }) => (
    <label key={key} className={`ship-option receive-option${same(choice) ? ' is-on' : ''}`}>
      <input type="radio" name={radio} checked={!!same(choice)} onChange={() => onChange(choice)} />
      <PlaceIcon kind={icon} />
      <span>
        <b>{title}</b> {badge && <span className={`receive-type type-${icon}`}>{badge}</span>}<br />
        <small>{detail}</small>
      </span>
    </label>
  );

  return (
    <fieldset className="receive">
      <legend>Como receber de {name}</legend>
      {maker.pontos.length > 0 && <p className="receive-group">Retirar com a produtora · combine o horário</p>}
      {maker.pontos.map((p) => (
        option({ key: p.id, choice: { tipo: 'retirada', pontoId: p.id }, icon: p.tipo, title: p.nome, badge: p.tipo === 'casa' ? 'Casa da produtora' : 'Local da produtora', detail: `${p.endereco}${p.quando ? ` · ${p.quando}` : ''} · grátis` })
      ))}
      {fairs.length > 0 && <p className="receive-group">Retirar numa feira ou evento · data marcada</p>}
      {fairs.slice(0, 4).map((f) => (
        option({ key: f.id, choice: { tipo: 'feira', feiraId: f.id }, icon: 'feira', title: f.nome, badge: fairWhen(f), detail: `${fairLabel(f.tipo)} · ${f.endereco} · grátis` })
      ))}
      {maker.fazEntrega && (
        <>
          <p className="receive-group">Entrega</p>
          {option({ choice: { tipo: 'entrega' }, icon: 'entrega', title: 'Ela entrega na sua casa', detail: `${maker.taxaEntrega ? `+ ${formatBRL(maker.taxaEntrega)} pagos a ela` : 'Sem taxa'}${maker.areaEntrega ? ` · atende ${maker.areaEntrega}` : ''}` })}
        </>
      )}
    </fieldset>
  );
}
