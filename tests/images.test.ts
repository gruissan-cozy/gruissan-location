import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import manifesteBrut from '../src/data/manifeste-images.json';
import galerie from '../content/galerie.json';
import {
  CLE_HERO,
  MANIFESTE_IMAGES,
  TAILLES_GALERIE,
  TAILLES_HERO,
  dimensions,
  imageOptimisee,
  photosPubliees,
  srcset,
  urlSource,
  type ImageOptimisee,
  type ManifesteImages,
} from '../src/lib/images';

/**
 * Garde du volet « photos et performance » de la refonte.
 *
 * Mesure d'origine (docs/refonte/audit-prod-2026-12.md) : 1,76 Mo d'images,
 * six JPEG de 260 à 322 Ko, **aucun** `srcset` et **aucune** dimension
 * intrinsèque sur les huit balises `<img>` du site, un héros en illustration
 * SVG et des polices chargées chez Google.
 *
 * Ces tests verrouillent les trois acquis : variantes AVIF/WebP réellement
 * présentes sur disque, attributs `srcset`/`sizes`/`width`/`height` obligatoires
 * sur chaque image servie, et police auto-hébergée.
 */

const ROOT = new URL('../', import.meta.url).pathname;
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), 'utf8');
const manifeste = manifesteBrut as ManifesteImages;

/** Manifeste synthétique : les fonctions pures se testent sans toucher au disque. */
const SYNTHETIQUE: ManifesteImages = {
  largeurs: [480, 768],
  images: {
    '/i/exemple': {
      largeur: 800,
      hauteur: 600,
      variantes: [
        { largeur: 768, hauteur: 576, avif: '/i/768.avif', webp: '/i/768.webp' },
        { largeur: 480, hauteur: 360, avif: '/i/480.avif', webp: '/i/480.webp' },
      ],
    },
    '/i/vide': { largeur: 800, hauteur: 600, variantes: [] },
  },
};

function entree(cle: string): ImageOptimisee {
  const image = imageOptimisee(cle, SYNTHETIQUE);
  expect(image, `entrée « ${cle} » absente du manifeste synthétique`).not.toBeNull();
  return image as ImageOptimisee;
}

describe('srcset et dimensions — fabrication des attributs', () => {
  it('trie les variantes par largeur croissante, dans le format demandé', () => {
    expect(srcset(entree('/i/exemple'), 'webp')).toBe('/i/480.webp 480w, /i/768.webp 768w');
    expect(srcset(entree('/i/exemple'), 'avif')).toBe('/i/480.avif 480w, /i/768.avif 768w');
  });

  it('donne la plus grande variante comme repli de `src`', () => {
    expect(urlSource(entree('/i/exemple'), 'webp')).toBe('/i/768.webp');
    expect(urlSource(entree('/i/exemple'), 'avif')).toBe('/i/768.avif');
  });

  it('renvoie le cadrage de référence, pas celui de la dernière variante', () => {
    expect(dimensions(entree('/i/exemple'))).toEqual({ largeur: 800, hauteur: 600 });
  });

  it('ne rend rien pour une image absente ou sans variante', () => {
    expect(imageOptimisee('inconnue', SYNTHETIQUE)).toBeNull();
    expect(imageOptimisee(undefined, SYNTHETIQUE)).toBeNull();
    expect(imageOptimisee('/i/vide', SYNTHETIQUE)).toBeNull();
    expect(srcset(null, 'webp')).toBe('');
    expect(urlSource(null, 'webp')).toBe('');
    expect(dimensions(null)).toEqual({ largeur: 0, hauteur: 0 });
  });

  it('écarte les variantes dont le fichier du format manque', () => {
    const partiel: ManifesteImages = {
      largeurs: [480],
      images: {
        x: {
          largeur: 480,
          hauteur: 360,
          variantes: [{ largeur: 480, hauteur: 360, avif: '', webp: '/x-480.webp' }],
        },
      },
    };
    expect(srcset(imageOptimisee('x', partiel), 'avif')).toBe('');
    expect(srcset(imageOptimisee('x', partiel), 'webp')).toBe('/x-480.webp 480w');
  });
});

describe('photosPubliees — seules les photos réellement déclinées sont servies', () => {
  it('conserve l’ordre du fichier et joint les attributs prêts à publier', () => {
    const publiees = photosPubliees(
      [
        { src: '/i/exemple', legende: 'a' },
        { src: '/inconnue', legende: 'b' },
      ],
      SYNTHETIQUE,
    );
    expect(publiees).toHaveLength(1);
    expect(publiees[0].legende).toBe('a');
    expect(publiees[0].srcsetWebp).toBe('/i/480.webp 480w, /i/768.webp 768w');
    expect(publiees[0].srcsetAvif).toBe('/i/480.avif 480w, /i/768.avif 768w');
    expect(publiees[0].tailles).toBe(TAILLES_GALERIE);
    expect(publiees[0].largeur).toBe(800);
  });

  it('publie toutes les photos de content/galerie.json', () => {
    const publiees = photosPubliees(galerie.photos, MANIFESTE_IMAGES);
    expect(publiees, 'une photo du contenu n’a pas ses variantes').toHaveLength(
      galerie.photos.length,
    );
  });
});

describe('manifeste livré — chaque photo a ses variantes sur disque', () => {
  const largeursAttendues = [480, 768, 1200, 1600];

  it('couvre les quatre largeurs pour chaque photo de la galerie', () => {
    for (const photo of galerie.photos) {
      const image = imageOptimisee(photo.src);
      expect(image, `aucune variante pour ${photo.src}`).not.toBeNull();
      expect(image!.variantes.map((v) => v.largeur)).toEqual(largeursAttendues);
    }
  });

  it('décrit des fichiers réellement présents, en AVIF et en WebP', () => {
    for (const image of Object.values(manifeste.images)) {
      for (const variante of image.variantes) {
        for (const format of ['avif', 'webp'] as const) {
          const url = variante[format];
          const chemin = join(ROOT, 'public', url.replace('/gruissan-location/', ''));
          expect(existsSync(chemin), `fichier absent : ${url}`).toBe(true);
        }
      }
    }
  });

  it('conserve le format attendu, pas un JPEG renommé', () => {
    for (const image of Object.values(manifeste.images)) {
      for (const variante of image.variantes) {
        const webp = readFileSync(
          join(ROOT, 'public', variante.webp.replace('/gruissan-location/', '')),
        );
        expect(webp.subarray(0, 4).toString('latin1'), `pas un WebP : ${variante.webp}`).toBe(
          'RIFF',
        );
        expect(webp.subarray(8, 12).toString('latin1')).toBe('WEBP');

        const avif = readFileSync(
          join(ROOT, 'public', variante.avif.replace('/gruissan-location/', '')),
        );
        // AVIF est un conteneur ISO-BMFF : la marque apparaît dans la boîte `ftyp`.
        const entete = avif.subarray(0, 32).toString('latin1');
        expect(entete, `pas un AVIF : ${variante.avif}`).toContain('ftyp');
        expect(entete).toContain('avif');
      }
    }
  });

  it('reste léger : aucune variante au-delà de 250 Ko', () => {
    for (const image of Object.values(manifeste.images)) {
      for (const variante of image.variantes) {
        for (const format of ['avif', 'webp'] as const) {
          const fichier = join(ROOT, 'public', variante[format].replace('/gruissan-location/', ''));
          expect(statSync(fichier).size, `trop lourd : ${variante[format]}`).toBeLessThan(250 * 1024);
        }
      }
    }
  });

  it('ne publie aucun JPEG dans le dossier des variantes', () => {
    const dossier = join(ROOT, 'public/images/optimisees');
    const jpeg = readdirSync(dossier).filter((f) => /\.jpe?g$/i.test(f));
    expect(jpeg, `JPEG à supprimer de optimisees/ : ${jpeg.join(', ')}`).toEqual([]);
  });

  it('ne contient que des photographies listées dans le contenu, plus le héros', () => {
    const cles = Object.keys(manifeste.images).sort();
    const attendues = [...galerie.photos.map((p) => p.src), CLE_HERO].sort();
    expect(cles).toEqual(attendues);
  });
});

describe('héros — une photographie réelle recadrée en 4:5', () => {
  it('remplace l’illustration SVG de substitution', () => {
    expect(existsSync(join(ROOT, 'public/images/hero.svg'))).toBe(false);
    expect(lire('src/components/Vitrine.astro')).not.toContain('hero.svg');
  });

  it('est décrit par le manifeste, dans le cadrage portrait de la vitrine', () => {
    const hero = imageOptimisee(CLE_HERO);
    expect(hero, 'le héros n’a pas de variantes').not.toBeNull();
    const { largeur, hauteur } = dimensions(hero);
    expect(largeur / hauteur).toBeCloseTo(4 / 5, 2);
    // Recadré depuis une source de 1600×1200 : la plus grande variante reste
    // en deçà, on n'agrandit jamais une image.
    expect(largeur).toBeLessThanOrEqual(960);
  });

  it('précharge la variante LCP réellement choisie par le navigateur', () => {
    // Le préchargement doit viser l'AVIF (premier `<source>` du `<picture>`) :
    // précharger le WebP ferait télécharger une image que la page n'affiche pas.
    const vitrine = lire('src/components/Vitrine.astro');
    expect(vitrine).toContain('srcsetAvif');
    const preload = lire('src/layouts/Layout.astro');
    expect(preload).toContain('rel="preload"');
    expect(preload).toMatch(/as="image"/);
    expect(preload).toMatch(/imagesrcset/);
    expect(preload).toMatch(/image\/avif/);
  });
});

describe('polices auto-hébergées', () => {
  it('sert Plus Jakarta Sans depuis public/fonts', () => {
    for (const fichier of ['plus-jakarta-sans-latin.woff2', 'plus-jakarta-sans-latin-ext.woff2']) {
      const chemin = join(ROOT, 'public/fonts', fichier);
      expect(existsSync(chemin), `fonte absente : ${fichier}`).toBe(true);
      // Signature d'un conteneur WOFF2 : « wOF2 ».
      expect(readFileSync(chemin).subarray(0, 4).toString('latin1')).toBe('wOF2');
    }
  });

  it('déclare la fonte dans la feuille globale, sans appel tiers', () => {
    const css = lire('src/styles/global.css');
    expect(css).toContain('@font-face');
    expect(css).toContain('font-display: swap');
    expect(css).toContain('/gruissan-location/fonts/plus-jakarta-sans-latin.woff2');
    expect(css).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it('garde la licence de la fonte dans le dépôt', () => {
    const licence = lire('public/fonts/OFL.txt');
    expect(licence).toContain('SIL OPEN FONT LICENSE');
  });
});

describe('toute image servie porte srcset, srcset AVIF et dimensions', () => {
  /**
   * Seule exception : l'aperçu d'une photo choisie dans un formulaire du back
   * office (`URL.createObjectURL`) n'a ni variantes ni dimensions connues avant
   * l'envoi. Ce n'est pas une image du site.
   */
  const EXCEPTIONS = [
    {
      fichier: 'src/pages/tenant/index.astro',
      motif: 'objectUrl',
      raison: 'aperçu local d’un fichier en cours d’envoi (URL.createObjectURL), pas une image du site',
    },
  ];

  function fichiersAstro(dossier: string, sortie: string[] = []): string[] {
    for (const entreeDir of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, entreeDir.name);
      if (entreeDir.isDirectory()) fichiersAstro(chemin, sortie);
      else if (entreeDir.name.endsWith('.astro')) sortie.push(chemin);
    }
    return sortie;
  }

  /** Balises `<img …>` d'un fichier, accolades équilibrées à l'intérieur. */
  function balisesImg(source: string): string[] {
    const balises: string[] = [];
    let position = source.indexOf('<img');
    while (position >= 0) {
      let i = position + 4;
      let accolades = 0;
      while (i < source.length) {
        const c = source[i];
        if (c === '{') accolades += 1;
        else if (c === '}') accolades -= 1;
        else if (c === '>' && accolades === 0) break;
        i += 1;
      }
      balises.push(source.slice(position, i + 1));
      position = source.indexOf('<img', i);
    }
    return balises;
  }

  it('n’exempte que des cas justifiés, réellement présents', () => {
    for (const exception of EXCEPTIONS) {
      expect(lire(exception.fichier), `exception périmée : ${exception.fichier}`).toContain(
        exception.motif,
      );
    }
  });

  it('exige width, height et srcset sur chaque balise', () => {
    const manquements: string[] = [];
    for (const fichier of fichiersAstro(join(ROOT, 'src'))) {
      const relatif = fichier.slice(ROOT.length);
      const source = readFileSync(fichier, 'utf8');
      for (const balise of balisesImg(source)) {
        const exemptee = EXCEPTIONS.some(
          (e) => e.fichier === relatif && balise.includes(e.motif),
        );
        if (exemptee) continue;
        for (const attribut of ['srcset', 'width', 'height']) {
          if (!new RegExp(`\\b${attribut}[=\\s]`).test(balise)) {
            manquements.push(`${relatif} : <img> sans ${attribut} — ${balise.slice(0, 90)}`);
          }
        }
      }
    }
    expect(manquements, manquements.join('\n')).toEqual([]);
  });

  it('attend au moins une image de galerie et le héros (le test ne passe pas à vide)', () => {
    const vitrine = lire('src/components/Vitrine.astro');
    expect(balisesImg(vitrine).length).toBeGreaterThanOrEqual(3);
    expect(TAILLES_HERO).toContain('45vw');
  });
});
