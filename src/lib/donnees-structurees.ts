/**
 * Données structurées schema.org du site — `VacationRental`, `LodgingBusiness`
 * et `WebPage`.
 *
 * L'audit de production (`docs/refonte/audit-prod-2026-12.md`, §2 « Données
 * structurées ») relevait trois manques : un `priceRange` symbolique (« €€ »)
 * au lieu d'un prix réel, aucune entité `VacationRental` — le type que Google
 * exploite pour une location de vacances — et des attributs recopiés dans le
 * layout plutôt que tirés du contenu.
 *
 * Règles tenues ici, toutes vérifiées par `tests/donnees-structurees.test.ts` :
 *
 *   1. **Rien n'est inventé.** Chaque valeur vient de `content/*.json` :
 *      capacité et chambres de `site.json`, prix des `saisons` de `tarifs.json`,
 *      équipements de ses `inclus`, horaires d'`acces.json`, photographies de
 *      `galerie.json`. Un champ absent du contenu n'est pas émis.
 *   2. **Aucune note agrégée ici.** L'`AggregateRating` vit dans le balisage des
 *      avis (`src/lib/confiance.ts`), qui ne le produit que pour des avis réels
 *      et encore publiables. Deux notes pour un même logement annonceraient
 *      deux chiffres différents : on n'en émet qu'une, et seulement si elle est
 *      adossée à des avis.
 *   3. **Aucune contradiction avec la page.** Une donnée structurée n'apparaît
 *      que sur les pages qui présentent le logement (`SECTIONS_AVEC_LOGEMENT`) ;
 *      une page légale ne déclare pas une location qu'elle ne montre pas.
 *
 * Aucune dépendance Astro : le module est importable par `Layout.astro` comme
 * par les tests Vitest, et le layout se contente de sérialiser le résultat.
 */
import { LANGUAGES, seo, type Lang } from '../i18n';
import { fourchettePrixNuit, libelleTarif, type SaisonPrix, type TexteTraduit } from './contenu';
import { ORIGINE_SITE, adresseCanonique, analyserChemin, cheminLangue } from './seo';

/**
 * Sections qui présentent réellement le logement, et portent donc l'entité
 * `VacationRental` : l'accueil, le guide d'accueil, le formulaire de réservation
 * et la page « Accès & arrivée ». Les pages légales (`mentions-legales`,
 * `conditions-generales`, `confidentialite`) n'en font pas partie.
 */
export const SECTIONS_AVEC_LOGEMENT = ['', 'acces', 'guide', 'reserver'] as const;

/** Code BCP 47 employé par schema.org pour chaque langue publiée. */
export const LANGUES_SCHEMA: Record<Lang, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  es: 'es-ES',
  de: 'de-DE',
};

/** Identité de l'établissement, telle que publiée dans `content/site.json`. */
export interface CoordonneesLogement {
  nom: string;
  ville: string;
  region: string;
  capacite: number;
  chambres: number;
  surface_m2?: number;
  adresse_ligne: string;
  code_postal: string;
  numero_enregistrement_mairie?: string;
  telephone?: string;
  email?: string;
  latitude?: number;
  longitude?: number;
}

/** Contenu éditorial dont dépendent les données structurées. */
export interface EntreesLogement {
  site: CoordonneesLogement;
  /** Saisons de `content/tarifs.json` : source du `priceRange`. */
  saisons?: readonly SaisonPrix[];
  /** Équipements inclus, traduits (`content/tarifs.json`, clé `inclus`). */
  inclus?: readonly TexteTraduit[];
  /** Photographies publiées (chemins publics de `content/galerie.json`). */
  photos?: readonly string[];
  /** Horaires d'arrivée et de départ (`content/acces.json`, clé `horaires`). */
  horaires?: { arrivee?: string; depart?: string } | null;
}

/** Entrées du graphe d'une page. */
export interface EntreesGraphe extends EntreesLogement {
  chemin?: unknown;
  lang: Lang;
  /** Titre de la page (repli : celui de la langue). */
  titre?: string;
  /** Description de la page (repli : celle de la langue). */
  description?: string;
  origine?: string;
}

/** Nombre maximal de photographies annoncées (Google en recommande plusieurs). */
export const MAX_PHOTOS = 8;

function racine(origine: string): string {
  return origine.replace(/\/+$/, '');
}

/** Adresse absolue de l'accueil, dans une langue donnée. */
export function accueilAbsolu(origine = ORIGINE_SITE, lang: Lang = 'fr'): string {
  return `${racine(origine)}${cheminLangue(lang)}`;
}

/** Identifiant stable de l'établissement (« Gruissan Cozy ») dans le graphe. */
export function identifiantEtablissement(origine = ORIGINE_SITE): string {
  return `${accueilAbsolu(origine)}#etablissement`;
}

/** Identifiant stable du logement (l'appartement) dans le graphe. */
export function identifiantLogement(origine = ORIGINE_SITE): string {
  return `${accueilAbsolu(origine)}#logement`;
}

/** Équipements traduits, prêts pour `amenityFeature`. Un libellé vide est écarté. */
export function equipementsJsonLd(inclus: readonly TexteTraduit[] | null | undefined, lang: Lang) {
  return (inclus ?? [])
    .map((entree) => libelleTarif(entree, lang).trim())
    .filter(Boolean)
    .map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true }));
}

/** Photographies en adresses absolues, plafonnées à `MAX_PHOTOS`. */
export function imagesAbsolues(
  photos: readonly string[] | null | undefined,
  origine = ORIGINE_SITE,
  max = MAX_PHOTOS,
): string[] {
  return (photos ?? [])
    .filter((src): src is string => typeof src === 'string' && src.startsWith('/'))
    .slice(0, max)
    .map((src) => `${racine(origine)}${src}`);
}

/** Adresse postale du logement (`PostalAddress`). */
export function adresseJsonLd(site: CoordonneesLogement) {
  return {
    '@type': 'PostalAddress',
    streetAddress: site.adresse_ligne,
    postalCode: site.code_postal,
    addressLocality: site.ville,
    addressRegion: site.region,
    addressCountry: 'FR',
  };
}

/** Coordonnées géographiques, ou `null` quand le contenu ne les fournit pas. */
export function geoJsonLd(site: CoordonneesLogement) {
  const { latitude, longitude } = site;
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { '@type': 'GeoCoordinates', latitude, longitude };
}

/** Prix à la nuit réellement publiés, en fourchette lisible par Google. */
export function priceRange(saisons: readonly SaisonPrix[] | null | undefined): string {
  const fourchette = fourchettePrixNuit(saisons);
  if (!fourchette) return '';
  return fourchette.min === fourchette.max
    ? `€${fourchette.min}`
    : `€${fourchette.min}–€${fourchette.max}`;
}

/**
 * Entité `VacationRental` : le logement lui-même, avec les attributs que Google
 * demande pour un résultat enrichi de location de vacances (capacité, chambres,
 * équipements, géolocalisation, horaires, langues) et le lien vers son
 * établissement.
 */
export function logementJsonLd(entrees: EntreesLogement & { lang: Lang; origine?: string }) {
  const { site, inclus, horaires, lang } = entrees;
  const origine = entrees.origine ?? ORIGINE_SITE;
  const geo = geoJsonLd(site);
  const amenagements = equipementsJsonLd(inclus, lang);
  const enregistrement = site.numero_enregistrement_mairie?.trim();

  return {
    '@type': 'VacationRental',
    '@id': identifiantLogement(origine),
    name: site.nom,
    url: accueilAbsolu(origine),
    ...(enregistrement ? { identifier: enregistrement } : {}),
    image: imagesAbsolues(entrees.photos, origine),
    address: adresseJsonLd(site),
    ...(geo ? { geo } : {}),
    ...(horaires?.arrivee ? { checkinTime: horaires.arrivee } : {}),
    ...(horaires?.depart ? { checkoutTime: horaires.depart } : {}),
    knowsLanguage: LANGUAGES.map((autre) => LANGUES_SCHEMA[autre]),
    containedInPlace: { '@id': identifiantEtablissement(origine) },
    containsPlace: {
      '@type': 'Apartment',
      occupancy: { '@type': 'QuantitativeValue', maxValue: site.capacite },
      numberOfBedrooms: site.chambres,
      ...(site.surface_m2 && site.surface_m2 > 0
        ? {
            floorSize: {
              '@type': 'QuantitativeValue',
              value: site.surface_m2,
              unitCode: 'MTK',
            },
          }
        : {}),
      ...(amenagements.length ? { amenityFeature: amenagements } : {}),
    },
    potentialAction: {
      '@type': 'ReserveAction',
      target: `${racine(origine)}${cheminLangue(lang, 'reserver')}`,
    },
  };
}

/**
 * Entité `LodgingBusiness` : l'établissement qui exploite le logement. C'est
 * elle qui porte le `priceRange` (propriété de `LocalBusiness` chez schema.org)
 * et les coordonnées publiées. Le téléphone et l'e-mail ne sont émis que
 * lorsqu'ils sont réellement renseignés : aucune coordonnée inventée.
 */
export function etablissementJsonLd(
  entrees: EntreesLogement & { lang: Lang; origine?: string },
) {
  const { site } = entrees;
  const origine = entrees.origine ?? ORIGINE_SITE;
  const geo = geoJsonLd(site);
  const prix = priceRange(entrees.saisons);
  const telephone = site.telephone?.trim();
  const email = site.email?.trim();

  return {
    '@type': 'LodgingBusiness',
    '@id': identifiantEtablissement(origine),
    name: 'Gruissan Cozy',
    url: accueilAbsolu(origine),
    ...(prix ? { priceRange: prix } : {}),
    ...(telephone ? { telephone } : {}),
    ...(email ? { email } : {}),
    address: adresseJsonLd(site),
    ...(geo ? { geo } : {}),
    ...(imagesAbsolues(entrees.photos, origine, 1).length
      ? { image: imagesAbsolues(entrees.photos, origine, 1)[0] }
      : {}),
  };
}

/**
 * Entité `WebPage` : la page réellement servie, dans sa langue, rattachée au
 * site. Elle déclare le logement en `about` quand la page le présente.
 */
export function pageWebJsonLd(entrees: EntreesGraphe & { avecLogement: boolean }) {
  const { lang } = entrees;
  const origine = entrees.origine ?? ORIGINE_SITE;
  const url = adresseCanonique(entrees.chemin, origine);
  const titre = entrees.titre?.trim() || seo[lang].title;
  const description = entrees.description?.trim() || seo[lang].description;

  return {
    '@type': 'WebPage',
    '@id': url,
    url,
    name: titre,
    description,
    inLanguage: lang,
    isPartOf: {
      '@type': 'WebSite',
      name: 'Gruissan Cozy',
      url: accueilAbsolu(origine),
      inLanguage: LANGUAGES.map((autre) => LANGUES_SCHEMA[autre]),
    },
    ...(entrees.avecLogement ? { about: { '@id': identifiantLogement(origine) } } : {}),
  };
}

/**
 * Graphe complet d'une page : `[LodgingBusiness, VacationRental, WebPage]` sur
 * une page qui présente le logement, `[WebPage]` ailleurs. Un seul
 * `@context` : les nœuds se référencent par `@id`, donc Google les relie sans
 * répéter les données.
 */
export function grapheJsonLd(entrees: EntreesGraphe) {
  const page = analyserChemin(entrees.chemin);
  const section = page?.section ?? '';
  const avecLogement =
    page !== null && (SECTIONS_AVEC_LOGEMENT as readonly string[]).includes(section);

  const noeuds: Record<string, unknown>[] = [];
  if (avecLogement) {
    noeuds.push(etablissementJsonLd(entrees), logementJsonLd(entrees));
  }
  noeuds.push(pageWebJsonLd({ ...entrees, avecLogement }));

  return { '@context': 'https://schema.org', '@graph': noeuds };
}
