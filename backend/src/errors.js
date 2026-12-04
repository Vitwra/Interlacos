export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function notFound(_req, _res, next) {
  next(new HttpError(404, 'Rota não encontrada.'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.too.large') {
    const max = err.limit >= 1024 * 1024 ? `${Math.round(err.limit / 1024 / 1024)} MB` : `${Math.round(err.limit / 1024)} KB`;
    return res.status(413).json({ erro: `Arquivo grande demais (máximo de ${max}).` });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ erro: status >= 500 ? 'Erro interno no servidor.' : err.message });
}
