import { Link } from 'react-router-dom';
import Doodle from './Doodle';
import { useProducts } from '../context/ProductsContext';
import { fairWhen, pickupLabel } from '../data/pickup';
import { formatBRL } from '../data/products';

/** Link do WhatsApp com mensagem pronta (RF20). Só existe se a produtora consentiu (o número só vem da API nesse caso). */
const waLink = (numero, nome) => {
  const digits = numero.startsWith('55') ? numero : `55${numero}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Olá, ${nome}! Vi seus produtos na Interlaços e queria saber mais.`)}`;
};

/** Página pública da produtora (topo do catálogo filtrado): foto, história, nota, onde encontrar e contato. */
export default function MakerProfile({ name }) {
  const { getMaker, fairsOf } = useProducts();
  const m = getMaker(name);
  if (!m) return null;
  const fairs = fairsOf(name).slice(0, 3);
  const nota = m.avaliacao?.total > 0 ? m.avaliacao : null;

  return (
    <section className="card maker-profile" aria-label={`Sobre ${name}`}>
      {m.foto
        ? <img src={m.foto} alt={`Foto de ${name}`} className="maker-profile-photo" />
        : <span className="maker-profile-photo is-empty"><Doodle kind="yarn" size={64} /></span>}
      <div className="maker-profile-body">
        <h2>{name}</h2>
        <p className="muted small">
          {nota && <><span className="maker-rating">★ {nota.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}</span> · {nota.total} {nota.total === 1 ? 'avaliação' : 'avaliações'} · </>}
          {m.nota}
        </p>
        {m.bio ? <p className="maker-profile-bio">{m.bio}</p> : <p className="muted small">Esta produtora ainda não contou a história dela.</p>}
        <ul className="maker-profile-where">
          {m.pontos.map((p) => <li key={p.id}><b>{pickupLabel(p.tipo)}:</b> {p.nome} · {p.endereco}{p.quando ? ` · ${p.quando}` : ''}</li>)}
          {fairs.map((f) => <li key={f.id}><b>Na feira:</b> {f.nome} · {fairWhen(f)}</li>)}
          {m.fazEntrega && <li><b>Entrega:</b> {m.areaEntrega || 'combinar'} · {m.taxaEntrega ? formatBRL(m.taxaEntrega) : 'grátis'}</li>}
        </ul>
        <div className="maker-profile-actions">
          {m.whatsapp && (
            <a className="btn btn-primary" href={waLink(m.whatsapp, name)} target="_blank" rel="noreferrer">Conversar no WhatsApp</a>
          )}
          <Link className="btn btn-ghost" to={`/forum?produtora=${encodeURIComponent(name)}`}>Conversas no fórum</Link>
        </div>
      </div>
    </section>
  );
}
