import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import tarifsData from '../content/tarifs.json';
import siteData from '../content/site.json';
import { configDevis, devisInstantane } from '../src/lib/devis-site';
import { computeQuote } from '../src/lib/pricing';
import { nuitsMinDepuisSaisons, sejourPreselectionne } from '../src/lib/sejour-preselection';

/**
 * Prix identique sur l'accueil, le calendrier et /reserver.
 *
 * Défaut visé : trois surfaces qui recalculent chacune leurs entrées de devis
 * (saisons, taux, plafond, capacité) finissent par annoncer des prix
 * différents pour les mêmes dates. Ici, `configDevis` est la SEULE
 * construction : ces tests vérifient le résultat, puis verrouillent la source
 * des composants pour qu'aucune surface ne réintroduise son propre mapping.
 */

const ROOT = new URL('../', import.meta.url).pathname;
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), 'utf8');

const CAPACITE = siteData.capacite;
const configFr = configDevis(tarifsData, CAPACITE, 'fr');

describe('configDevis — construction unique des entrées', () => {
  it('reprend les trois saisons de content/tarifs.json', () => {
    expect(configFr.saisons.map((s) => s.id)).toEqual(['haute', 'moyenne', 'basse']);
    expect(configFr.saisons.map((s) => s.prix_semaine)).toEqual([1450, 1050, 690]);
    expect(configFr.saisons.map((s) => s.nuits_min)).toEqual([7, 3, 2]);
  });

  it('reprend la caution, le taux de taxe et son plafond du contenu', () => {
    expect(configFr.caution).toBe(tarifsData.caution);
    expect(configFr.taxeSejour).toBe(tarifsData.taxe_sejour_par_nuit_personne);
    expect(configFr.plafondTaxe).toBe(tarifsData.plafond_par_nuit_et_personne);
    expect(configFr.capacite).toBe(CAPACITE);
  });

  it('traduit les libellés de saison sans toucher aux montants', () => {
    const en = configDevis(tarifsData, CAPACITE, 'en');
    expect(en.saisons[0].periode).toBe('July – August');
    expect(en.saisons.map((s) => s.prix_semaine)).toEqual(
      configFr.saisons.map((s) => s.prix_semaine),
    );
  });

  it('rend un taux absent explicitement incalculable, jamais une valeur inventée', () => {
    const sansTaxe = configDevis({ ...tarifsData, taxe_sejour_par_nuit_personne: null }, CAPACITE, 'fr');
    expect(sansTaxe.taxeSejour).toBeNull();
    const devis = devisInstantane(sansTaxe, {
      arrivee: '2027-07-10',
      depart: '2027-07-17',
      adultes: 2,
    });
    expect(devis?.taxeSejourDetail.calculable).toBe(false);
    expect(devis?.taxeSejour).toBe(0);
  });
});

describe('devisInstantane — même prix sur les trois surfaces', () => {
  const sejours = [
    { arrivee: '2027-07-10', depart: '2027-07-17', adultes: 2, mineurs: 0 },
    { arrivee: '2026-12-01', depart: '2026-12-08', adultes: 4, mineurs: 2 },
    { arrivee: '2027-06-28', depart: '2027-07-05', adultes: 2, mineurs: 0 },
  ];

  it('donne le total de computeQuote, sans recalcul parallèle', () => {
    for (const sejour of sejours) {
      const partage = devisInstantane(configFr, sejour);
      const direct = computeQuote({
        checkIn: sejour.arrivee,
        checkOut: sejour.depart,
        adults: sejour.adultes,
        minors: sejour.mineurs,
        capacite: CAPACITE,
        saisons: tarifsData.saisons,
        packs: [],
        caution: tarifsData.caution,
        taxeSejourParNuitPersonne: tarifsData.taxe_sejour_par_nuit_personne,
        plafondTaxeParNuitPersonne: tarifsData.plafond_par_nuit_et_personne,
      });
      expect(partage?.total, `${sejour.arrivee} → ${sejour.depart}`).toBe(direct?.total);
    }
  });

  it('annonce le même montant quelle que soit la langue de la page', () => {
    const totaux = (['fr', 'en', 'es', 'de'] as const).map(
      (lang) =>
        devisInstantane(configDevis(tarifsData, CAPACITE, lang), {
          arrivee: '2027-07-10',
          depart: '2027-07-17',
          adultes: 2,
        })?.total,
    );
    expect(new Set(totaux).size).toBe(1);
  });

  it('chiffre au même prix les dates présélectionnées depuis le calendrier', () => {
    const nuitsMin = nuitsMinDepuisSaisons(tarifsData.saisons);
    const sejour = sejourPreselectionne(
      '2026-12-01',
      { debut: '2026-12-01', fin: '2026-12-31' },
      { nuitsMin },
    );
    expect(sejour).not.toBeNull();

    // Bandeau de l'accueil (aucune option) et page /reserver (aucune option
    // cochée) sur les dates issues du calendrier.
    const accueil = devisInstantane(configFr, {
      arrivee: sejour!.arrivee,
      depart: sejour!.depart,
      adultes: 2,
      mineurs: 0,
    });
    const reserver = devisInstantane(configFr, {
      arrivee: sejour!.arrivee,
      depart: sejour!.depart,
      adultes: 2,
      mineurs: 0,
      packs: [],
    });
    expect(accueil?.total).toBe(reserver?.total);
    expect(accueil?.nights).toBe(sejour!.nuits);
  });

  it('renvoie null pour des dates incohérentes ou une capacité dépassée', () => {
    expect(
      devisInstantane(configFr, { arrivee: '2027-07-17', depart: '2027-07-10', adultes: 2 }),
    ).toBeNull();
    expect(
      devisInstantane(configFr, {
        arrivee: '2027-07-10',
        depart: '2027-07-17',
        adultes: 4,
        mineurs: 4,
      }),
    ).toBeNull();
  });
});

describe('composants — une seule construction des entrées de devis', () => {
  it('l’accueil et /reserver passent par configDevis + devisInstantane', () => {
    for (const composant of ['src/components/Vitrine.astro', 'src/components/Reservation.astro']) {
      const source = lire(composant);
      expect(source, `${composant} doit importer la configuration partagée`).toMatch(
        /from '\.\.\/lib\/devis-site'/,
      );
      expect(source, `${composant} doit construire sa configuration via configDevis`).toContain(
        'configDevis(',
      );
      expect(source, `${composant} doit chiffrer via devisInstantane`).toContain(
        'devisInstantane(',
      );
      // Aucune surface ne reconstruit ses propres prix de saison.
      expect(source, `${composant} ne doit plus mapper les prix de saison`).not.toContain(
        'prix_semaine: s.prix_semaine',
      );
    }
  });
});
