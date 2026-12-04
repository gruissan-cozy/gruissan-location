/**
 * Contenu éditorial multilingue — sélection de la bonne langue avec repli.
 *
 * Aucune dépendance Astro : importable par les composants comme par les tests
 * Vitest.
 *
 * Deux fuites de français sont corrigées ici :
 *   1. les sections du guide chargées depuis Supabase ne portent souvent que
 *      `fr` (le back office n'a pas ressaisi les traductions) : le repli doit
 *      se faire **par langue vers le JSON statique**, jamais directement vers
 *      le français de la ligne distante ;
 *   2. les listes `inclus` / `options` de `content/tarifs.json` sont désormais
 *      des objets `{fr, en, es, de}` et non plus des chaînes françaises.
 */
import type { Lang } from '../i18n';

/** Texte multilingue tel qu'il apparaît dans `content/*.json` ou Supabase. */
export type TexteTraduit = Record<string, string>;

/** Section du guide, brute (ligne Supabase ou entrée de `content/guide.json`). */
export interface SectionGuideBrute {
  slug: string;
  titre?: TexteTraduit | null;
  contenu?: TexteTraduit | null;
  icone?: string | null;
  ordre?: number | null;
}

/** Section du guide prête à afficher, dans une seule langue. */
export interface SectionGuideAffichee {
  slug: string;
  titre: string;
  contenu: string;
  icone: string | null;
  ordre: number;
}

/** Valeur non vide pour une langue donnée, sinon chaîne vide. */
function valeur(source: TexteTraduit | null | undefined, lang: Lang): string {
  const brut = source?.[lang];
  return typeof brut === 'string' && brut.trim() ? brut : '';
}

/**
 * Texte d'une section dans la langue demandée.
 *
 * Ordre de repli, strictement : langue de la ligne distante, langue du JSON
 * statique, français de la ligne distante, français du JSON statique. Une
 * traduction statique `en` l'emporte donc sur un corps français venu de
 * Supabase — c'est tout l'objet du correctif.
 */
export function fusionnerTexte(
  ligne: TexteTraduit | null | undefined,
  statique: TexteTraduit | null | undefined,
  lang: Lang,
): string {
  return (
    valeur(ligne, lang) ||
    valeur(statique, lang) ||
    valeur(ligne, 'fr') ||
    valeur(statique, 'fr')
  );
}

/**
 * Fusionne les lignes du guide (Supabase) avec les sections statiques de même
 * slug, et résout chaque texte dans la langue demandée.
 *
 * L'ordre des lignes est conservé : le tri reste à la charge de l'appelant.
 */
export function fusionnerSectionsGuide(
  lignes: SectionGuideBrute[],
  statiques: SectionGuideBrute[],
  lang: Lang,
): SectionGuideAffichee[] {
  const parSlug = new Map(statiques.map((s) => [s.slug, s]));
  return lignes.map((ligne) => {
    const statique = parSlug.get(ligne.slug);
    return {
      slug: ligne.slug,
      // Une section sans aucun titre affiche son slug plutôt qu'un vide.
      titre: fusionnerTexte(ligne.titre, statique?.titre, lang) || ligne.slug,
      contenu: fusionnerTexte(ligne.contenu, statique?.contenu, lang),
      icone: ligne.icone ?? statique?.icone ?? null,
      ordre: ligne.ordre ?? statique?.ordre ?? 0,
    };
  });
}

/**
 * Catalogue réellement publié de la page guide.
 *
 * `content/guide.json` fait foi sur la **liste** des sections : une section
 * ajoutée au fichier est publiée même quand Supabase est configuré (les lignes
 * de `guide_sections` n'écrasent que les textes des slugs déjà présents).
 * Inversement, un slug listé dans `retirees` disparaît, y compris si une ligne
 * subsiste dans le back office : c'est ainsi qu'une section périmée est
 * retirée sans dépendre d'une modification manuelle en production.
 *
 * Les lignes du back office non listées au catalogue sont ignorées : sans ce
 * filtre, une ligne dont le français est seul renseigné afficherait du français
 * sur `/en/`, `/es/` et `/de/`.
 */
export function sectionsPubliees(
  lignes: readonly SectionGuideBrute[],
  statiques: readonly SectionGuideBrute[],
  retirees: readonly string[] = [],
): SectionGuideBrute[] {
  const retires = new Set(retirees);
  const catalogue = new Set(statiques.map((s) => s.slug));
  const retenues = lignes.filter((ligne) => catalogue.has(ligne.slug) && !retires.has(ligne.slug));
  const connus = new Set(retenues.map((ligne) => ligne.slug));
  const manquantes = statiques.filter((s) => !connus.has(s.slug) && !retires.has(s.slug));
  return [...retenues, ...manquantes];
}

/**
 * Libellé d'une entrée tarifaire (`inclus[]`, `options[].nom`) dans la langue
 * demandée, repli sur le français.
 *
 * Les anciennes chaînes plates (format historique, français uniquement) sont
 * rendues telles quelles : aucun texte n'est inventé ni supprimé.
 */
export function libelleTarif(source: TexteTraduit | string | null | undefined, lang: Lang): string {
  if (typeof source === 'string') return source;
  return valeur(source, lang) || valeur(source, 'fr');
}

/** Saison tarifaire réduite à ce dont dépend le prix d'appel. */
export interface SaisonPrix {
  prix_nuit_min?: number | null;
  prix_semaine?: number | null;
}

/**
 * Prix d'appel « à partir de X € la nuit » affiché sur l'accueil.
 *
 * C'est la plus basse des nuits minimales réellement publiées dans
 * `content/tarifs.json` — jamais une moyenne, jamais un montant inventé. Le
 * visiteur voit ainsi un ordre de grandeur avant d'ouvrir le calendrier,
 * sans que l'accueil promette un prix qui n'existe dans aucune saison.
 *
 * `null` quand aucune saison ne porte de prix exploitable : l'appel à l'action
 * s'affiche alors sans montant.
 */
export function prixDepartNuit(saisons: readonly SaisonPrix[] | null | undefined): number | null {
  const prix = (saisons ?? [])
    .map((saison) => saison?.prix_nuit_min)
    .filter((valeurPrix): valeurPrix is number =>
      typeof valeurPrix === 'number' && Number.isFinite(valeurPrix) && valeurPrix > 0,
    );
  return prix.length ? Math.min(...prix) : null;
}

/** Fourchette des prix à la nuit réellement publiés dans `content/tarifs.json`. */
export interface FourchettePrix {
  min: number;
  max: number;
}

/**
 * Fourchette « de X à Y € la nuit » des saisons publiées.
 *
 * Elle alimente le `priceRange` des données structurées : Google n'exploite pas
 * un « €€ » symbolique, alors que la fourchette réelle évite d'annoncer un prix
 * que le logement ne pratique jamais. `null` quand aucune saison n'est chiffrée —
 * aucune fourchette n'est alors inventée.
 */
export function fourchettePrixNuit(
  saisons: readonly SaisonPrix[] | null | undefined,
): FourchettePrix | null {
  const prix = (saisons ?? [])
    .map((saison) => saison?.prix_nuit_min)
    .filter((valeurPrix): valeurPrix is number =>
      typeof valeurPrix === 'number' && Number.isFinite(valeurPrix) && valeurPrix > 0,
    );
  if (!prix.length) return null;
  return { min: Math.min(...prix), max: Math.max(...prix) };
}
