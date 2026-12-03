#!/usr/bin/env node
/**
 * Pipeline d'images du site — variantes AVIF et WebP pour chaque photographie.
 *
 * Pourquoi : la page d'accueil servait six JPEG de 260 à 322 Ko, sans variante
 * mobile ni dimension intrinsèque (1,76 Mo d'images mesurés en production, voir
 * `docs/refonte/audit-prod-2026-12.md`). Chaque photo listée dans
 * `content/galerie.json` est donc déclinée ici en AVIF et WebP aux largeurs
 * 480 / 768 / 1200 / 1600 px, plus un recadrage 4:5 pour le héros.
 *
 * Le script écrit aussi le manifeste `src/data/manifeste-images.json` : la
 * seule source de vérité pour les URL, les largeurs et les hauteurs. Les
 * gabarits Astro le lisent via `src/lib/images.ts` — aucune convention de nom
 * de fichier n'est devinée côté page. Les images générées sont versionnées :
 * un déploiement n'a pas besoin de `sharp`, et le manifeste peut être relu par
 * les tests. Après avoir ajouté une photo, relancer `npm run images:build`.
 *
 * Usage :
 *   npm run images:build            # ne régénère que ce qui a changé
 *   node scripts/build-images.mjs --force   # régénère tout
 *
 * Dépendance : `sharp`, déjà présente (dépendance d'Astro), open source (Apache 2.0).
 * Aucun service externe : tout est calculé localement, sans secret ni réseau.
 */

import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Largeurs générées, en pixels CSS (une variante = une entrée `srcset`). */
export const LARGEURS = [480, 768, 1200, 1600];

/** Formats produits, du plus efficace au plus compatible. */
export const FORMATS = [
  { nom: 'avif', type: 'image/avif', options: { quality: 55, effort: 4 } },
  { nom: 'webp', type: 'image/webp', options: { quality: 78, effort: 5 } },
];

const BASE_URL = '/gruissan-location/images';
const DOSSIER_GALERIE = join(ROOT, 'public/images/galerie');
const DOSSIER_SORTIE = join(ROOT, 'public/images/optimisees');
const FICHIER_MANIFESTE = join(ROOT, 'src/data/manifeste-images.json');

/** Clé du héros dans le manifeste (ce n'est pas une photo de la galerie). */
export const CLE_HERO = 'hero';

/**
 * Photo de héros et cadrage.
 *
 * La vitrine affiche un cadre au format 4:5 (portrait). Le recadrage part du
 * séjour, la vue la plus vendeuse de la galerie : cheminée centrale, escalier
 * en colimaçon et baie vitrée. Un recadrage centré est appliqué pour que le
 * sujet reste dans le cadre quelle que soit la largeur de la fenêtre.
 */
export const HERO = {
  source: '01-sejour.jpg',
  ratio: 4 / 5,
};

/** Nom de fichier d'une variante : `<slug>-<largeur>.<format>`. */
export function nomVariante(slug, largeur, format) {
  return `${slug}-${largeur}.${format}`;
}

/**
 * Largeurs réellement générables pour une source.
 *
 * On ne grossit jamais une image au-delà de sa largeur native : au-delà, la
 * variante serait plus lourde sans gagner un pixel de détail. La plus grande
 * variante est donc la largeur native quand elle ne figure pas dans `LARGEURS`
 * (cas du héros recadré en 4:5).
 */
export function largeursUtiles(largeurNative, largeurs = LARGEURS) {
  const utiles = largeurs.filter((l) => l <= largeurNative);
  if (utiles.length === 0 || utiles[utiles.length - 1] !== largeurNative) {
    utiles.push(largeurNative);
  }
  return utiles;
}

/** Nom de fichier du recadrage 4:5 du héros, calculé depuis la source. */
function slugHero(source) {
  return `${CLE_HERO}-${source.replace(/\.[a-z0-9]+$/i, '')}`;
}

/** Lit `content/galerie.json` et renvoie les chemins `src` des photos. */
export async function photosDeLaGalerie(racine = ROOT) {
  const fichier = join(racine, 'content/galerie.json');
  const contenu = JSON.parse(await readFile(fichier, 'utf8'));
  return (contenu.photos ?? []).map((p) => p?.src).filter((s) => typeof s === 'string' && s);
}

/** Chemin disque d'une URL publique (`/gruissan-location/images/…`). */
function fichierDepuisUrl(url, racine = ROOT) {
  const relatif = url.replace(new RegExp(`^${BASE_URL}/`), '');
  return join(racine, 'public/images', relatif);
}

/** `true` si la variante existe déjà et est plus récente que sa source. */
async function varianteAJour(sortie, source) {
  if (!existsSync(sortie)) return false;
  const [a, b] = await Promise.all([stat(sortie), stat(source)]);
  return a.mtimeMs >= b.mtimeMs;
}

/**
 * Produit les variantes d'une image et renvoie son entrée de manifeste.
 *
 * `largeurNative` / `hauteurNative` sont les dimensions du cadrage retenu (le
 * héros est recadré avant réduction) : les largeurs générées en découlent.
 * `transformation` reçoit une instance sharp déjà orientée, ce qui permet au
 * héros d'appliquer son recadrage avant la mise à l'échelle.
 */
async function produire(sourceFichier, slug, options = {}) {
  const {
    transformation = (p) => p,
    largeurNative,
    hauteurNative,
    force = false,
    racine = ROOT,
  } = options;
  const dossier = join(racine, 'public/images/optimisees');
  await mkdir(dossier, { recursive: true });

  const variantes = [];
  for (const largeur of largeursUtiles(largeurNative)) {
    const hauteur = Math.round((hauteurNative / largeurNative) * largeur);
    const entree = { largeur, hauteur };
    for (const format of FORMATS) {
      const nom = nomVariante(slug, largeur, format.nom);
      const sortie = join(dossier, nom);
      entree[format.nom] = `${BASE_URL}/optimisees/${nom}`;
      if (!force && (await varianteAJour(sortie, sourceFichier))) continue;
      await transformation(sharp(sourceFichier).rotate())
        .resize({ width: largeur, height: hauteur, fit: 'cover' })
        .toFormat(format.nom, format.options)
        .toFile(sortie);
    }
    variantes.push(entree);
  }

  return { largeur: largeurNative, hauteur: hauteurNative, variantes };
}

/** Construit le manifeste complet (photos de la galerie + héros). */
export async function construireManifeste({ force = false, racine = ROOT } = {}) {
  const images = {};

  for (const src of await photosDeLaGalerie(racine)) {
    const fichier = fichierDepuisUrl(src, racine);
    if (!existsSync(fichier)) {
      console.warn(`  ! photo absente du disque, ignorée : ${src}`);
      continue;
    }
    const slug = src.replace(new RegExp(`^${BASE_URL}/galerie/`), '').replace(/\.[a-z0-9]+$/i, '');
    const { width = 0, height = 0 } = await sharp(fichier).rotate().metadata();
    if (!width || !height) {
      console.warn(`  ! dimensions illisibles, photo ignorée : ${src}`);
      continue;
    }
    images[src] = {
      source: src,
      ...(await produire(fichier, slug, { largeurNative: width, hauteurNative: height, force, racine })),
    };
  }

  const fichierHero = join(DOSSIER_GALERIE, HERO.source);
  if (existsSync(fichierHero)) {
    const { width = 0, height = 0 } = await sharp(fichierHero).metadata();
    const largeurCrop = Math.min(width, Math.round(height * HERO.ratio));
    const hauteurCrop = Math.round(largeurCrop / HERO.ratio);
    const transformation = (p) =>
      p.extract({
        left: Math.max(0, Math.round((width - largeurCrop) / 2)),
        top: Math.max(0, Math.round((height - hauteurCrop) / 2)),
        width: largeurCrop,
        height: hauteurCrop,
      });
    images[CLE_HERO] = {
      source: `${BASE_URL}/galerie/${HERO.source}`,
      ...(await produire(fichierHero, slugHero(HERO.source), {
        transformation,
        largeurNative: largeurCrop,
        hauteurNative: hauteurCrop,
        force,
        racine,
      })),
    };
  }

  return {
    commentaire:
      'Fichier généré par scripts/build-images.mjs — ne pas modifier à la main. Relancer « npm run images:build » après tout ajout de photo.',
    genere_le: new Date().toISOString().slice(0, 10),
    largeurs: LARGEURS,
    formats: FORMATS.map((f) => ({ nom: f.nom, type: f.type })),
    images,
  };
}

/** Écrit le manifeste et renvoie son contenu. */
export async function ecrireManifeste(manifeste, racine = ROOT) {
  const fichier = FICHIER_MANIFESTE.replace(ROOT, racine);
  await mkdir(dirname(fichier), { recursive: true });
  await writeFile(fichier, `${JSON.stringify(manifeste, null, 2)}\n`, 'utf8');
  return manifeste;
}

/** Poids lus sur disque, pour le rapport de fin de script. */
async function poids(urls, racine = ROOT) {
  let total = 0;
  for (const url of urls) {
    const fichier = fichierDepuisUrl(url, racine);
    if (existsSync(fichier)) total += (await stat(fichier)).size;
  }
  return total;
}

function ko(octets) {
  return `${(octets / 1024).toFixed(0)} Ko`;
}

async function principal() {
  const force = process.argv.includes('--force');
  console.log(`Pipeline d'images — ${force ? 'régénération complète' : 'mise à jour incrémentale'}`);
  const manifeste = await ecrireManifeste(await construireManifeste({ force }));
  const entrees = Object.values(manifeste.images);
  console.log(`  ${entrees.length} photos, ${entrees.reduce((n, e) => n + e.variantes.length, 0)} variantes`);

  // Rapport : poids de la plus grande variante par photo, avant / après.
  let totalSource = 0;
  let totalSortie = 0;
  for (const entree of entrees) {
    totalSource += await poids([entree.source], ROOT);
    totalSortie += await poids(
      entree.variantes.flatMap((v) => [v.avif, v.webp]).filter(Boolean),
      ROOT,
    );
  }
  console.log(`  sources : ${ko(totalSource)} — variantes AVIF+WebP : ${ko(totalSortie)}`);

  // Les fichiers du dossier d'origine servent de sources : ils ne doivent pas
  // être publiés par erreur dans `optimisees/`.
  const parasites = existsSync(DOSSIER_SORTIE)
    ? (await readdir(DOSSIER_SORTIE)).filter((f) => f.endsWith('.jpg') || f.endsWith('.jpeg'))
    : [];
  if (parasites.length) {
    console.warn(`  ! fichiers JPEG dans optimisees/ (à supprimer) : ${parasites.join(', ')}`);
  }
}

// Le script ne s'exécute que s'il est appelé directement : les tests importent
// ses fonctions pures sans lancer sharp sur toute la galerie.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await principal();
}
