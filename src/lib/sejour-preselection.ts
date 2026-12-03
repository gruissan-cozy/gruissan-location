/**
 * Présélection d'un séjour plausible depuis le calendrier de la vitrine.
 *
 * DÉFAUT CORRIGÉ (refonte, volet 3 — audit `docs/refonte/audit-prod-2026-12.md`
 * §2 ligne « Calendrier ») : chaque jour libre pointait vers la TOTALITÉ de la
 * plage libre. En décembre, les 31 jours renvoyaient donc vers la même demande
 * de 31 nuits, ce qui ne correspond à aucun séjour réel.
 *
 * RÈGLE : un clic sur un jour libre propose un séjour type de
 * `NUITS_SEJOUR_TYPE` nuits à partir de ce jour, borné
 *   - vers le haut par la fin de la plage libre RÉELLE (on ne propose jamais
 *     une nuit occupée) — voir `plageEtendue`, qui repousse la plage au-delà du
 *     mois affiché avant de la borner ;
 *   - vers le bas par les nuits minimum de la saison du jour d'arrivée
 *     (`content/tarifs.json`, règle déjà appliquée par `src/lib/pricing.ts`).
 * Si la plage libre restante est plus courte que le minimum de la saison, la
 * plage entière est proposée : le formulaire /reserver signale alors le minimum
 * non atteint, ce qui reste plus honnête qu'un lien mort.
 *
 * Module PUR : aucune dépendance au DOM, au réseau ou à Supabase. La
 * disponibilité n'est PAS recalculée ici : elle vient des plages produites par
 * `src/lib/calendrier.ts` (`plagesOccupees` — séjours + `calendar_blocks`),
 * seule source de vérité décidée dans
 * `docs/roadmap/2026-11-reservation-disponibilites.md`. Ce module n'ajoute
 * aucune troisième source : il ne fait que choisir des dates DANS une plage
 * qu'on lui donne.
 *
 * Convention de dates : `plage.debut` / `plage.fin` sont les bornes INCLUSES
 * des nuits libres (convention de `src/lib/calendrier.ts`), donc le départ
 * proposé est le lendemain de la dernière nuit retenue (`depart` EXCLUSIF,
 * convention hôtelière de `sejours`).
 */

import { estDateIsoValide } from './confiance';
import { ajouterJours, etatDuJour, type Plage } from './calendrier';
import { nightsBetween, seasonIdForDate, type Saison } from './pricing';

/** Nuits proposées par défaut : un séjour type d'une semaine. */
export const NUITS_SEJOUR_TYPE = 7;

/** Horizon de recherche d'une plage libre, en jours (au-delà d'un an). */
const HORIZON_JOURS = 370;

/**
 * Nuits libres contiguës, bornes INCLUSES — c'est-à-dire `debut`/`fin` de
 * `Plage` (src/lib/calendrier.ts) sans l'état, dont cette présélection n'a pas
 * besoin : elle ne reçoit que des plages déjà jugées libres.
 */
export interface PlageNuits {
  debut: string;
  fin: string;
}

/** Séjour proposé au visiteur. */
export interface SejourPreselectionne {
  /** Jour cliqué, ISO « AAAA-MM-JJ » : première nuit du séjour. */
  arrivee: string;
  /** Jour de départ, ISO, EXCLUSIF (le logement est libéré ce jour-là). */
  depart: string;
  /** Nombre de nuits du séjour proposé. */
  nuits: number;
  /** Nuits minimum de la saison du jour d'arrivée. */
  nuitsMin: number;
}

export interface OptionsPreselection {
  /** Nuits visées (séjour type). Défaut : `NUITS_SEJOUR_TYPE`. */
  nuitsVisees?: number;
  /**
   * Nuits minimum applicables à un jour d'arrivée donné. Défaut : 1 (aucune
   * contrainte). Voir `nuitsMinDepuisSaisons`.
   */
  nuitsMin?: (jour: string) => number;
}

/** Nombre de nuits minimum d'une saison, ou 1 si la valeur est inutilisable. */
function nuitsMinDe(valeur: unknown): number {
  const n = Number(valeur);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
}

/**
 * Résolveur « nuits minimum » à partir des saisons de `content/tarifs.json`.
 *
 * La saison retenue est celle du jour d'arrivée (`seasonIdForDate`, règle de
 * `src/lib/pricing.ts`) : une arrivée en juillet impose donc les 7 nuits de la
 * haute saison.
 */
export function nuitsMinDepuisSaisons(
  saisons: ReadonlyArray<Pick<Saison, 'id' | 'nuits_min'>> | null | undefined,
): (jour: string) => number {
  const liste = saisons ?? [];
  return (jour: string) => {
    const saison = liste.find((s) => s?.id === seasonIdForDate(jour));
    return nuitsMinDe(saison?.nuits_min);
  };
}

/** Nuits visées du séjour type, toujours ≥ 1. */
function nuitsViseesDe(valeur: unknown): number {
  return Math.max(1, Math.floor(Number(valeur ?? NUITS_SEJOUR_TYPE) || 0));
}

/**
 * Plage libre RÉELLE entourant `jour`, à partir de la plage bornée au mois
 * affiché.
 *
 * POURQUOI : `construireMois` (src/lib/calendrier.ts) découpe `plageLibre` aux
 * jours du mois rendu. Une plage qui s'arrête au 31 janvier alors que février
 * est libre faisait proposer 2 nuits le 30 janvier (le minimum tout juste
 * atteint) et UNE seule nuit le 31 — exactement ce que la présélection devait
 * éviter. On repousse donc `fin` tant que le lendemain est libre dans
 * `plagesOccupees`, jusqu'à couvrir le séjour type (nuits visées ou minimum de
 * la saison du jour d'arrivée), et jamais au-delà.
 *
 * `plagesOccupees` est la MÊME source que le calendrier (séjours +
 * `calendar_blocks`, voir `plagesOccupees`) : aucune disponibilité n'est
 * inventée ici. Un jour « partiel » n'est pas « libre » : l'extension s'arrête
 * dessus, comme la grille qui n'en fait pas un lien.
 *
 * Retourne la plage inchangée si elle est déjà assez longue, `null` si elle est
 * absente.
 */
export function plageEtendue(
  jour: string,
  plage: PlageNuits | null | undefined,
  plagesOccupees: ReadonlyArray<Plage>,
  options: OptionsPreselection = {},
): PlageNuits | null {
  if (!plage) return null;
  if (!estDateIsoValide(jour) || !estDateIsoValide(plage.debut) || !estDateIsoValide(plage.fin)) {
    return plage;
  }
  if (plage.fin < plage.debut || jour < plage.debut || jour > plage.fin) return plage;

  // Dernière nuit qui aurait un intérêt pour un séjour type : au-delà, le
  // séjour est déjà plein et étendre ne changerait rien.
  const utiles = Math.max(
    nuitsViseesDe(options.nuitsVisees),
    Math.max(1, Math.floor(Number(options.nuitsMin?.(jour) ?? 1) || 0)),
  );
  const borne = ajouterJours(jour, utiles - 1);

  let fin = plage.fin;
  while (fin < borne) {
    const suivant = ajouterJours(fin, 1);
    if (etatDuJour(suivant, plagesOccupees) !== 'libre') break;
    fin = suivant;
  }
  return { debut: plage.debut, fin };
}

/**
 * Séjour proposé pour un clic sur `jour`, à l'intérieur de la plage libre
 * `plage` (bornes incluses).
 *
 * Retourne `null` si le jour ne peut pas être une arrivée : date invalide,
 * plage absente ou incohérente, jour hors de la plage, ou aucune nuit
 * disponible à partir de ce jour.
 */
export function sejourPreselectionne(
  jour: string,
  plage: PlageNuits | null | undefined,
  options: OptionsPreselection = {},
): SejourPreselectionne | null {
  if (!estDateIsoValide(jour) || !plage) return null;
  if (!estDateIsoValide(plage.debut) || !estDateIsoValide(plage.fin)) return null;
  if (plage.fin < plage.debut) return null;
  if (jour < plage.debut || jour > plage.fin) return null;

  // Nuits réellement disponibles : la dernière nuit libre est `plage.fin`, donc
  // le départ au plus tardif est le lendemain de cette borne.
  const disponibles = nightsBetween(jour, ajouterJours(plage.fin, 1));
  if (disponibles < 1) return null;

  const visees = nuitsViseesDe(options.nuitsVisees);
  const minimum = Math.max(1, Math.floor(Number(options.nuitsMin?.(jour) ?? 1) || 0));
  const nuits = Math.min(Math.max(visees, minimum), disponibles);

  return {
    arrivee: jour,
    depart: ajouterJours(jour, nuits),
    nuits,
    nuitsMin: minimum,
  };
}

/**
 * Premier séjour proposable à partir de `aujourdHui` : premier jour libre, puis
 * `sejourPreselectionne` sur la plage libre contiguë qui le suit.
 *
 * Sert de valeur par défaut au bandeau de devis de l'accueil (aucune date en
 * dur, aucune disponibilité inventée : `plages` vient de `chargerDisponibilites`).
 */
export function premierSejourLibre(
  plages: ReadonlyArray<Plage>,
  aujourdHui: string,
  options: OptionsPreselection = {},
): SejourPreselectionne | null {
  if (!estDateIsoValide(aujourdHui)) return null;

  let debut: string | null = null;
  for (let i = 0; i < HORIZON_JOURS; i++) {
    const jour = ajouterJours(aujourdHui, i);
    if (etatDuJour(jour, plages) === 'libre') {
      debut = jour;
      break;
    }
  }
  if (!debut) return null;

  let fin = debut;
  for (let i = 1; i < HORIZON_JOURS; i++) {
    const jour = ajouterJours(debut, i);
    if (etatDuJour(jour, plages) !== 'libre') break;
    fin = jour;
  }

  return sejourPreselectionne(debut, { debut, fin }, options);
}
