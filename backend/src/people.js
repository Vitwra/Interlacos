// Como cada pessoa aparece para as outras (fórum, atendimento).
// Nada de e-mail nem sobrenome completo em público.

/** Nome mostrado em público: "Ana T." (produtora aparece com o nome da produção). */
export function displayName(db, user) {
  if (!user) return 'Conta excluída';
  if (db.isAdmin(user.email)) return 'Equipe Interlaços';
  const maker = db.makerOf(user.email);
  if (maker) return maker;
  const [first, ...rest] = user.name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest.at(-1)[0]}.` : first;
}

/** Papel mostrado ao lado do nome: equipe, produtora ou cliente. */
export const roleOf = (db, user) => (!user ? 'cliente' : db.isAdmin(user.email) ? 'equipe' : db.makerOf(user.email) ? 'produtora' : 'cliente');
