// Sem disco no navegador: o banco fica na memória e é guardado no localStorage pelo demo/server.js.
export const existsSync = () => false;
export const readFileSync = () => { throw new Error('Sem arquivos na demonstração'); };
export const writeFileSync = () => {};
export const mkdirSync = () => {};
export const renameSync = () => {};
export const unlinkSync = () => {};
