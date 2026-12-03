import { describe, expect, it } from 'vitest';
import tarifsData from '../content/tarifs.json';
import {
  NUITS_SEJOUR_TYPE,
  nuitsMinDepuisSaisons,
  premierSejourLibre,
  sejourPreselectionne,
} from '../src/lib/sejour-preselection';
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
