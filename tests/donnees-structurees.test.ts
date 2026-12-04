import { describe, expect, it } from 'vitest';
import site from '../content/site.json';
import tarifs from '../content/tarifs.json';
import acces from '../content/acces.json';
import galerie from '../content/galerie.json';
import { jsonLd } from '../src/lib/confiance';
import {
  MAX_PHOTOS,
  SECTIONS_AVEC_LOGEMENT,
  accueilAbsolu,
  equipementsJsonLd,
  grapheJsonLd,
  identifiantEtablissement,
  identifiantLogement,
  imagesAbsolues,
  logementJsonLd,
  priceRange,
} from '../src/lib/donnees-structurees';
import { seo } from '../src/i18n';

/**
 * Garde des données structurées (refonte, volet 5).
 *
 * Audit de départ (`docs/refonte/audit-prod-2026-12.md`, §2) : `priceRange`
 * valait « €€ », aucune entité `VacationRental` n'existait, et les attributs
 * (équipements, capacité) étaient recopiés dans le layout. Ces tests
 * verrouillent trois propriétés :
 *
 *   1. tout vient de `content/*.json` — aucun prix, équipement ou coordonnée
 *      inventés, aucune contradiction avec ce que la page affiche ;
 *   2. aucune note agrégée sans avis réel (`AggregateRating` vit uniquement
 *      dans le balisage des avis, `src/lib/confiance.ts`) ;
 *   3. seules les pages qui présentent le logement le déclarent.
 */

const PHOTOS = (galerie.photos ?? []).map((photo) => photo.src);

const entrees = {
  site,
  saisons: tarifs.saisons,
  inclus: tarifs.inclus,
  photos: PHOTOS,
  horaires: acces.horaires,
};

type Noeud = Record<string, unknown>;

function noeud(graphe: ReturnType<typeof grapheJsonLd>, type: string): Noeud | undefined {
  return (graphe['@graph'] as Noeud[]).find((n) => n['@type'] === type);
}

const grapheAccueil = grapheJsonLd({ ...entrees, chemin: '/gruissan-location/', lang: 'fr' });

describe('priceRange — un prix réel, jamais « €€ »', () => {
  it('reprend la fourchette des nuits publiées dans content/tarifs.json', () => {
    const nuits = tarifs.saisons.map((saison) => saison.prix_nuit_min);
    expect(priceRange(tarifs.saisons)).toBe(`€${Math.min(...nuits)}–€${Math.max(...nuits)}`);
    expect(priceRange(tarifs.saisons)).toBe('€120–€240');
  });

  it('n’invente aucun montant sans saison chiffrée', () => {
    for (const vide of [[], null, undefined, [{ prix_nuit_min: null }]]) {
      expect(priceRange(vide as never), String(vide)).toBe('');
    }
    // Une seule saison chiffrée s'écrit sans tiret cadratin.
    expect(priceRange([{ prix_nuit_min: 150 }])).toBe('€150');
  });

  it('n’expose plus le symbole « €€ »', () => {
    expect(jsonLd(grapheAccueil)).not.toContain('€€');
  });
});

describe('graphe d’une page qui présente le logement', () => {
  it('déclare LodgingBusiness, VacationRental et WebPage sous un seul contexte', () => {
    expect(grapheAccueil['@context']).toBe('https://schema.org');
    expect((grapheAccueil['@graph'] as Noeud[]).map((n) => n['@type'])).toEqual([
      'LodgingBusiness',
      'VacationRental',
      'WebPage',
    ]);
  });

  it('porte le prix réel sur l’établissement', () => {
    expect(noeud(grapheAccueil, 'LodgingBusiness')?.priceRange).toBe('€120–€240');
  });

  it('décrit le logement avec la capacité et les chambres du contenu', () => {
    const logement = noeud(grapheAccueil, 'VacationRental')!;
    const bien = logement.containsPlace as Noeud;
    expect(bien['@type']).toBe('Apartment');
    expect((bien.occupancy as Noeud).maxValue).toBe(site.capacite);
    expect(bien.numberOfBedrooms).toBe(site.chambres);
    expect((bien.floorSize as Noeud).value).toBe(site.surface_m2);
    expect((bien.floorSize as Noeud).unitCode).toBe('MTK');
  });

  it('ne déclare que des équipements réellement publiés, traduits', () => {
    const noms = ((noeud(grapheAccueil, 'VacationRental')!.containsPlace as Noeud)
      .amenityFeature as Noeud[]).map((a) => a.name);
    expect(noms).toEqual(tarifs.inclus.map((entree) => entree.fr));
    const enAnglais = equipementsJsonLd(tarifs.inclus, 'en').map((a) => a.name);
    expect(enAnglais).toEqual(tarifs.inclus.map((entree) => entree.en));
    // Aucun équipement hors contenu (« Terrasse », « Plage à proximité »…).
    for (const nom of noms) {
      expect(tarifs.inclus.some((entree) => Object.values(entree).includes(nom as string))).toBe(true);
    }
  });

  it('géolocalise le logement avec les coordonnées de content/site.json', () => {
    const geo = noeud(grapheAccueil, 'VacationRental')!.geo as Noeud;
    expect(geo.latitude).toBe(site.latitude);
    expect(geo.longitude).toBe(site.longitude);
    const adresse = noeud(grapheAccueil, 'VacationRental')!.address as Noeud;
    expect(adresse.addressLocality).toBe(site.ville);
    expect(adresse.postalCode).toBe(site.code_postal);
    expect(adresse.addressCountry).toBe('FR');
  });

  it('annonce les horaires d’arrivée et de départ de content/acces.json', () => {
    const logement = noeud(grapheAccueil, 'VacationRental')!;
    expect(logement.checkinTime).toBe(acces.horaires.arrivee);
    expect(logement.checkoutTime).toBe(acces.horaires.depart);
  });

  it('annonce les quatre langues publiées, sans en inventer une cinquième', () => {
    expect(noeud(grapheAccueil, 'VacationRental')!.knowsLanguage).toEqual([
      'fr-FR',
      'en-GB',
      'es-ES',
      'de-DE',
    ]);
  });

  it('relie le logement à son établissement plutôt que de le dupliquer', () => {
    const logement = noeud(grapheAccueil, 'VacationRental')!;
    expect(logement['@id']).toBe(identifiantLogement());
    expect(logement.containedInPlace).toEqual({ '@id': identifiantEtablissement() });
  });

  it('n’émet aucune note agrégée sans avis réel', () => {
    // L'AggregateRating n'existe que dans le balisage des avis, adossé à
    // content/avis.json (vide par défaut) : le graphe n'en porte aucun.
    const serialise = jsonLd(grapheAccueil);
    expect(serialise).not.toContain('AggregateRating');
    expect(serialise).not.toContain('aggregateRating');
    expect(serialise).not.toContain('ratingValue');
  });
});

describe('coordonnées publiées', () => {
  it('omet le téléphone et l’enregistrement mairie tant qu’ils sont vides', () => {
    const etablissement = noeud(grapheAccueil, 'LodgingBusiness')!;
    expect(etablissement.telephone).toBeUndefined();
    expect(noeud(grapheAccueil, 'VacationRental')!.identifier).toBeUndefined();
  });

  it('les publie dès qu’ils sont renseignés', () => {
    const renseigne = {
      ...entrees,
      site: {
        ...site,
        telephone: '+33600000000',
        numero_enregistrement_mairie: '11430-2026-0012',
      },
    };
    expect(logementJsonLd({ ...renseigne, lang: 'fr' }).identifier).toBe('11430-2026-0012');
    const graphe = grapheJsonLd({ ...renseigne, chemin: '/gruissan-location/', lang: 'fr' });
    expect(noeud(graphe, 'LodgingBusiness')!.telephone).toBe('+33600000000');
  });

  it('n’annonce jamais une photographie inexistante', () => {
    const absolues = imagesAbsolues(['/gruissan-location/images/galerie/01-sejour.jpg', 'relatif']);
    expect(absolues).toEqual([
      'https://gruissan-cozy.github.io/gruissan-location/images/galerie/01-sejour.jpg',
    ]);
    expect(imagesAbsolues(Array.from({ length: 12 }, () => '/a.jpg'))).toHaveLength(MAX_PHOTOS);
    expect(imagesAbsolues(null)).toEqual([]);
  });
});

describe('périmètre : pages qui présentent le logement', () => {
  it('déclare le logement sur l’accueil, le guide, la réservation et l’accès', () => {
    for (const section of SECTIONS_AVEC_LOGEMENT) {
      const chemin = `/gruissan-location/${section ? `${section}/` : ''}`;
      const graphe = grapheJsonLd({ ...entrees, chemin, lang: 'fr' });
      const types = (graphe['@graph'] as Noeud[]).map((n) => n['@type']);
      expect(types, chemin).toContain('VacationRental');
      expect(noeud(graphe, 'WebPage')!.about).toEqual({ '@id': identifiantLogement() });
    }
  });

  it('ne déclare aucun logement sur une page légale', () => {
    const graphe = grapheJsonLd({
      ...entrees,
      chemin: '/gruissan-location/mentions-legales/',
      lang: 'fr',
    });
    expect((graphe['@graph'] as Noeud[]).map((n) => n['@type'])).toEqual(['WebPage']);
    expect(noeud(graphe, 'WebPage')!.about).toBeUndefined();
  });
});

describe('WebPage — une page et une langue par entrée', () => {
  it('suit la page et la langue servies', () => {
    const graphe = grapheJsonLd({
      ...entrees,
      chemin: '/gruissan-location/en/guide/',
      lang: 'en',
    });
    const page = noeud(graphe, 'WebPage')!;
    expect(page.url).toBe('https://gruissan-cozy.github.io/gruissan-location/en/guide/');
    expect(page.inLanguage).toBe('en');
    expect(page.name).toBe(seo.en.title);
    expect(page.description).toBe(seo.en.description);
    expect((page.isPartOf as Noeud).url).toBe(accueilAbsolu());
  });

  it('privilégie le titre et la description propres à la page', () => {
    const graphe = grapheJsonLd({
      ...entrees,
      chemin: '/gruissan-location/guide/',
      lang: 'fr',
      titre: 'Guide d’accueil',
      description: 'Le guide du séjour.',
    });
    const page = noeud(graphe, 'WebPage')!;
    expect(page.name).toBe('Guide d’accueil');
    expect(page.description).toBe('Le guide du séjour.');
  });
});

describe('sérialisation', () => {
  it('échappe les chevrons d’un contenu piégé', () => {
    const graphe = grapheJsonLd({
      ...entrees,
      chemin: '/gruissan-location/',
      lang: 'fr',
      titre: '</script><script>alert(1)</script>',
    });
    const sortie = jsonLd(graphe);
    expect(sortie).not.toContain('</script>');
    expect(sortie).toContain('\\u003c');
  });
});
