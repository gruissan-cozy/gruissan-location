/**
 * Métadonnées SEO des pages : titre, adresse canonique et variantes hreflang.
 *
 * Toutes les pages partagent le même layout : sans ces fonctions, chaque
 * sous-page héritait du titre, du canonical et des hreflang de l'accueil.
 * Elles sont pures, couvertes par `tests/seo.test.ts`, et `Layout.astro` se
 * contente de les brancher sur `Astro.url.pathname`.
 */
import { LANGUAGES, seo, type Lang } from '../i18n';
import { CLE_APERCU_DEFAUT, apercuSocial } from './images';

/** Origine publique du site (GitHub Pages) : canonical, `og:url`, données structurées. */
export const ORIGINE_SITE = 'https://gruissan-cozy.github.io';

/** Préfixe de déploiement GitHub Pages (le site ne vit pas à la racine). */
export const PREFIXE_SITE = '/gruissan-location/';

const RACINE_SITE = 'gruissan-location';

/**
 * Sections publiées dans les quatre langues, en plus de l'accueil.
 * `tenant/` et `admin/` n'en font pas partie : aucun hreflang pour elles.
 */
export const SECTIONS_MULTILINGUES = [
  'acces',
  'conditions-generales',
  'confidentialite',
  'guide',
  'mentions-legales',
  'reserver',
] as const;

/** Découpe un chemin sous le préfixe du site ; `null` hors du site. */
function segments(chemin: unknown): string[] | null {
  if (typeof chemin !== 'string') return null;
  const brut = chemin.split(/[?#]/)[0] ?? '';
  const morceaux = brut.split('/').filter(Boolean);
  if (morceaux[0] !== RACINE_SITE) return null;
  return morceaux.slice(1);
}

/**
 * Chemin canonique normalisé : paramètres et ancre retirés, barre finale
 * ajoutée. Un chemin hors du site retombe sur l'accueil.
 */
export function normaliserChemin(chemin: unknown): string {
  const morceaux = segments(chemin);
  if (!morceaux || morceaux.length === 0) return PREFIXE_SITE;
  return `${PREFIXE_SITE}${morceaux.join('/')}/`;
}

/** Adresse absolue publiée dans `<link rel="canonical">` et `og:url`. */
export function adresseCanonique(chemin: unknown, origine: string): string {
  return `${origine.replace(/\/+$/, '')}${normaliserChemin(chemin)}`;
}

/** Langue et section déduites d'un chemin de page. */
export interface PageSeo {
  lang: Lang;
  /** `''` pour l'accueil, sinon `guide`, `mentions-legales`… */
  section: string;
  /** Vrai si la page existe vraiment dans les quatre langues. */
  multilingue: boolean;
}

/** Analyse un chemin de page ; `null` quand il sort du site. */
export function analyserChemin(chemin: unknown): PageSeo | null {
  const morceaux = segments(chemin);
  if (!morceaux) return null;
  const reste = [...morceaux];
  let lang: Lang = 'fr';
  const premier = reste[0];
  if (premier && (LANGUAGES as readonly string[]).includes(premier)) {
    lang = premier as Lang;
    reste.shift();
  }
  const section = reste.join('/');
  const multilingue =
    section === '' || (SECTIONS_MULTILINGUES as readonly string[]).includes(section);
  return { lang, section, multilingue };
}

/** Adresse d'une section dans une langue donnée. */
export function cheminLangue(lang: Lang, section = ''): string {
  const prefixeLangue = lang === 'fr' ? '' : `${lang}/`;
  return `${PREFIXE_SITE}${prefixeLangue}${section ? `${section}/` : ''}`;
}

/** Lien `hreflang` prêt à rendre. */
export interface LienLangue {
  hreflang: string;
  href: string;
}

/**
 * Variantes linguistiques d'une page : les quatre langues plus `x-default`.
 * Vide pour une page qui n'existe que dans une langue (`tenant/`, `admin/`) :
 * annoncer une traduction inexistante enverrait Google vers une 404.
 */
export function alternativesLangues(chemin: unknown): LienLangue[] {
  const page = analyserChemin(chemin);
  if (!page || !page.multilingue) return [];
  return [
    ...LANGUAGES.map((lang) => ({ hreflang: lang, href: cheminLangue(lang, page.section) })),
    { hreflang: 'x-default', href: cheminLangue('fr', page.section) },
  ];
}

/**
 * Titre du document : celui de la page quand elle en fournit un, sinon le
 * titre SEO de la langue (accueil). Une chaîne vide ou faite d'espaces ne
 * compte pas comme un titre.
 */
export function titrePage(titre: unknown, repli: string): string {
  const valeur = typeof titre === 'string' ? titre.trim() : '';
  return valeur || repli;
}

/**
 * Description du document : même règle que le titre, appliquée au résumé
 * propre à la page (sous-titre d'une page légale, du guide, du formulaire).
 */
export function descriptionPage(description: unknown, repli: string): string {
  return titrePage(description, repli);
}

/**
 * Aperçu social d'une section : la clé du pipeline d'images (`src/data/apercus.json`).
 *
 * L'accueil, le guide, le formulaire de réservation et la page « Accès & arrivée »
 * ont chacun leur photographie ; les pages légales retombent sur celle de
 * l'accueil — elles n'ont pas de sujet visuel propre et une image inventée
 * serait pire qu'un aperçu générique.
 */
export const APERCU_PAR_SECTION: Record<string, string> = {
  '': 'accueil',
  acces: 'acces',
  guide: 'guide',
  reserver: 'reserver',
};

/** Clé d'aperçu d'une section (`accueil` pour une section inconnue). */
export function cleApercu(section: string): string {
  return APERCU_PAR_SECTION[section] ?? CLE_APERCU_DEFAUT;
}

/**
 * Métadonnées de partage d'une page (Open Graph + carte Twitter).
 *
 * Elles suivent la page réellement servie ET sa langue : titre, description,
 * adresse, image et locale sont ceux de la page, pas ceux de l'accueil. Les
 * autres langues sont annoncées en `og:locale:alternate`, uniquement quand la
 * page existe vraiment dans les quatre langues (`tenant/`, `admin/`).
 */
export interface PartagePage {
  titre: string;
  description: string;
  /** Adresse absolue de la page (identique au canonical). */
  url: string;
  /** Adresse absolue de l'aperçu, ou `''` si le pipeline ne l'a pas produit. */
  image: string;
  imageLargeur: number;
  imageHauteur: number;
  imageAlt: string;
  /** Locale Open Graph de la langue de la page (`fr_FR`). */
  locale: string;
  /** Locales des trois autres langues, pour une page multilingue. */
  localesAlternees: string[];
}

/**
 * Partage social d'une page. `titre` et `description` sont ceux de la page
 * (repli sur ceux de la langue, c'est-à-dire l'accueil) : la même fonction sert
 * le `<title>` et les balises `og:`.
 */
export function partagePage(
  chemin: unknown,
  lang: Lang,
  titre?: string,
  description?: string,
  origine: string = ORIGINE_SITE,
): PartagePage {
  const page = analyserChemin(chemin);
  const section = page?.section ?? '';
  const langue = page?.lang ?? lang;
  const apercu = apercuSocial(cleApercu(section));
  const metaTitre = titrePage(titre, seo[langue].title);
  const localesAlternees = page?.multilingue
    ? LANGUAGES.filter((autre) => autre !== langue).map((autre) => seo[autre].ogLocale)
    : [];

  return {
    titre: metaTitre,
    description: descriptionPage(description, seo[langue].description),
    url: adresseCanonique(chemin, origine),
    image: apercu ? `${origine.replace(/\/+$/, '')}${apercu.url}` : '',
    imageLargeur: apercu?.largeur ?? 0,
    imageHauteur: apercu?.hauteur ?? 0,
    imageAlt: metaTitre,
    locale: seo[langue].ogLocale,
    localesAlternees,
  };
}
