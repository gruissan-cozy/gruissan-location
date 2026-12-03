import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  DEMI_COTE_CARTE,
  ZOOM_CARTE,
  coordonneesValides,
  lienCarteOsm,
  urlCarteOsm,
} from '../src/lib/carte';

/**
 * Garde de la section « Emplacement » de la refonte
 * (docs/refonte/audit-prod-2026-12.md, §3.2) : une carte réelle, sans clé
 * d'API ni secret, alimentée par les coordonnées de `content/site.json`.
 */

const site = JSON.parse(
  readFileSync(new URL('../content/site.json', import.meta.url).pathname, 'utf8'),
);

describe('coordonneesValides', () => {
  it('accepte les coordonnées publiées par content/site.json', () => {
    expect(coordonneesValides(site)).toBe(true);
  });

  it('refuse une valeur absente, non numérique ou hors bornes', () => {
    expect(coordonneesValides(null)).toBe(false);
    expect(coordonneesValides(undefined)).toBe(false);
    expect(coordonneesValides({})).toBe(false);
    expect(coordonneesValides({ latitude: 43.1 })).toBe(false);
    expect(coordonneesValides({ latitude: '43.1' as unknown as number, longitude: 3.08 })).toBe(false);
    expect(coordonneesValides({ latitude: 91, longitude: 3.08 })).toBe(false);
    expect(coordonneesValides({ latitude: 43.1, longitude: 181 })).toBe(false);
    expect(coordonneesValides({ latitude: Number.NaN, longitude: 3.08 })).toBe(false);
  });

  it('accepte les bornes exactes', () => {
    expect(coordonneesValides({ latitude: -90, longitude: -180 })).toBe(true);
    expect(coordonneesValides({ latitude: 90, longitude: 180 })).toBe(true);
  });
});

describe('urlCarteOsm — carte intégrée', () => {
  it('construit une emprise autour du point, avec marqueur', () => {
    const url = urlCarteOsm({ latitude: 43.5, longitude: 3.5 });
    expect(url).toContain('https://www.openstreetmap.org/export/embed.html?');
    expect(url).toContain('layer=mapnik');
    expect(url).toContain('marker=43.5%2C3.5');
    // 0,006° de part et d'autre : 3.49400 / 3.50600 en longitude,
    // 43.49400 / 43.50600 en latitude.
    expect(url).toContain(`bbox=3.49400%2C43.49400%2C3.50600%2C43.50600`);
  });

  it('respecte l’ordre longitude/latitude attendu par l’API', () => {
    const url = urlCarteOsm({ latitude: 10, longitude: 20 });
    const bbox = new URL(url).searchParams.get('bbox') ?? '';
    const [ouest, sud, est, nord] = bbox.split(',').map(Number);
    expect(ouest).toBeLessThan(est);
    expect(sud).toBeLessThan(nord);
    expect((ouest + est) / 2).toBeCloseTo(20, 4);
    expect((sud + nord) / 2).toBeCloseTo(10, 4);
  });

  it('accepte un demi-côté personnalisé et retombe sur la valeur par défaut sinon', () => {
    expect(urlCarteOsm({ latitude: 43.5, longitude: 3.5 }, 0.01)).toContain(
      'bbox=3.49000%2C43.49000%2C3.51000%2C43.51000',
    );
    for (const invalide of [0, -1, Number.NaN]) {
      expect(urlCarteOsm({ latitude: 43.5, longitude: 3.5 }, invalide)).toBe(
        urlCarteOsm({ latitude: 43.5, longitude: 3.5 }, DEMI_COTE_CARTE),
      );
    }
  });

  it('ne produit rien sans coordonnées exploitables', () => {
    expect(urlCarteOsm(null)).toBe('');
    expect(urlCarteOsm({ latitude: 200, longitude: 3 })).toBe('');
  });
});

describe('lienCarteOsm — sortie plein écran', () => {
  it('pointe le point exact, au zoom du quartier', () => {
    const lien = lienCarteOsm({ latitude: 43.1076, longitude: 3.0886 });
    expect(lien).toBe(`https://www.openstreetmap.org/?mlat=43.1076&mlon=3.0886#map=17/43.1076/3.0886`);
    expect(lien).toContain(`#map=${ZOOM_CARTE}/`);
  });

  it('borne le zoom demandé et ne produit rien sans coordonnées', () => {
    expect(lienCarteOsm({ latitude: 43.1, longitude: 3.0 }, 99)).toContain('#map=17/');
    expect(lienCarteOsm({ latitude: 43.1, longitude: 3.0 }, 12)).toContain('#map=12/');
    expect(lienCarteOsm(undefined)).toBe('');
  });
});
