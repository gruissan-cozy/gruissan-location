import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { APERCUS, HAUTEUR_APERCU, LARGEUR_APERCU, nomApercu } from '../scripts/build-images.mjs';
import { APERCUS_SOCIAUX } from '../src/lib/images';
import { APERCU_PAR_SECTION, PREFIXE_SITE, partagePage } from '../src/lib/seo';

/**
 * Garde des aperçus sociaux (`og:image`), refonte volet 5.
 *
 * Le layout ne servait qu'une image, sur toutes les pages : un lien partagé
 * vers le guide ou le formulaire de réservation affichait la photographie du
 * séjour. Facebook, X, LinkedIn et WhatsApp refusent par ailleurs le SVG et
 * l'AVIF : l'aperçu doit être un JPEG matriciel 1200×630 (ratio 1.91:1).
 *
 * Ces tests verrouillent le contrat : chaque page qui a un sujet visuel a son
 * fichier, c'est un vrai JPEG de 1200×630, il reste léger, et le layout
 * déclare ses dimensions avec le type MIME.
 */

const ROOT = new URL('../', import.meta.url).pathname;
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), 'utf8');

/**
 * Largeur et hauteur d'un JPEG, lues dans le marqueur SOF.
 *
 * On n'ajoute pas `sharp` aux dépendances de test pour deux nombres :
 * le format est stable, un marqueur `SOF0..SOF3 / SOF5..SOF7 / SOF9..SOF11`
 * porte les dimensions aux octets 5 à 8 du segment.
 */
function dimensionsJpeg(buffer: Buffer): { largeur: number; hauteur: number } | null {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return null; // pas un JPEG
  let offset = 2;
  while (offset < buffer.length - 9) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marqueur = buffer[offset + 1];
    const longueur = buffer.readUInt16BE(offset + 2);
    const estSof =
      (marqueur >= 0xc0 && marqueur <= 0xc3) ||
      (marqueur >= 0xc5 && marqueur <= 0xc7) ||
      (marqueur >= 0xc9 && marqueur <= 0xcb);
    if (estSof) {
      return { hauteur: buffer.readUInt16BE(offset + 5), largeur: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + longueur;
  }
  return null;
}

/** Chemin disque d'un aperçu déclaré dans `src/data/apercus.json`. */
const cheminDisque = (url: string) => `public${url.replace(PREFIXE_SITE.slice(0, -1), '')}`;

describe('aperçus sociaux — un par page, produits depuis de vraies photographies', () => {
  it('chaque page à sujet visuel a son aperçu déclaré', () => {
    const cles = Object.values(APERCU_PAR_SECTION);
    expect(new Set(cles).size, 'deux pages partagent la même clé').toBe(cles.length);
    for (const cle of cles) {
      expect(APERCUS_SOCIAUX[cle], `${cle} : aperçu absent du manifeste`).toBeDefined();
    }
    // Le pipeline produit exactement les aperçus déclarés, rien de plus.
    expect(Object.keys(APERCUS_SOCIAUX).sort()).toEqual(Object.keys(APERCUS).sort());
  });

  it('chaque aperçu est un JPEG 1200×630, léger et non vectoriel', () => {
    for (const [cle, apercu] of Object.entries(APERCUS_SOCIAUX)) {
      const chemin = cheminDisque(apercu.url);
      expect(apercu.url.endsWith(nomApercu(cle)), apercu.url).toBe(true);
      expect(apercu.largeur, cle).toBe(LARGEUR_APERCU);
      expect(apercu.hauteur, cle).toBe(HAUTEUR_APERCU);

      const stats = statSync(join(ROOT, chemin));
      expect(stats.isFile(), `${cle} : ${chemin} absent`).toBe(true);
      expect(stats.size, `${cle} : image trop lourde pour un aperçu`).toBeLessThan(300 * 1024);

      const buffer = readFileSync(join(ROOT, chemin));
      expect(buffer.subarray(0, 60).toString('utf8'), `${cle} : SVG déguisé`).not.toContain('<svg');
      const dimensions = dimensionsJpeg(buffer);
      expect(dimensions, `${cle} : le fichier n'est pas un JPEG lisible`).not.toBeNull();
      expect(dimensions!.largeur, cle).toBe(1200);
      expect(dimensions!.hauteur, cle).toBe(630);
    }
  });

  it('chaque aperçu part d’une photographie réelle de la galerie', () => {
    for (const [cle, apercu] of Object.entries(APERCUS_SOCIAUX)) {
      expect(apercu.source, `${cle} : source absente`).toMatch(
        /^\/gruissan-location\/images\/galerie\/[\w-]+\.jpg$/,
      );
      expect(
        statSync(join(ROOT, cheminDisque(apercu.source!))).isFile(),
        `${cle} : photographie source introuvable`,
      ).toBe(true);
    }
  });
});

describe('partagePage — l’aperçu suit la page et la langue', () => {
  it('sert une image différente par page', () => {
    const images = [
      '/gruissan-location/',
      '/gruissan-location/guide/',
      '/gruissan-location/reserver/',
      '/gruissan-location/acces/',
    ].map((chemin) => partagePage(chemin, 'fr').image);
    expect(new Set(images).size, 'toutes les pages partagent la même image').toBe(images.length);
    for (const image of images) expect(image).toMatch(/images\/apercus\/og-[\w-]+\.jpg$/);
  });

  it('garde la même image pour une page traduite, avec son propre texte', () => {
    const fr = partagePage('/gruissan-location/guide/', 'fr');
    const de = partagePage('/gruissan-location/de/guide/', 'de');
    expect(de.image).toBe(fr.image);
    expect(de.imageAlt).not.toBe(fr.imageAlt);
    expect(de.url).not.toBe(fr.url);
  });
});

describe('Layout.astro — balises Open Graph et Twitter', () => {
  const layout = lire('src/layouts/Layout.astro');

  it('déclare type, dimensions et texte alternatif depuis partagePage', () => {
    expect(layout).toContain('content={partage.image}');
    expect(layout).toContain('property="og:image:type" content="image/jpeg"');
    expect(layout).toContain('content={String(partage.imageLargeur)}');
    expect(layout).toContain('content={String(partage.imageHauteur)}');
    expect(layout).toContain('property="og:image:alt" content={partage.imageAlt}');
    expect(layout).toContain('<meta name="twitter:image" content={partage.image} />');
  });

  it('n’épingle plus une image unique en dur', () => {
    expect(layout).not.toContain('og-cover.jpg');
    expect(layout, 'og:image pointe encore sur le SVG').not.toMatch(/ogImage\s*=\s*[^\n]*hero\.svg/);
  });

  it('annonce les variantes de langue en og:locale:alternate', () => {
    expect(layout).toContain('property="og:locale" content={partage.locale}');
    expect(layout).toContain('property="og:locale:alternate" content={locale}');
  });
});
