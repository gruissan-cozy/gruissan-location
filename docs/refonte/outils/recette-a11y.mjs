#!/usr/bin/env node
/**
 * Recette d'accessibilité : axe-core sur les pages publiques + captures mobile.
 *
 * Le harnais du dépôt ne dépend d'aucun navigateur : ce script est un outil de
 * recette, pas une dépendance du projet (aucun paquet n'est ajouté à
 * package.json, donc le lockfile npm 10 reste intact). Il lui faut, installés
 * hors du dépôt :
 *
 *   npm i --prefix /tmp/audit --no-save axe-core puppeteer-core
 *   RECETTE_DEPS=/tmp/audit/node_modules \
 *   AXE_CORE=/tmp/audit/node_modules/axe-core/axe.min.js \
 *     node docs/refonte/outils/recette-a11y.mjs http://127.0.0.1:4321 /tmp/captures
 *
 * `RECETTE_DEPS` est le dossier `node_modules` de l'installation temporaire :
 * une résolution ESM ne lit pas `NODE_PATH`, et le dépôt ne doit pas contenir
 * de dépendance de navigateur.
 *
 * Règles appliquées : wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa,
 * best-practice. Sortie : un rapport JSON et une capture JPEG par page.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const DEPS = process.env.RECETTE_DEPS;
if (!DEPS) {
  console.error('RECETTE_DEPS manquant : dossier node_modules de l\'installation temporaire.');
  process.exit(2);
}
const requireDepuisDeps = createRequire(join(DEPS, 'noop.js'));
const puppeteer = requireDepuisDeps('puppeteer-core');

const BASE = process.argv[2] ?? 'http://127.0.0.1:4321';
const SORTIE = process.argv[3] ?? '/tmp/captures';
const AXE = process.env.AXE_CORE ?? '/tmp/audit/node_modules/axe-core/axe.min.js';
const CHROMIUM = process.env.CHROME_PATH ?? '/usr/bin/chromium';

mkdirSync(SORTIE, { recursive: true });
const sourceAxe = readFileSync(AXE, 'utf8');

/** Les pages publiques réellement exposées, dans leurs quatre langues. */
const PAGES = [
  ['fr', '/gruissan-location/'],
  ['en', '/gruissan-location/en/'],
  ['es', '/gruissan-location/es/'],
  ['de', '/gruissan-location/de/'],
  ['fr-reserver', '/gruissan-location/reserver/'],
  ['en-reserver', '/gruissan-location/en/reserver/'],
  ['fr-guide', '/gruissan-location/guide/'],
  ['de-guide', '/gruissan-location/de/guide/'],
  ['fr-acces', '/gruissan-location/acces/'],
  ['es-acces', '/gruissan-location/es/acces/'],
  ['fr-mentions', '/gruissan-location/mentions-legales/'],
  ['fr-cgv', '/gruissan-location/conditions-generales/'],
];

const navigateur = await puppeteer.launch({
  executablePath: CHROMIUM,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
});

const rapport = {};
for (const [nom, chemin] of PAGES) {
  const page = await navigateur.newPage();
  await page.setViewport({ width: 412, height: 823, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(BASE + chemin, { waitUntil: 'networkidle0' });
  await page.addScriptTag({ content: sourceAxe });
  const resultat = await page.evaluate(async () =>
    await window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      },
    }),
  );

  rapport[nom] = resultat.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    description: v.description,
    nodes: v.nodes.map((n) => ({
      target: n.target.join(' '),
      resume: n.failureSummary?.split('\n').slice(1, 3).join(' '),
    })),
  }));

  await page.screenshot({
    path: join(SORTIE, `${nom}-mobile.jpg`),
    type: 'jpeg',
    quality: 78,
  });
  await page.close();
}

await navigateur.close();
writeFileSync(join(SORTIE, 'axe.json'), JSON.stringify(rapport, null, 1));

const total = Object.values(rapport).reduce((n, violations) => n + violations.length, 0);
console.log(`violations : ${total}`);
for (const [nom, violations] of Object.entries(rapport)) {
  const detail = violations.map((v) => `${v.id}(${v.impact}, ${v.nodes.length} nœuds)`).join(' ');
  console.log(`  ${nom.padEnd(14)} ${detail || 'aucune'}`);
}
process.exitCode = total === 0 ? 0 : 1;
