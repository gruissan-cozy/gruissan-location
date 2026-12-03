import { describe, expect, it } from 'vitest';
import tarifsData from '../content/tarifs.json';
import dispoJson from '../content/disponibilites.json';
import {
  NUITS_SEJOUR_TYPE,
  nuitsMinDepuisSaisons,
  plageEtendue,
  premierSejourLibre,
  sejourPreselectionne,
} from '../src/lib/sejour-preselection';
import { construireMois } from '../src/lib/calendrier';
import { plagesDepuisJson } from '../src/lib/disponibilites';
import type { Plage } from '../src/lib/calendrier';

/**
 * Garde du défaut corrigé en refonte (volet 3) : chaque jour libre pointait
 * vers la TOTALITÉ de la plage libre. En décembre, les 31 liens préremplissaient
 * 1er → 31 décembre, soit 31 nuits — un séjour qui n'existe pas.
 *
 * La règle verrouillée ici : un séjour type de 7 nuits depuis le jour cliqué,
 * borné par les nuits minimum de la saison et par la fin de la plage libre.
 */

const saisons = tarifsData.saisons;
const nuitsMin = nuitsMinDepuisSaisons(saisons);

/** Plage libre de tout décembre 2026. */
const DECEMBRE: Plage = { debut: '2026-12-01', fin: '2026-12-31', etat: 'libre' };

describe('sejourPreselectionne — séjour type sur une plage libre', () => {
  it('propose 7 nuits depuis le jour cliqué, jamais la plage entière', () => {
    expect(sejourPreselectionne('2026-12-01', DECEMBRE, { nuitsMin })).toEqual({
      arrivee: '2026-12-01',
      depart: '2026-12-08',
      nuits: NUITS_SEJOUR_TYPE,
      nuitsMin: 2, // décembre = basse saison
    });
  });

  it('n’est plus le défaut mesuré en production (31 nuits identiques)', () => {
    const plages = new Set(
      [...Array(31)].map((_, i) => {
        const jour = `2026-12-${String(i + 1).padStart(2, '0')}`;
        return `${sejourPreselectionne(jour, DECEMBRE, { nuitsMin })?.arrivee}|${
          sejourPreselectionne(jour, DECEMBRE, { nuitsMin })?.depart
        }`;
      }),
    );
    // 25 liens distincts au minimum (les 6 derniers jours butent sur la fin de
    // plage et se rejoignent) : plus aucun mois de 31 liens identiques.
    expect(plages.size).toBeGreaterThan(20);
  });

  it('borne le départ à la fin de la plage libre (jamais une nuit occupée)', () => {
    expect(sejourPreselectionne('2026-12-28', DECEMBRE, { nuitsMin })).toEqual({
      arrivee: '2026-12-28',
      depart: '2027-01-01',
      nuits: 4,
      nuitsMin: 2,
    });
    // Dernier jour libre : une seule nuit possible.
    expect(sejourPreselectionne('2026-12-31', DECEMBRE, { nuitsMin })).toEqual({
      arrivee: '2026-12-31',
      depart: '2027-01-01',
      nuits: 1,
      nuitsMin: 2,
    });
  });

  it('propose la plage entière quand elle est plus courte que le minimum de la saison', () => {
    const plage: Plage = { debut: '2027-07-10', fin: '2027-07-12', etat: 'libre' };
    const sejour = sejourPreselectionne('2027-07-10', plage, { nuitsMin });
    expect(sejour).toEqual({
      arrivee: '2027-07-10',
      depart: '2027-07-13',
      nuits: 3,
      nuitsMin: 7, // haute saison : le formulaire signalera le minimum
    });
  });

  it('respecte un minimum supérieur au séjour type', () => {
    const plage: Plage = { debut: '2027-07-10', fin: '2027-08-31', etat: 'libre' };
    const sejour = sejourPreselectionne('2027-07-10', plage, { nuitsVisees: 3, nuitsMin });
    expect(sejour?.nuits).toBe(7);
    expect(sejour?.depart).toBe('2027-07-17');
  });

  it('accepte un séjour type explicite', () => {
    const sejour = sejourPreselectionne('2026-12-01', DECEMBRE, {
      nuitsVisees: 2,
      nuitsMin,
    });
    expect(sejour).toEqual({
      arrivee: '2026-12-01',
      depart: '2026-12-03',
      nuits: 2,
      nuitsMin: 2,
    });
  });

  it('applique le minimum de moyenne saison (juin / septembre)', () => {
    const sejour = sejourPreselectionne(
      '2027-09-15',
      { debut: '2027-09-10', fin: '2027-09-20' },
      { nuitsVisees: 2, nuitsMin },
    );
    expect(sejour?.nuits).toBe(3); // minimum de la moyenne saison
    expect(sejour?.depart).toBe('2027-09-18');
  });
});

describe('sejourPreselectionne — cas limites', () => {
  it('refuse un jour hors de la plage libre', () => {
    expect(sejourPreselectionne('2026-11-30', DECEMBRE, { nuitsMin })).toBeNull();
    expect(sejourPreselectionne('2027-01-01', DECEMBRE, { nuitsMin })).toBeNull();
  });

  it('refuse les plages absentes, vides ou inversées', () => {
    expect(sejourPreselectionne('2026-12-01', null, { nuitsMin })).toBeNull();
    expect(
      sejourPreselectionne('2026-12-01', { debut: '', fin: '' }, { nuitsMin }),
    ).toBeNull();
    expect(
      sejourPreselectionne('2026-12-10', { debut: '2026-12-10', fin: '2026-12-01' }, { nuitsMin }),
    ).toBeNull();
  });

  it('refuse une date d’arrivée invalide', () => {
    expect(sejourPreselectionne('pas-une-date', DECEMBRE, { nuitsMin })).toBeNull();
    expect(sejourPreselectionne('2026-02-30', DECEMBRE, { nuitsMin })).toBeNull();
  });

  it('n’impose aucune nuit minimum par défaut', () => {
    const sejour = sejourPreselectionne(
      '2027-07-10',
      { debut: '2027-07-10', fin: '2027-07-11' },
      { nuitsVisees: 1 },
    );
    expect(sejour).toEqual({
      arrivee: '2027-07-10',
      depart: '2027-07-11',
      nuits: 1,
      nuitsMin: 1,
    });
  });
});

describe('plageEtendue — la plage libre réelle dépasse le mois affiché', () => {
  // `construireMois` découpe `plageLibre` aux jours du mois rendu : sans
  // extension, un clic le 30 janvier ne voyait que le 31 et proposait 1 nuit.
  const HIVER_LIBRE: Plage = { debut: '2026-12-01', fin: '2027-02-28', etat: 'libre' };
  const PLAGE_JANVIER: Plage = { debut: '2027-01-01', fin: '2027-01-31', etat: 'libre' };
  const PLAGE_FIN_DECEMBRE: Plage = { debut: '2026-12-28', fin: '2026-12-31', etat: 'libre' };

  it('repousse la fin de plage dans le mois suivant libre', () => {
    const etendue = plageEtendue('2027-01-30', PLAGE_JANVIER, [HIVER_LIBRE], { nuitsMin });
    expect(etendue).toEqual({ debut: '2027-01-01', fin: '2027-02-05' });
  });

  it('propose enfin un séjour au-dessus du minimum de la saison (31 janvier)', () => {
    // Défaut relevé en revue : la plage bornée au mois donnait 1 nuit, sous le
    // minimum de 2 nuits de la basse saison.
    expect(sejourPreselectionne('2027-01-31', PLAGE_JANVIER, { nuitsMin })?.nuits).toBe(1);
    const sejour = sejourPreselectionne(
      '2027-01-31',
      plageEtendue('2027-01-31', PLAGE_JANVIER, [HIVER_LIBRE], { nuitsMin }),
      { nuitsMin },
    );
    expect(sejour?.nuits).toBe(NUITS_SEJOUR_TYPE);
    expect(sejour?.depart).toBe('2027-02-07');
  });

  it('enjambe la fin d’année (28 décembre → 4 janvier)', () => {
    const sejour = sejourPreselectionne(
      '2026-12-28',
      plageEtendue('2026-12-28', PLAGE_FIN_DECEMBRE, [HIVER_LIBRE], { nuitsMin }),
      { nuitsMin },
    );
    expect(sejour).toEqual({
      arrivee: '2026-12-28',
      depart: '2027-01-04',
      nuits: NUITS_SEJOUR_TYPE,
      nuitsMin: 2,
    });
  });

  it('s’arrête sur la première nuit occupée', () => {
    const occupe: Plage = { debut: '2027-02-01', fin: '2027-03-31', etat: 'occupe' };
    const etendue = plageEtendue('2027-01-28', PLAGE_JANVIER, [occupe], { nuitsMin });
    expect(etendue?.fin).toBe('2027-01-31');
    expect(sejourPreselectionne('2027-01-28', etendue, { nuitsMin })?.nuits).toBe(4);
  });

  it('s’arrête aussi sur un jour « sur demande » (partiel)', () => {
    const partiel: Plage = { debut: '2027-02-01', fin: '2027-02-28', etat: 'partiel' };
    expect(plageEtendue('2027-01-28', PLAGE_JANVIER, [partiel], { nuitsMin })?.fin).toBe(
      '2027-01-31',
    );
  });

  it('ne va pas au-delà du séjour type, même si tout est libre', () => {
    const plage: Plage = { debut: '2027-01-01', fin: '2027-01-02', etat: 'libre' };
    expect(plageEtendue('2027-01-01', plage, [HIVER_LIBRE], { nuitsMin })?.fin).toBe('2027-01-07');
    // Un séjour type explicite borne l'extension en conséquence.
    expect(plageEtendue('2027-01-01', plage, [HIVER_LIBRE], { nuitsVisees: 3 })?.fin).toBe(
      '2027-01-03',
    );
  });

  it('laisse une plage déjà assez longue inchangée et refuse l’absence de plage', () => {
    expect(plageEtendue('2026-12-01', DECEMBRE, [], { nuitsMin })).toEqual({
      debut: '2026-12-01',
      fin: '2026-12-31',
    });
    expect(plageEtendue('2026-12-01', null, [HIVER_LIBRE], { nuitsMin })).toBeNull();
  });
});

describe('intégration calendrier → présélection (repli JSON de disponibilités)', () => {
  // Bout en bout, sur les données réellement livrées : janvier ET février 2027
  // sont libres, mais `construireMois` coupe la plage au dernier jour du mois.
  const plages = plagesDepuisJson(dispoJson);

  it('le 31 janvier propose un vrai séjour malgré la plage coupée au mois', () => {
    const mois = construireMois(2027, 1, plages, { aujourdHui: '2026-12-04' });
    const jour = mois.jours.find((j) => j.iso === '2027-01-31');
    expect(jour?.plageLibre?.fin).toBe('2027-01-31'); // bornée au mois affiché

    const sejour = sejourPreselectionne(
      jour!.iso,
      plageEtendue(jour!.iso, jour!.plageLibre, plages, { nuitsMin }),
      { nuitsMin },
    );
    expect(sejour).toEqual({
      arrivee: '2027-01-31',
      depart: '2027-02-07',
      nuits: NUITS_SEJOUR_TYPE,
      nuitsMin: 2,
    });
  });

  it('ne propose jamais une plage entière : chaque jour a son propre départ', () => {
    const mois = construireMois(2027, 2, plages, { aujourdHui: '2026-12-04' });
    const departs = new Set(
      mois.jours
        .filter((j) => j.plageLibre)
        .map(
          (j) =>
            sejourPreselectionne(
              j.iso,
              plageEtendue(j.iso, j.plageLibre, plages, { nuitsMin }),
              { nuitsMin },
            )?.depart,
        ),
    );
    expect(departs.size).toBeGreaterThan(20);
  });
});

describe('nuitsMinDepuisSaisons', () => {
  it('lit le minimum de la saison du jour d’arrivée', () => {
    expect(nuitsMin('2027-07-15')).toBe(7); // haute
    expect(nuitsMin('2027-08-01')).toBe(7);
    expect(nuitsMin('2027-06-10')).toBe(3); // moyenne
    expect(nuitsMin('2027-09-20')).toBe(3);
    expect(nuitsMin('2026-12-01')).toBe(2); // basse
  });

  it('retombe sur 1 quand la saison ou la valeur manque', () => {
    expect(nuitsMinDepuisSaisons(null)('2027-07-15')).toBe(1);
    expect(nuitsMinDepuisSaisons([])('2027-07-15')).toBe(1);
    expect(
      nuitsMinDepuisSaisons([{ id: 'haute', nuits_min: 0 }])('2027-07-15'),
    ).toBe(1);
  });
});

describe('premierSejourLibre — valeur par défaut du bandeau de devis', () => {
  it('part du premier jour libre et propose un séjour type', () => {
    const sejour = premierSejourLibre([], '2026-12-01', { nuitsMin });
    expect(sejour).toEqual({
      arrivee: '2026-12-01',
      depart: '2026-12-08',
      nuits: 7,
      nuitsMin: 2,
    });
  });

  it('saute les jours occupés et s’arrête à la fin de la plage libre', () => {
    const sejour = premierSejourLibre(
      [{ debut: '2026-12-01', fin: '2026-12-09', etat: 'occupe' }],
      '2026-12-01',
      { nuitsMin },
    );
    // 10 décembre est le premier jour libre ; la plage suivante va jusqu'au 31.
    expect(sejour?.arrivee).toBe('2026-12-10');
    expect(sejour?.depart).toBe('2026-12-17');
  });

  it('reste borné par la fin de la plage libre', () => {
    const sejour = premierSejourLibre(
      [{ debut: '2026-12-06', fin: '2026-12-31', etat: 'occupe' }],
      '2026-12-01',
      { nuitsMin },
    );
    expect(sejour).toEqual({
      arrivee: '2026-12-01',
      depart: '2026-12-06',
      nuits: 5,
      nuitsMin: 2,
    });
  });

  it('ne propose rien quand tout est occupé sur l’horizon', () => {
    expect(
      premierSejourLibre(
        [{ debut: '2026-01-01', fin: '2030-12-31', etat: 'occupe' }],
        '2026-12-01',
        { nuitsMin },
      ),
    ).toBeNull();
  });

  it('refuse une date de référence invalide', () => {
    expect(premierSejourLibre([], 'pas-une-date', { nuitsMin })).toBeNull();
  });
});
