/**
 * Page « Accès & arrivée » et blocs pratiques du guide : logique pure.
 *
 * Aucune dépendance Astro, importable par les composants comme par les tests.
 *
 * Deux principes, hérités du reste du dépôt :
 *
 *   1. **Aucune distance n'est écrite dans un gabarit.** Les itinéraires
 *      mesurés vivent dans `content/acces.json` (calcul OSRM sur les données
 *      OpenStreetMap) et les cheminements à pied dans `content/proximite.json`.
 *      Ce module ne fait que les formater dans la langue de la page ;
 *   2. **Une valeur douteuse ne s'affiche pas.** Un horaire mal saisi ou une
 *      coordonnée aberrante donnent une chaîne vide : le rendu omet alors la
 *      ligne au lieu de publier une heure ou un lien qui ne mène nulle part.
 */
import type { Lang } from '../i18n';
import type { TexteTraduit } from './contenu';
import type { Coordonnees } from './carte';
import { coordonneesValides } from './carte';

/** Point du quartier tel que publié par `content/proximite.json`. */
export interface PointProximite {
  id: string;
  nom: TexteTraduit;
  detail: TexteTraduit;
  routes: Record<string, { distance_m?: number; duration_min?: number } | undefined>;
}

/** Une ligne du tableau des distances réelles, déjà formatée. */
export interface LigneDistance {
  id: string;
  nom: string;
  detail: string;
  walking: string;
  cycling: string;
  driving: string;
}

/** Liaison gare ou aéroport telle que publiée par `content/acces.json`. */
export interface Transport {
  id: string;
  nom: TexteTraduit;
  detail: TexteTraduit;
  coordonnees?: Coordonnees;
  route?: { distance_m?: number; duration_min?: number } | null;
}

/**
 * Ancres des blocs pratiques ajoutés à la page guide, sous les sections
 * éditoriales. Une ancre ne doit jamais porter le même identifiant qu'un slug
 * de `content/guide.json` : un doublon casse le sommaire et le HTML.
 */
export const ID_BLOCS_GUIDE = ['distances', 'gares-aeroports', 'pratique'] as const;

/** Modes d'itinéraire OpenStreetMap nommés par le produit, pas par l'API. */
export type ModeItineraire = 'walking' | 'cycling' | 'driving';

/** Moteurs de calcul d'itinéraire exposés par openstreetmap.org. */
const MOTEURS_OSM: Record<ModeItineraire, string> = {
  walking: 'fossgis_osrm_foot',
  cycling: 'fossgis_osrm_bike',
  driving: 'fossgis_osrm_car',
};

/** Séparateur décimal de la langue : virgule partout sauf en anglais. */
function separateurDecimal(lang: Lang): string {
  return lang === 'en' ? '.' : ',';
}

/** Un nombre exploitable : fini et positif ou nul. */
function nombreValide(valeur: unknown): valeur is number {
  return typeof valeur === 'number' && Number.isFinite(valeur) && valeur >= 0;
}

/**
 * Distance lisible : mètres sous le kilomètre, kilomètres au-delà, avec une
 * décimale seulement si elle apprend quelque chose (« 5 km », pas « 5,0 km »).
 * Une valeur absente, négative ou non numérique donne une chaîne vide.
 */
export function formaterDistance(metres: unknown, lang: Lang): string {
  if (!nombreValide(metres) || metres === 0) return '';
  if (metres < 1000) return `${Math.round(metres)} m`;
  const kilometres = metres / 1000;
  const arrondi = Math.round(kilometres * 10) / 10;
  const texte = Number.isInteger(arrondi)
    ? String(arrondi)
    : arrondi.toFixed(1).replace('.', separateurDecimal(lang));
  return `${texte} km`;
}

/**
 * Durée lisible : minutes sous l'heure, sinon « 1 h 48 ». Une durée absente ou
 * nulle donne une chaîne vide (« 0 min » n'informe personne).
 */
export function formaterDuree(minutes: unknown): string {
  if (!nombreValide(minutes) || minutes === 0) return '';
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const heures = Math.floor(total / 60);
  const reste = total % 60;
  return reste === 0 ? `${heures} h` : `${heures} h ${String(reste).padStart(2, '0')}`;
}

/**
 * Lien d'itinéraire OpenStreetMap entre deux points, dans le mode demandé.
 *
 * Le service est gratuit et sans clé (mêmes données ODbL que la carte de la
 * vitrine). Chaîne vide dès qu'un des deux points n'est pas exploitable : le
 * rendu n'affiche alors aucun lien plutôt qu'un lien cassé.
 */
export function lienItineraireOsm(
  depart: Partial<Coordonnees> | null | undefined,
  arrivee: Partial<Coordonnees> | null | undefined,
  mode: ModeItineraire = 'driving',
): string {
  if (!coordonneesValides(depart) || !coordonneesValides(arrivee)) return '';
  const moteur = MOTEURS_OSM[mode] ?? MOTEURS_OSM.driving;
  const point = (c: Coordonnees) => `${c.latitude}%2C${c.longitude}`;
  return `https://www.openstreetmap.org/directions?engine=${moteur}&route=${point(depart)}%3B${point(arrivee)}`;
}

/** Texte d'un champ multilingue dans la langue demandée, repli sur le français. */
function texte(source: TexteTraduit | null | undefined, lang: Lang): string {
  const valeur = source?.[lang];
  if (typeof valeur === 'string' && valeur.trim()) return valeur.trim();
  const repli = source?.fr;
  return typeof repli === 'string' ? repli.trim() : '';
}

/**
 * Tableau des distances réelles du quartier, une ligne par point, dans l'ordre
 * publié par `content/proximite.json`.
 *
 * Les trois modes sont formatés même quand la page n'en affiche qu'un : le tri
 * et le choix des colonnes restent au gabarit. Une durée manquante laisse la
 * cellule vide — elle n'est jamais remplacée par une estimation.
 */
export function lignesDistances(
  points: readonly PointProximite[] | null | undefined,
  lang: Lang,
): LigneDistance[] {
  return (points ?? []).map((point) => ({
    id: point.id,
    nom: texte(point.nom, lang),
    detail: texte(point.detail, lang),
    walking: formaterDistance(point.routes?.walking?.distance_m, lang),
    cycling: formaterDistance(point.routes?.cycling?.distance_m, lang),
    driving: formaterDistance(point.routes?.driving?.distance_m, lang),
  }));
}

/**
 * Horaire publiable au format `HH:MM`, ou chaîne vide.
 *
 * Un « 16 h » saisi à la main, une heure hors bornes ou une valeur absente ne
 * sont jamais publiés : la page omet l'heure et invite à la confirmer.
 */
export function horaireValide(valeur: unknown): string {
  if (typeof valeur !== 'string') return '';
  const correspondance = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(valeur.trim());
  return correspondance ? valeur.trim() : '';
}

/** Option tarifaire de `content/tarifs.json` résolue par son identifiant. */
export interface OptionTarif {
  id: string;
  nom: TexteTraduit;
  prix?: number;
  obligatoire?: boolean;
}

/**
 * Option tarifaire portant cet identifiant (`menage`, `velos`, `plage`…).
 *
 * La recherche se fait par `id` et non par le libellé : renommer une option
 * dans les quatre langues ne doit pas faire disparaître la mention de ménage
 * de la page d'arrivée.
 */
export function optionTarif(tarifs: unknown, id: string): OptionTarif | null {
  const options = (tarifs as { options?: unknown })?.options;
  if (!Array.isArray(options)) return null;
  const trouvee = options.find(
    (option): option is OptionTarif =>
      Boolean(option) && typeof option === 'object' && (option as OptionTarif).id === id,
  );
  return trouvee ?? null;
}

/**
 * Libellé d'un élément inclus dans le tarif (`parking`, `wifi`…) dans la langue
 * demandée, ou chaîne vide. Sert à afficher « parking privatif inclus » sans
 * recopier le texte ni risquer de le désynchroniser de `content/tarifs.json`.
 */
export function libelleInclus(
  tarifs: unknown,
  id: string,
  lang: Lang,
): string {
  const inclus = (tarifs as { inclus?: unknown })?.inclus;
  if (!Array.isArray(inclus)) return '';
  const trouve = inclus.find(
    (element): element is TexteTraduit =>
      Boolean(element) && typeof element === 'object' && (element as TexteTraduit).id === id,
  );
  return trouve ? texte(trouve, lang) : '';
}

/**
 * Montant de la caution en euros, ou `null`.
 *
 * La caution vit dans `content/tarifs.json` : la page d'arrivée l'affiche
 * depuis cette unique source pour ne pas annoncer un montant différent de
 * celui du devis et des conditions générales.
 */
export function cautionEuros(tarifs: unknown): number | null {
  const caution = (tarifs as { caution?: unknown })?.caution;
  return typeof caution === 'number' && Number.isFinite(caution) && caution > 0 ? caution : null;
}
