# Runbook — réaligment de `guide_sections` (contenu 4 langues)

**Statut : à exécuter à la main. Aucun agent ne peut le faire.**

La table `guide_sections` en production ne porte que le français dans la
colonne `contenu` (et parfois dans `titre`), alors que le site s'affiche
correctement grâce au repli sur `content/guide.json` par langue (PR #66).
Ce runbook remet la base à niveau pour que toute édition via le back office
(`/admin/guide/`) reparte d'une base complète (fr, en, es, de).

---

## 0. Pourquoi maintenant

Constat du 2026-11-26 : `GET /rest/v1/guide_sections` renvoie `contenu =
{"fr": …}` seulement, alors que `titre` porte déjà les 4 langues. Tant que
ce runbook n'est pas suivi, une section éditée depuis le back office écrase
les traductions par du français seul.

---

## 1. Avant de commencer

- [ ] Accès au **dashboard Supabase** du projet (`ykvieyeftewvxjralcym`),
      rôle propriétaire : le SQL Editor exige un compte administrateur.
- [ ] Une sauvegarde : **Database → Backups**. L'upsert est idempotent et
      non destructif, mais une sauvegarde coûte trente secondes.
- [ ] Le dépôt à jour sur `main` (les textes viennent de
      `content/guide.json` ; le fichier SQL `docs/guide-sections-contenu-4-langues.sql`
      en est généré — s'il manque ou semble périmé, lancer
      `npm run guide-sections:sql`).
- [ ] Aucun secret n'est requis : la clé anon ne suffit pas pour écrire dans
      `guide_sections` (RLS réservée à l'admin).

---

## 2. Étape 1 — coller le fichier SQL

**Où** : Dashboard → SQL Editor → New query → coller **le fichier entier**
`docs/guide-sections-contenu-4-langues.sql` → **Run**, une seule fois.

Ce fichier est généré par `scripts/generate-guide-sections-sql.mjs` à partir
de `content/guide.json` : les 12 sections sont reprises avec `titre` et
`contenu` complets en 4 langues, ainsi que `icone` et `ordre`.

**Pourquoi un seul collage.** Un upsert par section multiplierait le risque
d'exécution partielle. Rejouer le fichier entier est sans danger : l'upsert
est idempotent (`on conflict (slug) do update`).

**Si le SQL Editor signale une erreur** : noter le slug concerné, corriger la
cause (souvent un JSON mal échappé), puis relancer le fichier **entier** —
jamais un fragment isolé.

**Ne pas éditer le fichier SQL à la main** : il est régénéré par
`npm run guide-sections:sql`, et `tests/guide-sections-sql.test.ts` rougit
dès qu'il diverge de `content/guide.json`.

### Contrôles — à lancer séparément, un par un

#### Contrôle 1 — le nombre de sections

Doit renvoyer 12 :

```sql
select count(*) as sections from public.guide_sections;
```

#### Contrôle 2 — les 4 langues sont présentes partout

Aucune ligne ne doit manquer une langue dans `titre` ni dans `contenu` :

```sql
select slug
from public.guide_sections
where not (
  titre ? 'fr' and titre ? 'en' and titre ? 'es' and titre ? 'de'
  and contenu ? 'fr' and contenu ? 'en' and contenu ? 'es' and contenu ? 'de'
);
```

Attendu : 0 ligne.

#### Contrôle 3 — aucune valeur vide

```sql
select slug, 'titre' as champ
from public.guide_sections
where coalesce(titre->>'fr', '') = '' or coalesce(titre->>'en', '') = ''
   or coalesce(titre->>'es', '') = '' or coalesce(titre->>'de', '') = ''
union all
select slug, 'contenu' as champ
from public.guide_sections
where coalesce(contenu->>'fr', '') = '' or coalesce(contenu->>'en', '') = ''
   or coalesce(contenu->>'es', '') = '' or coalesce(contenu->>'de', '') = '';
```

Attendu : 0 ligne.

#### Contrôle 4 — les slugs attendus

```sql
select slug from public.guide_sections order by ordre;
```

Attendu : les 12 slugs de `content/guide.json` (`bienvenue`, `wifi`,
`climatisation`, `electricite`, `eau`, `cuisine`, `accessoires`, `dechets`,
`checkout`, `reglement`, `urgences`, `adresses`).

---

## 3. Ce qu'il ne faut pas faire

- **Ne pas éditer `docs/guide-sections-contenu-4-langues.sql` à la main** :
  il est régénéré par `npm run guide-sections:sql`.
- **Ne pas toucher aux colonnes `actif` / `visibilite`** : l'upsert les
  préserve.
- **Ne pas régénérer `package-lock.json` avec npm 11** : la CI tourne sous
  Node 22 / npm 10.

---

## 4. Journal

| Date | Étape | Résultat | Par |
|---|---|---|---|
| 2026-11-26 | SQL d'upsert + runbook | fichier généré, 12 sections, 4 langues | agent |
| _à remplir_ | Application en production | | |