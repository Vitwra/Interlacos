// O backend só monta caminhos de arquivo (que a demonstração não usa).
export const join = (...parts) => parts.join('/').replace(/\/+/g, '/');
export const resolve = (...parts) => join(...parts);
export const dirname = (p) => p.split('/').slice(0, -1).join('/') || '/';
export const basename = (p) => p.split('/').pop();
