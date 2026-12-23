# PR, issues et tickets rafraîchis pendant que Start work est ouvert — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** les onglets PR, Issues et Jira de Start work suivent GitHub et Jira, à 2 minutes près, tant que la fenêtre est ouverte.

**Architecture :** `main.js` démarre une minuterie après le premier chargement. À chaque tour, `refresh.js` refait les lectures
de l'ouverture (`readGh`, `fetchTickets`) et ne touche à l'écran que si une liste a changé. La requête des fils de relecture
demande le nombre réel de mes PR, pour ne pas vider le quota GitHub.

**Tech Stack :** mod Herdr en JavaScript (gpui-kit) ; tests `node <fichier>.test.js` avec `node:assert/strict`, Node 24.

**Spec :** `docs/superpowers/specs/2026-12-23-pr-issues-tickets-rafraichis-design.md`

## Global Constraints

- Période : 120000 ms. La minuterie des tâches (5000 ms) ne change pas.
- Toasts, niveau `warning`, erreur en corps : « PR non rafraîchies », « Issues non rafraîchies », « Tickets non rafraîchis ».
- Rafraîchir n'écrit rien et ne change pas le troisième onglet. `launch`, `loadThird`, `refreshTasks`, `showTasks`,
  `fetchTickets` et `ghError` ne changent pas.
- `mods/start-work/github.js` a une copie exacte dans `mods/pr-panel/` (`copies.test.js`) et une dans
  `mods/mission-control-jarvis/` (hors git) : recopier dans les deux. Aucun autre fichier copié ne change.
- Ne jamais garder un `cx` : chaque minuterie et chaque `cx.spawn` reçoit le sien.
- Grille `~/.claude/grille-qualite.md` ; vocabulaire de `docs/domaine.md` (« rafraîchir », jamais « relire »).
  Commentaires de ces modules en anglais.
- `docs/reste-a-faire.md` porte une modification de l'utilisateur, non commitée : ne jamais l'ajouter à un commit de tâche.
- Chaque commit se termine par `Co-Authored-By: <modèle de l'implémenteur>`.

Toute la suite, citée plus bas « suite complète » (attendu : aucune ligne `ÉCHEC`) :

```bash
for f in mods/*/*.test.js; do (node "$f" >/dev/null 2>&1 || echo "ÉCHEC $f") & done; wait
```

## Review Focus

Entrées que la spec implique sans en faire un critère ; chacune a son test dans la Task 3.

1. Un élément ajouté sous la sélection : la liste ne défile pas (« one added below »).
2. Les tickets se rechargent après un lancement raté quand le tour arrive : pas de seconde lecture (« tickets loading again »).
3. Une panne qui dure, puis finit sans rien changer, puis revient : un toast par panne (« failing »).
4. Ouverture sans PR à moi, première PR créée pendant une panne des fils : elle s'affiche (« no PR of mine »).
5. Échec des PR et des issues au même tour : un toast chacune (« GitHub down »).

## Découpage en PR

Fichiers hors tests, spec et plan : `mods/start-work/{refresh,main,launch,jiraTab,github}.js`, `mods/pr-panel/github.js`,
`README.md`, `docs/domaine.md`, `docs/reste-a-faire.md`, soit 9 : **une seule PR**, une seule story (P1). Aucune tâche
parallélisable : elles partagent leurs fichiers.

## Taille des fichiers

Mesuré sur un prototype de ce plan : `main.js` 193 → 194 (seuil 200 ; `loadGh` en sort), `launch.js` 169 → 177, `jiraTab.js`
117 → 119, `refresh.js` 62. Toute la décision (garder ou remplacer la liste, toast) est dans `refresh.js`.

## Table de traçabilité

« T1 » à « T3 » : tests de la tâche, repérés par leur commentaire ; T3 est dans `refresh.test.js`.

| Exigence (spec) | Tâche | Test qui la prouve |
|---|---|---|
| § 5 : filet déjà en place | — | tests existants de `fetchGh`, `fetchTickets` et du chargement |
| § 7 : `loadGh` sort de `main.js` ; `fetchGh` inchangée à l'ouverture | 1 | tests existants de `launch.test.js` et `main.test.js`, inchangés |
| Fils : 3 PR → 3 demandées ; aucune → pas de requête ni de toast | 2 | T2 « as many PRs as I have » |
| Détection en échec à l'ouverture : toast et groupe unique | 1, 2 | tests existants « threads failed » et « PR de correction non détectées » |
| Élément apparu, même sélection, survol et onglet gardés ; rien de changé, aucun redessin ; aucune écriture | 3 | T3 « one appeared above » (3 onglets) |
| PR qui reçoit un fil ; issue qui reçoit une PR de correction | 3 | T3 « pending thread », « a fixing PR opened » ; bouton : `start.test.js` (libellé par groupe) |
| Élément sélectionné disparu : sa remplaçante, ou la nouvelle dernière | 3 | T3 « gone » |
| Filtre gardé | 3 | T3 « filter kept » |
| Onglet non affiché : le nombre suit, la sélection de l'onglet affiché ne bouge pas | 3 | T3 « another tab changed », « Tâches shown » |
| Rang inchangé : pas de défilement | 3 | T3 « one added below » |
| Liste vidée, puis un élément arrive | 3 | T3 « the last one closed » |
| Jira en cours de lecture : PR et issues affichées ; pas de second tour en parallèle | 3 | T3 « Jira still answering » |
| Point de Corrections : apparaît, reste caché en échec, se cache de nouveau ; onglet Tâches sans `acli` | 3 | T3 « the issue of a hidden point » |
| Fenêtre cachée, lancement, marque ou confirmation : rien n'est lu, puis reprise | 3 | T3 « nothing read meanwhile » (`busy` couvre lancement et marque) |
| Lecture dépassée jetée : lancement, confirmation, liste rechargée | 3 | T3 `held` (trois cas) |
| Échec : la liste reste, un toast par panne, même sans changement | 3 | T3 « failing » (3 listes) |
| GitHub en échec et Jira qui répond, et l'inverse | 3 | T3 « GitHub down » |
| Détection en échec, liste avec ses groupes | 3 | T3 « groups shown, detection down » |
| Détection en échec, liste sans groupes, vide, sans PR à moi ou en erreur ; groupes rétablis | 3 | T3 « nothing to lose » (7 cas) |
| Onglet ouvert en erreur : reste sans toast, puis la liste, premier élément | 3 | T3 « opened in error » (3 listes) |
| Pas de repo, `profiles.json` illisible : aucun tour ; les tâches suivent | 3 | T3 « no GitHub repo » |
| Sans source : pas d'`acli` ; source enregistrée : les tickets suivent | 3 | T3 « no Jira source » |
| Même compte `gh` qu'à l'ouverture | 3 | T3 « with the account of the profile » |
| Machine du terminal | 3 | T3 « every read runs » |
| Recette | 4 | à faire par l'utilisateur |
| — (doc : README, glossaire) | 4 | grep des termes retirés |

Usages vérifiés dans tout le dépôt (`git grep`) :

| Symbole | Usages | Ce qu'ils deviennent |
|---|---|---|
| `loadGh` | `main.js` (deux appels) | fonction de `refresh.js` (Task 1) ; seules d'anciennes specs la citent ailleurs |
| `fetchGh` | `main.js`, `launch.test.js` | signature et résultats inchangés ; importée par `refresh.js` au lieu de `main.js` |
| `fetchPrs`, `fetchIssues` | `launch.js` | `readPrs`, `readIssues` (Task 1) |
| `fetchFeedback` | `launch.js`, un commentaire de `github.test.js` | reçoit le nombre de PR (Task 2) ; commentaire toujours vrai |
| `THREADS_QUERY` | `launch.js`, `launch.test.js`, deux copies inutilisées de `github.js` | variable `$n` (Task 2) |
| `loadJira` | `main.js`, `jiraTab.js` (cinq appels) | signature inchangée ; pose `view.source` (Task 3) |
| `cx.timers` | `main.test.js` (`refresh`, « Jira tab ») | `refresh` prend la première minuterie, celle des tâches : inchangé ; « Jira tab » change d'attendu (Task 3) |

### Task 1 : lire GitHub sans toast, et sortir `loadGh` de `main.js`

Spec : § 2 (`loadGh`, `fetchGh`), § 7. Refacto, sans changement de comportement.

**Files :**
- Create : `mods/start-work/refresh.js`
- Modify : `mods/start-work/launch.js` (`fetchGh`, `fetchPrs`, `fetchIssues`), `mods/start-work/main.js`

**Interfaces :**
- Produces, dans `launch.js` : `readGh(kind, repo, account, on, profiles)` → `{rows, undetected}` ou `{error}` ; ne rejette
  jamais, n'affiche rien. `undetected` : le message d'erreur de la détection, sinon `undefined` ; `rows` est alors sans groupes.
- Produces, dans `refresh.js` : `loadGh(view, kind, account, on, profiles, cx)`, asynchrone : pose `view.lists[kind]` puis
  `cx.notify()`.

- [ ] **Step 1 : dans `launch.js`**, renommer `fetchPrs` et `fetchIssues` en `readPrs` et `readIssues`, qui rendent
  `{rows, undetected}` et n'appellent plus `notify`. `readGh` les appelle et garde le `catch` vers `ghError`. `fetchGh`
  appelle `readGh`, affiche le toast de détection (« Retours non détectés » pour `pr`, « PR de correction non détectées » pour
  `issue`, mêmes corps et niveau) et rend les lignes ou `{error}`, comme avant.
- [ ] **Step 2 : déplacer `loadGh`** de `main.js` vers `refresh.js` ; ses deux appels passent `this` et `PROFILES()`. Retirer
  `fetchGh` des imports de `main.js`.
- [ ] **Step 3 : lancer la suite complète.** Attendu : aucun `ÉCHEC`, aucun test modifié.
- [ ] **Step 4 : prouver que les tests couvrent le code déplacé.** Rouge attendu : par mutation. Retirer le `notify` de
  `fetchGh` : `launch.test.js` échoue. Retirer l'affectation de `loadGh` : `main.test.js` échoue. Défaire par l'édition inverse.
- [ ] **Step 5 : commit**

```bash
git add mods/start-work/refresh.js mods/start-work/launch.js mods/start-work/main.js
git commit -m "♻️ Start work : lecture de GitHub séparée de ses toasts

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 2 : demander les fils du nombre réel de mes PR

Spec : § « La requête des fils demande le nombre réel de mes PR ».

**Files :**
- Modify : `mods/start-work/github.js` (`THREADS_QUERY`), `mods/start-work/launch.js` (`readPrs`, `fetchFeedback`),
  `mods/pr-panel/github.js` et `mods/mission-control-jarvis/github.js` (copies)
- Test : `mods/start-work/launch.test.js`

**Interfaces :**
- Consumes : `readPrs(repo, account, on)` (Task 1).
- Produces : `fetchFeedback(repo, account, count, on)`, même résultat qu'avant.

- [ ] **Step 1 : écrire le test.** Dans `mods/start-work/launch.test.js`, `GRAPHQL` se termine par
  `"q=repo:o/r is:pr is:open author:@me", "-F", "n=1"]` (le cas a une PR à moi ; l'attendu change, donc rouge). Ajouter à la fin :

```javascript
{ // the threads query asks for as many PRs as I have, after their list; none of mine: not sent, no toast
  const asked = () => fake.calls.filter((c) => c.includes("graphql")).map((c) => c.at(-1));
  reset((_c, a) => (isGraphql(a) ? ok(JSON.stringify(threads(7))) : a.includes("--author") ? ok(JSON.stringify([raw(7, "me"), raw(8, "me"), raw(9, "me")])) : ok("[]")));
  await fetchGh("pr", "o/r", undefined, {}, "/p.json"); assert.deepEqual(asked(), ["n=3"]);
  reset(() => ok("[]"));
  await fetchGh("pr", "o/r", undefined, {}, "/p.json"); assert.deepEqual([asked(), fake.toasts], [[], []]);
}
```

- [ ] **Step 2 : le voir échouer.** `node mods/start-work/launch.test.js` : échec sur l'appel attendu `GRAPHQL`.
- [ ] **Step 3 : implémenter.** `THREADS_QUERY` déclare `$n: Int!` et demande `first: $n` ; `last: 100` des fils ne change pas.
  `fetchFeedback` ajoute `"-F", "n=<count>"` en fin de commande. `readPrs` lit en parallèle les PR à relire et mes PR ; la
  requête des fils part après la liste de mes PR, avec sa longueur, et pas du tout si elle est vide (aucun fil en attente,
  aucun échec).
- [ ] **Step 4 : recopier `github.js`**

```bash
cp mods/start-work/github.js mods/pr-panel/ && cp mods/start-work/github.js mods/mission-control-jarvis/
```

- [ ] **Step 5 : lancer la suite complète.** Attendu : aucun `ÉCHEC`.
- [ ] **Step 6 : commit**

```bash
git add mods/start-work/github.js mods/start-work/launch.js mods/start-work/launch.test.js mods/pr-panel/github.js
git commit -m "⚡️ Start work : fils de relecture demandés pour le nombre réel de mes PR

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 3 : un tour toutes les 2 minutes

**Modèle :** Opus — lectures concurrentes et état partagé entre les quatre onglets.

Spec : § Comportement, § « Quand un rafraîchissement échoue », § « Ce qui ne se rafraîchit pas ».

**Files :**
- Modify : `mods/start-work/refresh.js`, `mods/start-work/main.js` (`load`), `mods/start-work/jiraTab.js` (`loadJira`)
- Create : `mods/start-work/refresh.test.js`
- Test : `mods/start-work/main.test.js` (« Jira tab: no timer »)

**Interfaces :**
- Consumes : `readGh(kind, repo, account, on, profiles)` et `loadGh` (Task 1) ; `fetchTickets(source, machine)`, qui rejette
  en cas d'échec.
- Produces : `startRefresh(view, account, on, profiles, cx)`, exportée par `refresh.js` ; `view.source`, posée par
  `loadJira` : la source Jira une fois la lecture des tickets finie, réussie ou non ; `null` avant, sans source, ou si
  `.config.json` est illisible.

- [ ] **Step 1 : écrire les tests.** Créer `mods/start-work/refresh.test.js` :

```javascript
// Run: node mods/start-work/refresh.test.js — the PRs, issues and tickets follow GitHub and Jira while the window is open.
import assert from "node:assert/strict";
import { fake, reset, makeCx } from "./fake.js";
const { default: StartWork } = await import("./main.js");

const ok = (value) => ({ code: 0, stdout: typeof value === "string" ? value : JSON.stringify(value), stderr: "" });
const DOWN = { code: 1, stdout: "", stderr: "HTTP 502" };
const pr = (number) => ({ number, title: `T${number}`, author: { login: "bob" }, url: `u${number}`, isDraft: false, reviews: [] });
const issue = pr;
const fixes = (number, issueNumber) => ({ number, isDraft: false, closingIssuesReferences: [{ url: `u${issueNumber}` }] });
const ticket = (key) => ({ key, fields: { summary: key, status: { name: "À faire", statusCategory: { key: "new" } }, issuetype: { name: "Story" } } });
const pendingThread = { isResolved: false, all: { totalCount: 1 }, first: { nodes: [{ author: { __typename: "User" } }] }, last: { nodes: [{ author: { login: "alice" } }] } };
const threads = (numbers) => ({ data: { viewer: { login: "me" }, search: { nodes: numbers.map((number) => ({ number, reviewThreads: { nodes: [pendingThread] } })) } } });

const [PROFILES, CONFIG, REMAINING] = ["/home/.claude/profiles.json", "/app/mods/start-work/.config.json", "/repo/docs/reste-a-faire.md"];
const JIRA = { [CONFIG]: '{"jira":{"o/r":"filter=1"}}' };
const TASKS = { [REMAINING]: "## Features\n\n1. **Duels** : d.\n\n## Corrections\n\n1. **Compteurs** (#12) : c.\n" };

// What GitHub and Jira hold; a value set to DOWN fails its read. `gate`, a promise, holds every answer.
const EMPTY = { toReview: [], mine: [], pending: [], issues: [], fixing: [], tickets: [], gate: null, jiraGate: null };
let world;
const answer = (value, wrap = (v) => v) => (value === DOWN ? DOWN : ok(wrap(value)));
const GIT = { remote: "git@github.com:o/r.git\n", "rev-parse": "/repo\n", "ls-files": "docs/reste-a-faire.md\0" };
function ghAnswer(a) {
  if (a.includes("graphql")) return answer(world.pending, threads);
  if (a.includes("issue")) return answer(world.issues);
  if (a.includes("--author")) return answer(world.mine);
  return answer(a.includes("--search") ? world.toReview : world.fixing);
}
async function respond(cmd, a) {
  if (cmd === "git") return ok(GIT[a[0]]);
  await (cmd === "acli" ? world.jiraGate ?? world.gate : world.gate);
  if (cmd !== "acli") return ghAnswer(a);
  return a[1] === "auth" ? ok("Site: x.atlassian.net") : answer(world.tickets);
}

async function opened(state, files = JIRA, tab = "pr") {
  world = { ...EMPTY, ...state };
  reset(respond, files);
  const cx = makeCx(), w = new StartWork();
  w.init({}, cx);
  Object.assign(w, { space: "s1", cwd: "/repo", machine: null });
  await w.load(cx);
  Object.assign(w, { tab });
  const r = { w, cx, drawn: [] };
  cx.notify = () => r.drawn.push(ids(w));
  return r;
}
const ids = (w) => w.items().map((i) => i.id);
const rounds = (cx) => cx.timers.filter(([ms]) => ms === 120000);
const tick = (cx) => rounds(cx)[0][1](cx);
const pause = () => new Promise((done) => setImmediate(done));
// One round after the outside changed; returns what each redraw showed.
async function round(r, change = {}) {
  Object.assign(world, change);
  r.drawn.length = 0;
  tick(r.cx); await r.cx.settle();
  return r.drawn;
}
const selected = ({ w, cx }) => { w.render(cx); return w.items()[w.at]?.id; };
const groupOf = ({ w }, kind, id) => w.lists[kind].find((i) => i.id === id).group;
const programs = () => fake.calls.map(([cmd]) => cmd);
const READS = ["git remote", "git rev-parse", "git ls-files", "gh pr list", "gh issue list", "gh api graphql", "acli jira workitem search", "acli jira auth status"];
const isRead = (call) => READS.some((read) => call.join(" ").startsWith(read)) && !call.join(" ").includes("mutation");
const titles = () => fake.toasts.map((t) => t.title);

for (const [tab, key, before, after] of [
  ["pr", "toReview", [pr(5), pr(6)], [pr(4), pr(5), pr(6)]],
  ["issue", "issues", [issue(5), issue(6)], [issue(4), issue(5), issue(6)]],
  ["jira", "tickets", [ticket("A-5"), ticket("A-6")], [ticket("A-4"), ticket("A-5"), ticket("A-6")]],
]) { // one appeared above: listed, one redraw, the same item stays selected and hovered; unchanged: no redraw
  const r = await opened({ [key]: before }, JIRA, tab);
  r.w.at = 1; const id = r.w.items()[1].id; r.w.hovered = id;
  const scrolls = fake.scrolls.length;
  assert.deepEqual((await round(r, { [key]: after })).map((l) => l.length), [3], tab);
  assert.deepEqual([selected(r), r.w.hovered, r.w.tab, fake.scrolls.length], [id, id, tab, scrolls + 1], tab);
  assert.deepEqual(await round(r), [], `${tab}: unchanged`);
  assert.deepEqual([fake.writes, fake.toasts, fake.calls.filter((c) => !isRead(c))], [[], [], []]);
}
{ // the selected PR gets a pending thread: it changes group, stays selected
  const r = await opened({ mine: [pr(7), pr(8)] }); r.w.at = 1;
  await round(r, { pending: [8] });
  assert.deepEqual([selected(r), groupOf(r, "pr", "#8"), ids(r.w)], ["#8", "feedback", ["#8", "#7"]]);
}
{ // a fixing PR opened on the selected issue: it changes group, stays selected
  const r = await opened({ issues: [issue(1), issue(2)] }, JIRA, "issue");
  await round(r, { fixing: [fixes(9, 1)] });
  assert.deepEqual([selected(r), groupOf(r, "issue", "#1"), ids(r.w)], ["#1", "fixing", ["#2", "#1"]]);
}
for (const [at, left, expected] of [[0, [pr(6), pr(7)], "#6"], [2, [pr(5), pr(6)], "#6"]]) { // gone: the one in its place, or the new last
  const r = await opened({ toReview: [pr(5), pr(6), pr(7)] }); r.w.at = at;
  const scrolls = fake.scrolls.length;
  await round(r, { toReview: left });
  assert.deepEqual([selected(r), fake.scrolls.length], [expected, scrolls]);
}
{ // filter kept, the selection stays in the filtered list
  const r = await opened({ toReview: [pr(10), pr(20), pr(11), pr(12)] }); Object.assign(r.w, { filter: "T1", at: 2 });
  await round(r, { toReview: [pr(10), pr(20), pr(11)] });
  assert.deepEqual([r.w.filter, ids(r.w), selected(r)], ["T1", ["#10", "#11"], "#11"]);
}
{ // another tab changed: its count follows, the shown tab keeps its selection
  const r = await opened({ toReview: [pr(5), pr(6)], issues: [issue(1)] }); r.w.at = 1;
  await round(r, { issues: [issue(3), issue(2), issue(1)] });
  assert.deepEqual([r.w.lists.issue.length, selected(r)], [3, "#6"]);
}
{ // one added below: the selected item keeps its rank, no scroll
  const r = await opened({ toReview: [pr(5)] }); const scrolls = fake.scrolls.length;
  assert.equal((await round(r, { toReview: [pr(5), pr(6)] })).length, 1);
  assert.deepEqual([selected(r), fake.scrolls.length], ["#5", scrolls]);
}
{ // Tâches shown, a PR appeared: the selected task stays, even if another section has the same number
  const r = await opened({}, { [REMAINING]: "## Features\n\n1. **Duels** : d.\n\n## Corrections\n\n1. **Compteurs** : c.\n" }, "task"); r.w.at = 1;
  await round(r, { toReview: [pr(5)] }); r.w.render(r.cx);
  assert.equal(r.w.items()[r.w.at].title, "Compteurs");
}
{ // the last one closed, then one arrives
  const r = await opened({ issues: [issue(1)] }, JIRA, "issue");
  await round(r, { issues: [] }); assert.deepEqual(r.w.lists.issue, []);
  await round(r, { issues: [issue(2)] }); assert.equal(selected(r), "#2");
}
{ // Jira still answering: PRs and issues are already shown, and no second round starts beside it
  const r = await opened({}); let release;
  Object.assign(world, { toReview: [pr(5)], issues: [issue(1)], tickets: [ticket("A-1")], jiraGate: new Promise((done) => { release = done; }) });
  tick(r.cx); await pause();
  assert.deepEqual([r.w.lists.pr.length, r.w.lists.issue.length, r.w.lists.jira.length], [1, 1, 0]);
  const calls = fake.calls.length; tick(r.cx); await pause();
  assert.equal(fake.calls.length, calls);
  release(); await r.cx.settle();
  assert.equal(r.w.lists.jira.length, 1);
  await round(r); assert.ok(fake.calls.length > calls + 1); // then it resumes
}
{ // the issue of a hidden point is closed, unreadable, reopened: the point shows at the next task refresh, stays, hides
  const r = await opened({ issues: [issue(12)] }, TASKS, "task");
  const tasks = async (change) => { await round(r, change); r.cx.timers.find(([ms]) => ms === 5000)[1](r.cx); await r.cx.settle(); return r.w.lists.task.map((t) => t.title); };
  assert.deepEqual(await tasks({ issues: DOWN }), ["Duels"]);
  assert.deepEqual(await tasks({ issues: [] }), ["Duels", "Compteurs"]);
  assert.deepEqual(await tasks({ issues: [issue(12)] }), ["Duels"]);
  assert.ok(!programs().includes("acli")); // Tâches: no Jira
}
for (const [name, on, off] of [
  ["hidden", () => { fake.visible = false; }, () => { fake.visible = true; }],
  ["busy", (w) => { w.busy = "#5"; }, (w) => { w.busy = null; }],
  ["confirming", (w) => { w.confirming = { item: {}, mine: false }; }, (w) => { w.confirming = null; }],
]) { // nothing read meanwhile, then it resumes
  const r = await opened({}); const calls = fake.calls.length;
  on(r.w); await round(r, { toReview: [pr(5)] }); assert.equal(fake.calls.length, calls, name);
  off(r.w); await round(r); assert.deepEqual(ids(r.w), ["#5"], name);
}
// A round held on its answers while `during` happens.
async function held(during) {
  const r = await opened({ tickets: [ticket("A-1")] }, JIRA, "jira"); let release;
  Object.assign(world, { tickets: [ticket("A-2")], gate: new Promise((done) => { release = done; }) });
  tick(r.cx); await pause();
  during(r.w); release(); await r.cx.settle();
  return ids(r.w);
}
assert.deepEqual(await held(() => {}), ["A-2"]);
assert.deepEqual(await held((w) => { w.busy = "A-1"; }), ["A-1"]); // a launch began
assert.deepEqual(await held((w) => { w.confirming = { item: {}, mine: false }; }), ["A-1"]);
assert.deepEqual(await held((w) => { w.lists.jira = [{ id: "A-3", title: "" }]; }), ["A-3"]); // loaded again

for (const [key, kind, title, value] of [
  ["toReview", "pr", "PR non rafraîchies", [pr(5)]],
  ["issues", "issue", "Issues non rafraîchies", [issue(1)]],
  ["tickets", "jira", "Tickets non rafraîchis", [ticket("A-1")]],
]) { // failing: the list stays, one toast until it answers again, even unchanged; the other lists follow
  const r = await opened({ [key]: value }); const shown = r.w.lists[kind];
  await round(r, { [key]: DOWN }); await round(r);
  assert.deepEqual(fake.toasts, [{ title, body: "HTTP 502", level: "warning" }]);
  assert.equal(r.w.lists[kind], shown);
  await round(r, { [key]: value }); await round(r, { [key]: DOWN });
  assert.deepEqual(titles(), [title, title]);
}
{ // GitHub down, Jira follows; then the reverse
  const r = await opened({ toReview: [pr(5)], issues: [issue(1)] });
  await round(r, { toReview: DOWN, issues: DOWN, tickets: [ticket("A-1")] });
  assert.deepEqual([titles().sort(), r.w.lists.jira.length, r.w.lists.pr.length], [["Issues non rafraîchies", "PR non rafraîchies"], 1, 1]);
  await round(r, { toReview: [], issues: [], tickets: DOWN });
  assert.deepEqual([r.w.lists.pr, r.w.lists.issue, r.w.lists.jira.length], [[], [], 1]);
}
for (const [kind, state, change, title] of [
  ["pr", { mine: [pr(7)], pending: [7] }, { pending: DOWN, mine: [pr(7), pr(8)] }, "PR non rafraîchies"],
  ["pr", { mine: [pr(7)] }, { pending: DOWN, mine: [pr(7), pr(8)] }, "PR non rafraîchies"],
  ["issue", { issues: [issue(1)] }, { fixing: DOWN, issues: [issue(1), issue(2)] }, "Issues non rafraîchies"],
]) { // groups shown, detection down: the list stays whole, one toast, not the opening's
  const r = await opened(state); const shown = r.w.lists[kind];
  await round(r, change);
  assert.deepEqual([r.w.lists[kind] === shown, titles()], [true, [title]]);
}
for (const [why, kind, state, change, back] of [
  ["opened without groups", "pr", { mine: [pr(7)], pending: DOWN }, {}, { pending: [] }],
  ["empty", "pr", {}, { pending: DOWN }, { pending: [] }],
  ["no PR of mine", "pr", { toReview: [pr(5)] }, { pending: DOWN }, { pending: [] }],
  ["opened in error", "pr", { mine: DOWN }, { pending: DOWN }, { pending: [] }],
  ["opened without groups", "issue", { issues: [issue(1)], fixing: DOWN }, {}, { fixing: [] }],
  ["empty", "issue", {}, { fixing: DOWN }, { fixing: [] }],
  ["opened in error", "issue", { issues: DOWN }, { fixing: DOWN }, { fixing: [] }],
]) { // nothing to lose: the new list shows without groups, no toast; the groups come back with the detection
  const r = await opened(state); fake.toasts.length = 0;
  const [key, list] = kind === "pr" ? ["mine", [pr(7), pr(8)]] : ["issues", [issue(1), issue(2)]];
  await round(r, { ...change, [key]: list });
  assert.deepEqual([groupOf(r, kind, "#" + list[1].number), titles()], [kind === "pr" ? "mineAll" : undefined, []], `${kind} ${why}`);
  await round(r, back);
  assert.equal(groupOf(r, kind, "#" + list[1].number), kind === "pr" ? "mine" : "toFix", `${kind} ${why}`);
}
for (const [kind, key, value] of [["pr", "toReview", [pr(5), pr(6)]], ["issue", "issues", [issue(5), issue(6)]], ["jira", "tickets", [ticket("#5"), ticket("#6")]]]) { // opened in error: it stays, without a toast, then the list shows from its first item
  const r = await opened({ [key]: DOWN }, JIRA, kind); const shown = r.w.lists[kind];
  await round(r); assert.deepEqual([r.w.lists[kind] === shown, titles()], [true, []]);
  await round(r, { [key]: value }); assert.equal(selected(r), "#5");
}
{ // no GitHub repo, or unreadable profiles: no round
  world = EMPTY; reset(respond, JIRA); const cx = makeCx(), w = new StartWork(); w.init({}, cx); w.cwd = null; await w.load(cx);
  assert.deepEqual(cx.timers, []);
  assert.deepEqual(rounds((await opened({}, { ...JIRA, [PROFILES]: new Error("EACCES") })).cx), []);
  assert.deepEqual((await opened({}, { ...TASKS, [PROFILES]: new Error("EACCES") })).cx.timers.map(([ms]) => ms), [5000]); // the tasks still follow
}
{ // no Jira source: no acli; saved, the tickets follow at the next round
  const r = await opened({}, { [REMAINING]: null }, "jira");
  assert.ok(r.w.lists.jira.setup);
  await round(r); assert.ok(!programs().includes("acli"));
  fake.files[CONFIG] = JIRA[CONFIG];
  const { saveJira } = await import("./jiraTab.js"); await saveJira(r.w, "filter=1", r.cx);
  await round(r, { tickets: [ticket("A-1")] }); assert.deepEqual(ids(r.w), ["A-1"]);
}
{ // tickets loading again (after a failed launch): the round leaves them alone
  const r = await opened({}, JIRA, "jira"); let release;
  const { loadJira } = await import("./jiraTab.js");
  world.jiraGate = new Promise((done) => { release = done; });
  const loading = loadJira(r.w, r.cx); await pause();
  const calls = programs().filter((p) => p === "acli").length;
  tick(r.cx); await pause();
  assert.equal(programs().filter((p) => p === "acli").length, calls);
  release(); await loading; await r.cx.settle();
}
{ // the round reads GitHub with the account of the profile, as at opening
  const r = await opened({ mine: [pr(7)] }, { ...JIRA, [PROFILES]: '{"p":{"owners":["o"],"account":"alice"}}' });
  const before = fake.calls.length; await round(r);
  const github = fake.calls.slice(before).filter(([cmd]) => cmd !== "acli");
  assert.deepEqual(github.map((c) => [c[0], c[4]]), Array(5).fill(["sh", "alice"]));
}
{ // every read runs on the terminal's machine
  const r = await opened({ mine: [pr(7)] }); const machines = new Set();
  r.w.machine = "vps";
  const { startRefresh } = await import("./refresh.js"); const cx = makeCx();
  startRefresh(r.w, undefined, { cwd: "/repo", on: "vps" }, PROFILES, cx);
  fake.respond = (cmd, a, opts) => { machines.add(opts?.on); return respond(cmd, a); };
  tick(cx); await cx.settle();
  assert.deepEqual([...machines], ["vps"]);
}
console.log("refresh ok");
```

  Dans `mods/start-work/main.test.js`, le cas « Jira tab: no timer » devient :

```javascript
{ const { cx } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC }); assert.deepEqual(cx.timers.map(([ms]) => ms), [120000]); } // Jira tab: no timer for the tasks
```

- [ ] **Step 2 : les voir échouer.** `node mods/start-work/refresh.test.js` : `TypeError` au premier tour, aucune minuterie de
  120000 ms. `node mods/start-work/main.test.js` : `[]` au lieu de `[120000]`.
- [ ] **Step 3 : poser `view.source` dans `loadJira`** : `null` en entrée, la source après la lecture des tickets.
- [ ] **Step 4 : écrire `startRefresh`.** À chaque tour de 120000 ms, rien si un tour est en cours, si `view.busy` ou
  `view.confirming` est posé, ou si `window()?.visible` est faux. Sinon, en parallèle : `pr`, `issue`, et `jira` si
  `view.source` est posée. Pour chaque liste, dans cet ordre :
  1. retenir la liste affichée, lire, puis tout jeter si `busy` ou `confirming` est posé ou si `view.lists[kind]` n'est plus
     cette liste ;
  2. échec si la lecture rend `error`, ou `undetected` alors que la liste affichée a une ligne d'un groupe `feedback`, `mine`,
     `toFix` ou `fixing`. La liste reste ; toast, sauf si elle est elle-même une erreur ou si son toast est déjà parti
     depuis sa dernière réponse ;
  3. réussite : le prochain échec aura son toast. Lignes identiques (JSON) : rien de plus ;
  4. sinon, remplacer la liste. Si `view.tab === kind` seulement (l'`id` d'une tâche n'est pas unique), retrouver l'élément
     sélectionné par son `id` dans `view.items()` et n'appeler `view.select` que si son rang change. Dans tous les cas,
     `cx.notify()`.

  L'état du tour et des toasts vit dans la fermeture de `startRefresh`, pas dans la vue.
- [ ] **Step 5 : appeler `startRefresh`** à la fin de `load` dans `main.js`, après le `Promise.all`, avec `PROFILES()`. Les deux
  sorties anticipées (pas de repo, profils illisibles) n'y passent pas.
- [ ] **Step 6 : lancer la suite complète.** Attendu : aucun `ÉCHEC`, `main.js` sous 200 lignes.
- [ ] **Step 7 : commit**

```bash
git add mods/start-work/refresh.js mods/start-work/refresh.test.js mods/start-work/main.js mods/start-work/jiraTab.js mods/start-work/main.test.js
git commit -m "✨ Start work : PR, issues et tickets rafraîchis pendant que la fenêtre est ouverte

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 4 : la doc

Spec : § 2 (README, glossaire).

**Files :**
- Modify : `README.md` (§ Start work), `docs/domaine.md`

- [ ] **Step 1 : `README.md`.** Ajouter `node mods/start-work/refresh.test.js` à la liste des tests (ligne 50), et ce paragraphe
  après celui de l'onglet Issues :

```markdown
Tant que la fenêtre est ouverte, les PR, les issues et les tickets se rafraîchissent toutes les 2 minutes ; l'élément sélectionné le reste, et s'il disparaît, celui qui prend sa place est sélectionné. Le rafraîchissement s'arrête pendant un lancement, une marque ou une confirmation, et quand la fenêtre de Herdr est cachée. Si GitHub ou Jira ne répond pas, la liste reste et un toast le dit une fois (« PR non rafraîchies », « Issues non rafraîchies », « Tickets non rafraîchis »). Une source Jira changée à la main dans `.config.json` n'est prise qu'à la réouverture.
```

- [ ] **Step 2 : `docs/domaine.md`.** Colonne « Dans le code » du terme « Rafraîchir les PR, les issues ou les tickets » :
  `` `startRefresh` (`mods/start-work/refresh.js`) ``.
- [ ] **Step 3 : vérifier.** Attendu : aucune ligne.

```bash
git grep -nwE "fetchPrs|fetchIssues|refreshGh|refreshJira" -- . ':!docs/superpowers'
```

- [ ] **Step 4 : vérifier le mod dans l'app.** `herdr-app check mods/start-work` : seul le WARN « stranded script tasks » est
  attendu (`CLAUDE.md`).
- [ ] **Step 5 : commit**

```bash
git add README.md docs/domaine.md
git commit -m "📝 Start work : PR, issues et tickets rafraîchis

Co-Authored-By: <modèle de l'implémenteur>"
```

## Convergence 1

### Task 5 : couvrir les deux gardes du tour que rien n'exerce

Spec : § 4 « Échecs » (PR de correction en échec, une issue dans un groupe) et « Sans rafraîchissement » (troisième onglet
Tâches). Aucun changement de code.

**Files :**
- Test : `mods/start-work/refresh.test.js`

- [ ] **Step 1 : « groups shown, detection down ».** Ajouter à la boucle une liste dont la seule issue est en cours de
  correction :

```javascript
  ["issue", { issues: [issue(1)], fixing: [fixes(9, 1)] }, { fixing: DOWN, issues: [issue(1), issue(2)] }, "Issues non rafraîchies"],
```

- [ ] **Step 2 : « the issue of a hidden point ».** Après l'assertion sur `acli` :

```javascript
  assert.deepEqual(titles(), ["Issues non rafraîchies"]); // and no toast about tickets
```

- [ ] **Step 3 : rouge attendu : par mutation**, sur une copie de `mods/` hors du dépôt. Retirer `"fixing"` de
  `DETECTED_GROUPS` : le premier échoue. Remplacer `view.source ? … : …` par la liste à trois : le second échoue.
- [ ] **Step 4 : lancer la suite complète.** Attendu : aucun `ÉCHEC`.
- [ ] **Step 5 : commit**

```bash
git add mods/start-work/refresh.test.js
git commit -m "✅ Start work : gardes du tour de rafraîchissement couvertes

Co-Authored-By: <modèle de l'implémenteur>"
```

## Convergence 2

### Task 6 : le tour démarré par `main.js` lit sur la machine du terminal

Spec : § 4 « Transverse » (terminal sur une autre machine). Aucun changement de code.

**Files :**
- Test : `mods/start-work/refresh.test.js`

- [ ] **Step 1 : dans `opened`**, remplacer `machine: null` par `machine: state.machine ?? null`.
- [ ] **Step 2 : remplacer le dernier bloc** (« every read runs on the terminal's machine »), qui appelait `startRefresh`
  lui-même :

```javascript
{ // every read of the round runs on the terminal's machine
  const r = await opened({ mine: [pr(7)], machine: "vps" }); const machines = new Set();
  fake.respond = (cmd, a, opts) => { machines.add(opts?.on); return respond(cmd, a); };
  await round(r);
  assert.deepEqual([...machines], ["vps"]);
}
```

- [ ] **Step 3 : rouge attendu : par mutation**, sur une copie de `mods/` hors du dépôt. Dans `main.js`, passer
  `{ cwd: on.cwd }` à `startRefresh` : le bloc échoue. Dans `refresh.js`, lire les tickets avec `null` au lieu de
  `view.machine` : il échoue aussi.
- [ ] **Step 4 : lancer la suite complète.** Attendu : aucun `ÉCHEC`.
- [ ] **Step 5 : commit**

```bash
git add mods/start-work/refresh.test.js
git commit -m "✅ Start work : machine du terminal vérifiée depuis l'ouverture

Co-Authored-By: <modèle de l'implémenteur>"
```

## Recette (étape 6 de `/feature`)

- Par la session : `herdr-app do mod.open --name start-work` sur ce repo, attendre plus de 2 minutes, `herdr-app shot` ; la
  fenêtre affiche toujours ses listes, sans toast.
- **À faire par l'utilisateur** : fenêtre ouverte sur un repo de test, ouvrir puis fermer une issue sur GitHub ; l'onglet Issues
  suit en 2 minutes au plus, la sélection ne saute pas.

## À la livraison (étape 5 de `/feature`)

Dans `docs/reste-a-faire.md`, hors commit de tâche : rayer le point 7 des Features et ajouter aux Corrections « Ticket pris par
un collègue depuis l'ouverture » (spec § 6).
