// Reduz a foto no navegador antes de enviar: menos espera no celular e
// os metadados da câmera (como a localização GPS) ficam de fora.
const MAX_SIDE = 1200;
const MAX_INPUT = 15 * 1024 * 1024;

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/** @returns {Promise<Blob>} imagem WebP (ou JPEG) com no máximo 1200 px no lado maior */
export async function resizeImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  if (file.size > MAX_INPUT) throw new Error('Essa foto é grande demais (máximo de 15 MB).');

  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Não conseguimos abrir essa imagem. Tente uma foto em JPG ou PNG.');
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Nem todo navegador gera WebP; nesse caso, JPEG.
  const webp = await toBlob(canvas, 'image/webp', 0.85);
  const blob = webp?.type === 'image/webp' ? webp : await toBlob(canvas, 'image/jpeg', 0.85);
  if (!blob) throw new Error('Não conseguimos preparar a foto. Tente outra.');
  return blob;
}
