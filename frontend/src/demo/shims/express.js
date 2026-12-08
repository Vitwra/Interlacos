// Express de bolso para a demonstração no GitHub Pages: o mesmo backend (backend/src) roda no
// navegador. Só o que as rotas usam: Router, app.use/get/post/put/patch/delete, parâmetros
// (":id"), middlewares e tratamento de erro (erro lançado → middleware de 4 argumentos).
// Não serve arquivos nem lê o corpo: o adaptador (demo/server.js) já entrega o corpo pronto.

function compile(pattern = '/', end) {
  const keys = [];
  const src = pattern.replace(/\/$/, '').split('/').map((seg) => {
    if (seg.startsWith(':')) { keys.push(seg.slice(1)); return '([^/]+)'; }
    return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/');
  const re = new RegExp(`^${src}${end ? '/?$' : '(?=/|$)'}`);
  return (path) => {
    const m = re.exec(path);
    if (!m) return null;
    const params = Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    return { params, matched: m[0] };
  };
}

/** Roda os handlers de uma camada em sequência, como o Express. */
function runHandlers(handlers, err, req, res, done) {
  let i = 0;
  const next = (e) => {
    const fn = handlers[i++];
    if (!fn) return done(e);
    const isErrorHandler = fn.length === 4;
    if ((e && !isErrorHandler) || (!e && isErrorHandler)) return next(e);
    try {
      const out = isErrorHandler ? fn(e, req, res, next) : fn(req, res, next);
      if (out && typeof out.catch === 'function') out.catch(next);
    } catch (thrown) {
      next(thrown);
    }
  };
  next(err);
}

export function Router() {
  const layers = [];
  const router = (req, res, out) => {
    let i = 0;
    const next = (err) => {
      const layer = layers[i++];
      if (!layer) return out(err);
      if (layer.method && layer.method !== req.method && !(layer.method === 'GET' && req.method === 'HEAD')) return next(err);
      const m = layer.match(req.path);
      if (!m) return next(err);
      const saved = { path: req.path, params: req.params, baseUrl: req.baseUrl };
      if (layer.method) req.params = m.params;
      else { req.baseUrl = (req.baseUrl || '') + m.matched; req.path = req.path.slice(m.matched.length) || '/'; }
      runHandlers(layer.handlers, err, req, res, (e) => { Object.assign(req, saved); next(e); });
    };
    next();
  };
  const add = (method) => (pathOrFn, ...fns) => {
    const hasPath = typeof pathOrFn === 'string';
    const handlers = (hasPath ? fns : [pathOrFn, ...fns]).flat();
    layers.push({ method, match: compile(hasPath ? pathOrFn : '/', !!method), handlers });
    return router;
  };
  router.use = add(null);
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) router[m] = add(m.toUpperCase());
  return router;
}

export default function express() {
  const app = Router();
  app.locals = {};
  app.disable = () => app;
  app.set = () => app;
  return app;
}

const pass = () => (_req, _res, next) => next();
express.Router = Router;
express.json = pass;
express.raw = pass;
express.static = pass;
