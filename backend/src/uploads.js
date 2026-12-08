// Fotos (produtos, perfis, avaliações): conferidas, sem metadados, guardadas em disco e servidas em /api/uploads/<arquivo>.
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { join, basename } from 'node:path';
import { randomBytes } from 'node:crypto';
import express from 'express';
import { HttpError } from './errors.js';
import { stripMetadata } from './imageMeta.js';

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PUBLIC_PREFIX = '/api/uploads/';

/** Descobre o formato pelos primeiros bytes (não confia no Content-Type). */
export function sniffImage(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Middleware que lê o corpo como arquivo (até 2 MB). */
export const rawPhoto = () => express.raw({ type: () => true, limit: MAX_PHOTO_BYTES });

/** Confere o tipo declarado e os primeiros bytes; devolve a extensão. */
export function checkPhoto(req) {
  const type = (req.get('content-type') || '').split(';')[0].trim();
  if (!PHOTO_TYPES.includes(type)) throw new HttpError(415, 'Envie a foto em JPG, PNG ou WebP.');
  const ext = Buffer.isBuffer(req.body) ? sniffImage(req.body) : null;
  if (!ext) throw new HttpError(400, 'Esse arquivo não parece uma imagem JPG, PNG ou WebP.');
  return ext;
}

export function createPhotoStore(dir) {
  mkdirSync(dir, { recursive: true });
  return {
    dir,
    /** Salva sem metadados (GPS, câmera…) e devolve o caminho público. */
    save(prefix, buf, ext) {
      const name = `${prefix}-${randomBytes(6).toString('hex')}.${ext}`;
      writeFileSync(join(dir, name), stripMetadata(buf, ext));
      return PUBLIC_PREFIX + name;
    },
    /** Apaga a foto antiga (se for nossa). Erros são ignorados. */
    remove(publicPath) {
      if (!publicPath?.startsWith(PUBLIC_PREFIX)) return;
      try { unlinkSync(join(dir, basename(publicPath))); } catch { /* já não existe */ }
    },
  };
}
