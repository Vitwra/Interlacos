// Sessão por aba. Cada aba guarda (no sessionStorage) um identificador que vai em toda chamada à API;
// o servidor guarda a sessão daquela aba num cookie HttpOnly próprio. Assim dá para estar com uma conta
// numa aba e outra conta em outra. Uma aba nova começa com a sessão do último login feito no navegador.
// O identificador não é segredo: sozinho ele não dá acesso a nada (o token continua só no cookie).

const TAB_KEY = 'interlacos:aba';
const LAST_KEY = 'interlacos:ultima-aba';
const OLD_CART_KEY = 'interlacos:cart';
const VALID = /^[a-z0-9]{16,40}$/;

const read = (storage, key) => {
  try { return storage.getItem(key); } catch { return null; }
};
const write = (storage, key, value) => {
  try { storage.setItem(key, value); } catch { /* armazenamento indisponível */ }
};

const freshSlot = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Identificador da sessão desta aba. */
export function sessionSlot() {
  let slot = read(sessionStorage, TAB_KEY);
  if (!VALID.test(slot ?? '')) {
    slot = read(localStorage, LAST_KEY);
    if (!VALID.test(slot ?? '')) slot = freshSlot();
    write(sessionStorage, TAB_KEY, slot);
    write(localStorage, LAST_KEY, slot);
  }
  return slot;
}

/** Onde fica o carrinho da sessão desta aba. */
export const cartKey = (slot = sessionSlot()) => `interlacos:carrinho:${slot}`;

/** Carrinho salvo desta aba (ou o de versões antigas, que era um só para o navegador). */
export function loadCart() {
  for (const key of [cartKey(), OLD_CART_KEY]) {
    try {
      const saved = JSON.parse(read(localStorage, key));
      if (saved && typeof saved === 'object') return saved;
    } catch { /* ignora o que não for JSON */ }
  }
  return {};
}

export const saveCart = (quantities) => write(localStorage, cartKey(), JSON.stringify(quantities));

/**
 * Antes de entrar numa conta: a aba passa a ter uma sessão nova (as outras abas continuam na delas).
 * O carrinho vai junto. Devolve uma função que desfaz a troca, para quando o login falha.
 */
export function startTabSession() {
  const previous = sessionSlot();
  const next = freshSlot();
  const cart = read(localStorage, cartKey(previous));
  if (cart) write(localStorage, cartKey(next), cart);
  write(sessionStorage, TAB_KEY, next);
  write(localStorage, LAST_KEY, next);
  return () => {
    write(sessionStorage, TAB_KEY, previous);
    write(localStorage, LAST_KEY, previous);
  };
}

// ---------- sair só desta aba ----------
// Uma aba nova começa na sessão da última; se ela "Sair", a outra aba não deve cair junto.
// Antes de encerrar a sessão no servidor, a aba pergunta às outras (BroadcastChannel) se alguma usa
// a mesma sessão. Se usa, esta aba só troca de identificador e fica deslogada; a sessão segue na outra.
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('interlacos:abas');
channel?.addEventListener('message', (e) => {
  if (e.data?.type === 'quem-usa' && e.data.slot === read(sessionStorage, TAB_KEY)) {
    channel.postMessage({ type: 'eu-uso', slot: e.data.slot });
  }
});

/** Alguma outra aba aberta está na mesma sessão desta? */
export function sessionSharedWithOtherTabs(timeout = 250) {
  return new Promise((resolve) => {
    if (!channel) { resolve(false); return; }
    const slot = sessionSlot();
    const done = (answer) => {
      clearTimeout(timer);
      channel.removeEventListener('message', onMessage);
      resolve(answer);
    };
    const onMessage = (e) => { if (e.data?.type === 'eu-uso' && e.data.slot === slot) done(true); };
    const timer = setTimeout(() => done(false), timeout);
    channel.addEventListener('message', onMessage);
    channel.postMessage({ type: 'quem-usa', slot });
  });
}

/** Esta aba deixa a sessão que divide com outras e fica sem login (as outras continuam). */
export function leaveTabSession() {
  const previous = sessionSlot();
  const next = freshSlot();
  const cart = read(localStorage, cartKey(previous));
  if (cart) write(localStorage, cartKey(next), cart);
  write(sessionStorage, TAB_KEY, next);
}
