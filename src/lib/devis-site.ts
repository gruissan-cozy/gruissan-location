/**
 * Devis instantané partagé par les trois surfaces qui affichent un prix :
 * le bandeau de l'accueil (`src/components/Vitrine.astro`), les dates
 * préremplies par le calendrier de la vitrine, et le formulaire `/reserver/`
 * (`src/components/Reservation.astro`).
 *
 * POURQUOI CE MODULE : le calcul vivait dans `src/lib/pricing.ts` (logique
 * pure, déjà testée), mais chaque surface construisait SES PROPRES entrées
 * (saisons, caution, taux de taxe, plafond, capacité). Deux constructions qui
 * dérivent d'un cheveu donnent deux prix différents pour les mêmes dates — le
 * visiteur voit alors « 1 466 € » sur l'accueil et « 1 480 € » sur la page de
 * réservation. Ici, la construction des entrées est UNIQUE : `configDevis`
 * (contenu éditorial → configuration sérialisable) puis `devisInstantane`
 * (configuration + demande → devis). Les trois surfaces n'ont plus le droit de
 * coder leur propre mapping, et `tests/devis-site.test.ts` le vérifie.
 *
 * Aucune donnée de disponibilité ici : le prix ne dépend que des dates et des
 * voyageurs. La disponibilité reste tranchée par `src/lib/calendrier.ts` et
 * `src/lib/reservation-disponibilite.ts` (source unique décidée dans
 * `docs/roadmap/2026-11-reservation-disponibilites.md`).
 */

import type { Lang } from '../i18n';
import { libelleTarif } from './contenu';
import {
  computeQuote,
  normalizePlafondTaxe,
  normalizeTauxTaxe,
  type Devis,
  type PackSelection,
  type Saison,
} from './pricing';

/** Saison telle qu'écrite dans `content/tarifs.json`. */
export interface SaisonContenu {
  id?: unknown;
  periode?: unknown;
  periode_i18n?: Record<string, string> | null;
  prix_semaine?: unknown;
  prix_nuit_min?: unknown;
  nuits_min?: unknown;
  note?: unknown;
  note_i18n?: Record<string, string> | null;
}

/** Bloc tarifaire de `content/tarifs.json` (seules les clés lues ici). */
export interface TarifsContenu {
  saisons?: SaisonContenu[];
  caution?: unknown;
  taxe_sejour_par_nuit_personne?: unknown;
  plafond_par_nuit_et_personne?: unknown;
}

/**
 * Configuration sérialisable du devis : exactement ce dont `devisInstantane`
 * a besoin, déjà normalisé. C'est elle qui est écrite en JSON dans la page
 * (balises `devis-cfg` / `booking-cfg`) puis relue par les scripts client.
 */
export interface ConfigDevis {
  /** Saisons publiées, libellés déjà dans la langue de la page. */
  saisons: Saison[];
  /** Capacité du logement (`content/site.json`) : au-delà, aucun devis. */
  capacite: number;
  caution: number;
  /** Taux de taxe de séjour, ou `null` s'il n'est pas exploitable. */
  taxeSejour: number | null;
  /** Plafond « meublé non classé », ou `null` (aucun plafond appliqué). */
  plafondTaxe: number | null;
}

/** Nombre exploitable (fini, positif), sinon 0. */
function nombre(valeur: unknown): number {
  const n = Number(valeur);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Construit la configuration du devis depuis le contenu éditorial.
 *
 * `lang` ne change QUE les libellés de saison : les montants sont identiques
 * dans les quatre langues (même `content/tarifs.json` pour toutes les pages).
 */
export function configDevis(
  tarifs: TarifsContenu,
  capacite: number,
  lang: Lang,
): ConfigDevis {
  const saisons: Saison[] = (tarifs.saisons ?? []).map((saison) => ({
    id: String(saison.id ?? ''),
    periode: libelleTarif(saison.periode_i18n, lang) || String(saison.periode ?? ''),
    prix_semaine: nombre(saison.prix_semaine),
    prix_nuit_min: nombre(saison.prix_nuit_min),
    nuits_min: Math.max(1, Math.floor(nombre(saison.nuits_min) || 1)),
    note: libelleTarif(saison.note_i18n, lang) || String(saison.note ?? ''),
  }));

  return {
    saisons,
    capacite: Math.max(0, Math.floor(Number(capacite) || 0)),
    caution: nombre(tarifs.caution),
    taxeSejour: normalizeTauxTaxe(
      tarifs.taxe_sejour_par_nuit_personne as number | string | null | undefined,
    ),
    plafondTaxe: normalizePlafondTaxe(
      tarifs.plafond_par_nuit_et_personne as number | string | null | undefined,
    ),
  };
}

/** Demande dont dépend le prix : dates, voyageurs, options cochées. */
export interface DemandeDevis {
  /** Arrivée, ISO « AAAA-MM-JJ ». */
  arrivee: string;
  /** Départ, ISO, EXCLUSIF (convention hôtelière de `sejours`). */
  depart: string;
  /** Adultes (assujettis à la taxe de séjour). */
  adultes: number;
  /** Mineurs (exonérés). */
  mineurs?: number;
  /** Options cochées sur /reserver ; aucune par défaut. */
  packs?: PackSelection[];
}

/**
 * Devis instantané à partir de la configuration partagée.
 * Retourne `null` si les dates ou le nombre de voyageurs ne permettent aucun
 * devis (voir `computeQuote`).
 */
export function devisInstantane(
  config: ConfigDevis,
  demande: DemandeDevis,
): Devis | null {
  return computeQuote({
    checkIn: demande.arrivee,
    checkOut: demande.depart,
    adults: demande.adultes,
    minors: demande.mineurs ?? 0,
    capacite: config.capacite,
    saisons: config.saisons,
    packs: demande.packs ?? [],
    caution: config.caution,
    // `null` explicite = taux absent → montant « non calculable » annoncé par
    // l'interface. On ne retombe JAMAIS sur une valeur approchante.
    taxeSejourParNuitPersonne: config.taxeSejour,
    plafondTaxeParNuitPersonne: config.plafondTaxe,
  });
}
