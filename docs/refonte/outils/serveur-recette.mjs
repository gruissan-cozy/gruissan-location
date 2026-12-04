#!/usr/bin/env node
/**
 * Serveur statique de recette.
 *
 * Sert `dist/` sous le préfixe GitHub Pages (`/gruissan-location/`) en
 * reproduisant ce que fait réellement la production, sans quoi les mesures
 * mentent : GitHub Pages compresse le HTML, le CSS et le JS (18 Ko de HTML,
 * 10,8 Ko de CSS pour 65 Ko sur disque) et sert `/_astro/`, `/images/` et
 * `/fonts/` avec un cache long. Sans compression, Lighthouse retire 5 à 6
 * points de performance à un site qui n'a pas changé.
 *
 * Usage : node docs/refonte/outils/serveur-recette.mjs dist 4321
 */
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';

const DIST = process.argv[2] ?? 'dist';
const PORT = Number(process.argv[3] ?? 4321);
const PREFIXE = '/gruissan-location';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
};

const COMPRESSIBLES = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.xml']);
const IMMUABLES = ['/_astro/', '/images/', '/fonts/'];

http
  .createServer((req, res) => {
    let url = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (url.startsWith(PREFIXE)) url = url.slice(PREFIXE.length);
    if (url === '') url = '/';

    let fichier = join(DIST, normalize(url));
    try {
      let etat = statSync(fichier);
      if (etat.isDirectory()) {
        fichier = join(fichier, 'index.html');
        etat = statSync(fichier);
      }
      const extension = extname(fichier);
      const compresser =
        COMPRESSIBLES.has(extension) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
      const entetes = {
        'content-type': TYPES[extension] ?? 'application/octet-stream',
        'cache-control': IMMUABLES.some((prefixe) => url.startsWith(prefixe))
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
        vary: 'accept-encoding',
      };
      if (compresser) entetes['content-encoding'] = 'gzip';
      else entetes['content-length'] = etat.size;

      res.writeHead(200, entetes);
      const flux = createReadStream(fichier);
      if (compresser) flux.pipe(createGzip()).pipe(res);
      else flux.pipe(res);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('404');
    }
  })
  .listen(PORT, '127.0.0.1', () =>
    console.log(`recette : ${DIST} sur http://127.0.0.1:${PORT}${PREFIXE}/ (gzip)`),
  );
