import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LANGUAGES } from '../src/i18n';
import {
  ID_BLOCS_GUIDE,
  cautionEuros,
  formaterDistance,
  formaterDuree,
  horaireValide,
  libelleInclus,
  lienItineraireOsm,
  lignesDistances,
  optionTarif,
  type PointProximite,
} from '../src/lib/acces';

const CONTENT = new URL('../content/', import.meta.url).pathname;
const loadJson = (nom: string) => JSON.parse(readFileSync(`${CONTENT}${nom}`, 'utf8'));

describe('lib/acces.ts — distances', () => {
  it('garde les mètres sous le kilomètre', () => {
    expect(formaterDistance(180, 'fr')).toBe('180 m');
    expect(formaterDistance(450, 'fr')).toBe('450 m');
    expect(formaterDistance(999, 'fr')).toBe('999 m');
  });

  it('passe aux kilomètres avec le séparateur décimal de la langue', () => {
    expect(formaterDistance(14200, 'fr')).toBe('14,2 km');
    expect(formaterDistance(14200, 'en')).toBe('14.2 km');
    expect(formaterDistance(108400, 'de')).toBe('108,4 km');
    expect(formaterDistance(108400, 'es')).toBe('108,4 km');
  });

  it('n’affiche pas de décimale inutile', () => {
    expect(formaterDistance(5000, 'fr')).toBe('5 km');
    expect(formaterDistance(1000, 'en')).toBe('1 km');
  });

  it('ne rend rien pour une valeur absente ou aberrante', () => {
    for (const valeur of [undefined, null, 0, -10, Number.NaN, Number.POSITIVE_INFINITY, '450']) {
      expect(formaterDistance(valeur, 'fr'), String(valeur)).toBe('');
    }
  });
});

describe('lib/acces.ts — durées', () => {
  it('rend les minutes sous l’heure', () => {
    expect(formaterDuree(17)).toBe('17 min');
    expect(formaterDuree(59)).toBe('59 min');
  });

  it('rend les heures pleines et les minutes restantes', () => {
    expect(formaterDuree(60)).toBe('1 h');
    expect(formaterDuree(77)).toBe('1 h 17');
    expect(formaterDuree(120)).toBe('2 h');
  });

  it('ne rend rien pour une durée absente', () => {
    for (const valeur of [undefined, null, 0, -3, Number.NaN]) {
      expect(formaterDuree(valeur), String(valeur)).toBe('');
    }
  });
});

describe('lib/acces.ts — itinéraire OpenStreetMap', () => {
  const residence = { latitude: 43.1076, longitude: 3.0886 };
  const gare = { latitude: 43.1905, longitude: 3.0051 };

  it('construit un lien sans clé d’API, du départ vers l’arrivée', () => {
    const lien = lienItineraireOsm(residence, gare);
    expect(lien).toContain('https://www.openstreetmap.org/directions');
    expect(lien).toContain('engine=fossgis_osrm_car');
    expect(lien).toContain('route=43.1076%2C3.0886%3B43.1905%2C3.0051');
  });

  it('suit le mode demandé', () => {
    expect(lienItineraireOsm(residence, gare, 'walking')).toContain('engine=fossgis_osrm_foot');
    expect(lienItineraireOsm(residence, gare, 'cycling')).toContain('engine=fossgis_osrm_bike');
    expect(lienItineraireOsm(residence, gare, 'driving')).toContain('engine=fossgis_osrm_car');
  });

  it('ne produit aucun lien sans coordonnées exploitables', () => {
    expect(lienItineraireOsm(null, gare)).toBe('');
    expect(lienItineraireOsm(residence, undefined)).toBe('');
    expect(lienItineraireOsm(residence, { latitude: 120, longitude: 3 })).toBe('');
  });
});

describe('lib/acces.ts — tableau des distances du quartier', () => {
  const points = loadJson('proximite.json').points as PointProximite[];

  it('rend une ligne par point, dans l’ordre du fichier', () => {
    const lignes = lignesDistances(points, 'fr');
    expect(lignes).toHaveLength(points.length);
    expect(lignes.map((l) => l.id)).toEqual(points.map((p) => p.id));
  });

  it('reprend exactement les distances publiées dans proximite.json', () => {
    const parId = new Map(points.map((p) => [p.id, p]));
    for (const ligne of lignesDistances(points, 'fr')) {
      const point = parId.get(ligne.id)!;
      expect(ligne.walking, `${ligne.id} : à pied`).toBe(
        formaterDistance(point.routes.walking!.distance_m, 'fr'),
      );
      expect(ligne.driving, `${ligne.id} : en voiture`).toBe(
        formaterDistance(point.routes.driving!.distance_m, 'fr'),
      );
      // La distance à pied de la plage du Grazel est le repère publié sur
      // l'accueil : elle ne peut pas valoir autre chose ici.
      if (ligne.id === 'plage-grazel') expect(ligne.walking).toBe('450 m');
    }
  });

  it('traduit noms et détails dans les quatre langues', () => {
    for (const lang of LANGUAGES) {
      const lignes = lignesDistances(points, lang);
      for (const ligne of lignes) {
        expect(ligne.nom, `${ligne.id} : nom en ${lang}`).toBeTruthy();
        expect(ligne.detail, `${ligne.id} : détail en ${lang}`).toBeTruthy();
      }
    }
  });

  it('supporte une liste vide', () => {
    expect(lignesDistances([], 'fr')).toEqual([]);
    expect(lignesDistances(null, 'fr')).toEqual([]);
  });
});

describe('lib/acces.ts — horaires', () => {
  it('accepte une heure au format HH:MM', () => {
    expect(horaireValide('16:00')).toBe('16:00');
    expect(horaireValide(' 09:30 ')).toBe('09:30');
  });

  it('refuse tout ce qui n’est pas une heure de la journée', () => {
    for (const valeur of ['16 h', '24:00', '12:60', '', '16:0', null, 16, undefined]) {
      expect(horaireValide(valeur), String(valeur)).toBe('');
    }
  });
});

describe('lib/acces.ts — ménage et caution depuis content/tarifs.json', () => {
  const tarifs = loadJson('tarifs.json');

  it('retrouve l’option ménage par son identifiant', () => {
    const menage = optionTarif(tarifs, 'menage');
    expect(menage).not.toBeNull();
    expect(menage!.prix).toBeGreaterThan(0);
    expect(menage!.obligatoire).toBe(true);
    for (const lang of LANGUAGES) {
      expect(menage!.nom[lang], `nom du ménage en ${lang}`).toBeTruthy();
    }
  });

  it('rend le parking inclus dans la langue demandée', () => {
    for (const lang of LANGUAGES) {
      expect(libelleInclus(tarifs, 'parking', lang), `parking en ${lang}`).toBeTruthy();
    }
  });

  it('ne renvoie rien pour un identifiant inconnu', () => {
    expect(optionTarif(tarifs, 'inconnue')).toBeNull();
    expect(optionTarif(undefined, 'menage')).toBeNull();
    expect(libelleInclus(tarifs, 'inconnu', 'fr')).toBe('');
  });

  it('lit la caution dans la même source que le devis', () => {
    expect(cautionEuros(tarifs)).toBe(tarifs.caution);
    expect(cautionEuros({})).toBeNull();
    expect(cautionEuros({ caution: 0 })).toBeNull();
    expect(cautionEuros({ caution: '800' })).toBeNull();
  });
});

describe('lib/acces.ts — ancres des blocs du guide', () => {
  const slugsGuide = loadJson('guide.json').sections.map((s: { slug: string }) => s.slug);

  it('n’entre jamais en collision avec un slug de section du guide', () => {
    // Un doublon d'identifiant casse le sommaire et le HTML : le tableau des
    // distances et le bloc « gares et aéroports » portaient « transports »,
    // déjà pris par la section éditoriale « Arriver sans voiture ».
    for (const id of ID_BLOCS_GUIDE) {
      expect(slugsGuide, `ancre « ${id} » déjà utilisée comme slug du guide`).not.toContain(id);
    }
  });

  it('déclare trois ancres distinctes', () => {
    expect(new Set(ID_BLOCS_GUIDE).size).toBe(ID_BLOCS_GUIDE.length);
    expect(ID_BLOCS_GUIDE).toHaveLength(3);
  });
});

describe('aucune distance inventée dans les textes du guide et de l’accès', () => {
  /** Toutes les distances publiées, en mètres : proximite.json + transports + échangeur. */
  const autorisees = new Set<number>();
  for (const point of loadJson('proximite.json').points) {
    for (const mode of ['walking', 'cycling', 'driving']) {
      const metres = point.routes[mode]?.distance_m;
      if (typeof metres === 'number') autorisees.add(metres);
    }
  }
  const acces = loadJson('acces.json');
  for (const transport of acces.transports) autorisees.add(transport.route.distance_m);
  autorisees.add(acces.voiture.depuis_echangeur_m);

  /** Distances citées dans un texte, converties en mètres. */
  function distancesCitees(texte: string): number[] {
    return [...texte.matchAll(/(\d+(?:[.,]\d+)?)\s*(km|m)\b/gi)].map(([, nombre, unite]) => {
      const valeur = Number(nombre.replace(',', '.'));
      return unite.toLowerCase() === 'km' ? Math.round(valeur * 1000) : Math.round(valeur);
    });
  }

  it('ne cite que des distances mesurées et publiées', () => {
    const textes: Array<{ origine: string; texte: string }> = [];
    for (const section of loadJson('guide.json').sections) {
      for (const [lang, texte] of Object.entries(section.contenu)) {
        textes.push({ origine: `guide.json ${section.slug}.${lang}`, texte: texte as string });
      }
    }
    for (const [champ, traductions] of Object.entries({
      'acces.json residence.acces': acces.residence.acces,
      'acces.json voiture.etapes': acces.voiture.etapes,
      'acces.json voiture.sans_voiture': acces.voiture.sans_voiture,
    })) {
      for (const [lang, texte] of Object.entries(traductions as Record<string, string>)) {
        textes.push({ origine: `${champ}.${lang}`, texte });
      }
    }

    const controlees = new Map(textes.map((t) => [t.origine, distancesCitees(t.texte)]));
    for (const [origine, distances] of controlees) {
      for (const metres of distances) {
        // Une distance tapée à la main (« à 200 m de la supérette ») échoue ici :
        // elle doit venir de proximite.json, d'un transport mesuré ou de l'échangeur déclaré.
        expect(
          autorisees.has(metres),
          `${origine} : ${metres} m ne correspond à aucune distance mesurée`,
        ).toBe(true);
      }
    }
  });

  it('déclare la distance de l’échangeur comme provenant d’une source locale', () => {
    expect(acces.voiture.depuis_echangeur_m).toBe(14000);
    expect(acces.voiture.$note_distance).toMatch(/office de tourisme/);
  });
});

describe('content/acces.json — itinéraires mesurés', () => {
  const acces = loadJson('acces.json');

  it('décrit chaque liaison dans les quatre langues', () => {
    expect(acces.transports.length).toBeGreaterThanOrEqual(3);
    for (const transport of acces.transports) {
      expect(transport.id, 'id manquant').toBeTruthy();
      for (const lang of LANGUAGES) {
        expect(transport.nom[lang], `nom[${lang}] manquant pour ${transport.id}`).toBeTruthy();
        expect(transport.detail[lang], `detail[${lang}] manquant pour ${transport.id}`).toBeTruthy();
      }
    }
  });

  it('porte une distance et une durée sourcées pour chaque liaison routière', () => {
    for (const transport of acces.transports) {
      expect(transport.route, `${transport.id} : itinéraire manquant`).toBeTruthy();
      expect(transport.route.distance_m, `${transport.id} : distance`).toBeGreaterThan(0);
      expect(transport.route.duration_min, `${transport.id} : durée`).toBeGreaterThan(0);
    }
    // La provenance de la mesure est publiée avec les données : sans elle, une
    // distance ne se distingue pas d'une estimation.
    expect(acces.mesure.source).toMatch(/OSRM/);
    expect(acces.mesure.source).toMatch(/OpenStreetMap/);
    expect(acces.mesure.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('garde la gare de Narbonne plus proche que Béziers et l’aéroport de Béziers plus proche que Montpellier', () => {
    const distances: Record<string, number> = Object.fromEntries(
      acces.transports.map((transport: { id: string; route: { distance_m: number } }) => [
        transport.id,
        transport.route.distance_m,
      ]),
    );
    expect(distances['gare-narbonne']).toBeLessThan(distances['gare-beziers']!);
    expect(distances['aeroport-beziers']).toBeLessThan(distances['aeroport-montpellier']!);
  });

  it('publie des horaires d’arrivée et de départ exploitables', () => {
    expect(horaireValide(acces.horaires.arrivee)).toBeTruthy();
    expect(horaireValide(acces.horaires.depart)).toBeTruthy();
  });

  it('écrit les textes libres de l’accès à la résidence dans les quatre langues', () => {
    const textes = {
      'residence.acces': acces.residence.acces,
      'voiture.etapes': acces.voiture.etapes,
      'voiture.sans_voiture': acces.voiture.sans_voiture,
    } as Record<string, Record<string, string>>;
    for (const [champ, traductions] of Object.entries(textes)) {
      for (const lang of LANGUAGES) {
        expect(traductions[lang], `${champ} : ${lang} manquant`).toBeTruthy();
      }
    }
  });
});
