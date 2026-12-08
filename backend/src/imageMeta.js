// Tira os metadados das fotos antes de gravar: localização (GPS), modelo da câmera, data, autor.
// O site já faz isso no navegador, mas quem envia a foto por fora do site (ou por um app) manda a
// imagem como está. Aqui só os blocos de metadados saem; os pixels ficam iguais, byte a byte.
import { HttpError } from './errors.js';

const corrupt = () => new HttpError(400, 'Não deu para ler essa imagem. Tente outra foto.');

/** JPEG: tira APP1 (Exif e XMP, onde fica o GPS), APP13 (IPTC) e comentários. */
function stripJpeg(buf) {
  const DROP = new Set([0xe1, 0xed, 0xfe]);
  const out = [buf.subarray(0, 2)]; // FFD8
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw corrupt();
    const marker = buf[i + 1];
    if (marker === 0xff) { i += 1; continue; } // bytes de preenchimento
    if (marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { // sem tamanho
      out.push(buf.subarray(i, i + 2));
      i += 2;
      continue;
    }
    if (i + 4 > buf.length) throw corrupt();
    const end = i + 2 + buf.readUInt16BE(i + 2);
    if (end > buf.length) throw corrupt();
    if (marker === 0xda) { // início dos pixels: dali em diante é imagem
      out.push(buf.subarray(i));
      return Buffer.concat(out);
    }
    if (!DROP.has(marker)) out.push(buf.subarray(i, end));
    i = end;
  }
  return Buffer.concat(out);
}

/** PNG: tira os blocos de texto, data e Exif. */
function stripPng(buf) {
  const DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
  const out = [buf.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= buf.length) {
    const end = i + 12 + buf.readUInt32BE(i);
    if (end > buf.length) throw corrupt();
    const type = buf.toString('latin1', i + 4, i + 8);
    if (!DROP.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === 'IEND') return Buffer.concat(out);
  }
  throw corrupt();
}

/** WebP: tira os blocos EXIF e XMP e desliga os avisos deles no cabeçalho VP8X. */
function stripWebp(buf) {
  const out = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const type = buf.toString('latin1', i, i + 4);
    const size = buf.readUInt32LE(i + 4);
    const end = i + 8 + size + (size % 2); // blocos têm tamanho par
    if (end > buf.length + 1) throw corrupt();
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = Buffer.from(buf.subarray(i, Math.min(end, buf.length)));
      if (type === 'VP8X') chunk[8] &= ~0x0c; // bits "tem XMP" (0x04) e "tem EXIF" (0x08)
      out.push(chunk);
    }
    i = end;
  }
  const body = Buffer.concat(out);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'latin1');
  header.writeUInt32LE(body.length + 4, 4);
  header.write('WEBP', 8, 'latin1');
  return Buffer.concat([header, body]);
}

/** Devolve a mesma imagem sem metadados. ext: 'jpg' | 'png' | 'webp' (já conferido por sniffImage). */
export function stripMetadata(buf, ext) {
  if (ext === 'jpg') return stripJpeg(buf);
  if (ext === 'png') return stripPng(buf);
  if (ext === 'webp') return stripWebp(buf);
  return buf;
}
