import assert from "node:assert/strict";
import { emojify, checkState, checksOf, isBot, discussionOf, currentPrOf, menuOf, PR_FIELDS, PR_THREADS_QUERY } from "./pr.js";

const t = (name, fn) => { fn(); console.log("ok", name); };

t("champs et requête", () => {
  assert.equal(PR_FIELDS, "number,title,url,isDraft,isCrossRepository,author,additions,deletions,changedFiles,body,reviews,statusCheckRollup");
  assert.match(PR_THREADS_QUERY, /query\(\$owner:String!,\$name:String!,\$number:Int!\)/);
});

t("checkState", () => {
  assert.equal(checkState({ conclusion: "SKIPPED" }), "ok");
  assert.equal(checkState({ state: "ERROR" }), "ko");
  assert.equal(checkState({ status: "IN_PROGRESS" }), "running");
});

const roll = [
  { __typename: "CheckRun", name: "SonarQube Code Analysis", conclusion: "SUCCESS", detailsUrl: "https://s1" },
  { __typename: "CheckRun", name: "sonarcloud", conclusion: "FAILURE", detailsUrl: "https://s2" },
  { __typename: "StatusContext", context: "jenkins/pr-merge", state: "PENDING", targetUrl: "https://j" },
  { __typename: "CheckRun", name: "lint", conclusion: "SUCCESS" },
  { __typename: "CheckRun", name: "test", conclusion: "FAILURE", detailsUrl: "https://t" },
  { __typename: "CheckRun", conclusion: "FAILURE" },
];
t("checks", () => {
  assert.deepEqual(checksOf(roll).sonar, { state: "ko", url: "https://s2" });
  assert.deepEqual(checksOf(roll).ci, { text: "1 en échec · 1 en cours · 1 ✓", state: "ko" });
  assert.deepEqual(checksOf(roll).list.map((c) => c.name), ["test", "jenkins/pr-merge", "lint"]);
});
t("url de check : https seulement", () => {
  const r = checksOf([{ name: "a", conclusion: "FAILURE", detailsUrl: "file:///etc/passwd" }, { name: "b", conclusion: "FAILURE", targetUrl: "https://ci/x" }]);
  assert.deepEqual(r.list.map((c) => c.url), [null, "https://ci/x"]);
});
t("sans check", () => {
  assert.deepEqual(checksOf(null), { sonar: null, ci: null, list: [] });
  assert.deepEqual(checksOf([]), { sonar: null, ci: null, list: [] });
});

const rev = (login, state, n, body = "") => ({ author: { login }, state, submittedAt: `2026-01-0${n}`, body });
const base = { number: 4, title: "T", url: "u", isDraft: false, author: { login: "Me" }, additions: 3, deletions: 1, changedFiles: 2, body: "x", reviews: [], statusCheckRollup: null };

t("approbations ma PR", () => {
  const r = currentPrOf({ ...base, reviews: [rev("a", "APPROVED", 1), rev("c", "APPROVED", 2)] }, { me: "me" });
  assert.equal(r.approvals, "Prête pour la QA");
  assert.equal(r.mine, true);
  assert.deepEqual(r.diff, { additions: 3, deletions: 1, files: 2 });
});
t("approbations PR d'un autre", () => {
  const o = { ...base, author: { login: "bob" } };
  assert.equal(currentPrOf({ ...o, reviews: [rev("a", "APPROVED", 1), rev("c", "CHANGES_REQUESTED", 2)] }, { me: "me" }).approvals, "1/2");
  assert.equal(currentPrOf({ ...o, reviews: [rev("a", "APPROVED", 1), rev("c", "APPROVED", 2)] }, { me: "me" }).approvals, "2/2");
});
t("relecteurs", () => {
  const o = { ...base, author: { login: "bob" }, reviews: [rev("a", "APPROVED", 1), rev("c", "COMMENTED", 2), rev("bob", "APPROVED", 3), { author: null, state: "APPROVED", submittedAt: "2026-01-04" }, rev("d", "APPROVED", 5), rev("d", "DISMISSED", 6)] };
  assert.deepEqual(currentPrOf(o, { me: "me" }).reviewers, [{ login: "a", state: "APPROVED" }, { login: "ghost", state: "APPROVED" }]);
});
t("relecture demandée sur ma PR", () => {
  assert.equal(currentPrOf(base, { me: "me", reviewAsked: true }).reviewAsked, false);
  assert.equal(currentPrOf({ ...base, author: { login: "bob" } }, { me: "me", reviewAsked: true }).reviewAsked, true);
});
t("shortcodes GitHub", () => {
  assert.equal(emojify(":heavy_check_mark:  renoshield :x: :inconnu: 10:30:00"), "✔️  renoshield ❌️ :inconnu: 10:30:00");
  assert.equal(emojify(":no_entry_sign: poso :factory_worker: :octocat:"), "🚫 poso 🧑‍🏭 :octocat:");
  assert.equal(currentPrOf({ ...base, body: ":rocket: go" }, { me: "me" }).body, "🚀 go");
});
t("corps vide", () => assert.equal(currentPrOf({ ...base, body: "  \n" }, { me: "me" }).body, null));

const th = (path, over) => ({ isResolved: false, path, line: 1, originalLine: null, all: { totalCount: 2 }, first: { nodes: [{ author: { __typename: "User", login: "x" } }] }, last: { nodes: [{ author: { login: "x" } }] }, comments: { nodes: [{ author: { login: "x" }, body: "b" }] }, ...over });
const resp = (threads, over = {}) => ({ data: { viewer: { login: "me" }, repository: { pullRequest: { reviewThreads: { nodes: threads }, comments: { nodes: [] }, reviews: { nodes: [] }, ...over } } } });
const threads = [
  th("carol", { isResolved: true }),
  th("alice", { last: { nodes: [{ author: { login: "alice" } }] }, all: { totalCount: 2 } }),
  th("dave", { last: { nodes: [{ author: { login: "me" } }] }, all: { totalCount: 2 } }),
];
t("fils ma PR", () => {
  const d = discussionOf(resp(threads), true);
  assert.deepEqual(d.threads.map((x) => x.where), ["alice:1", "dave:1"]);
  assert.equal(d.pending, 1);
});
t("fils PR d'un autre : résolus retirés, ordre de GitHub", () => {
  assert.deepEqual(discussionOf(resp(threads), false).threads.map((x) => x.where), ["alice:1", "dave:1"]);
});
t("hors fil", () => {
  const d = discussionOf(resp([], {
    comments: { nodes: [{ author: { login: "bob" }, body: "hello" }, { author: { login: "me" }, body: "mine" }] },
    reviews: { nodes: [{ author: { login: "alice" }, body: "à revoir" }, { author: { login: "z" }, body: "" }] },
  }), true);
  assert.deepEqual(d.notes.map((n) => n.author), ["bob", "alice"]);
});
t("avis sans texte", () => assert.deepEqual(discussionOf(resp([], { reviews: { nodes: [{ author: { login: "z" }, body: " " }] } }), true).notes, []));
t("bots", () => {
  assert.equal(isBot({ __typename: "Bot", login: "sonarqubecloud" }), true);
  assert.equal(isBot({ login: "copilot[bot]" }), true);
  assert.equal(isBot({ login: "bob" }), false);
});
t("auteur absent", () => {
  const d = discussionOf(resp([th("a", { comments: { nodes: [{ author: null, body: "b" }] } })], { comments: { nodes: [{ author: null, body: "n" }] } }), true);
  assert.equal(d.threads[0].comments[0].author, "ghost");
  assert.equal(d.notes[0].author, "ghost");
});
t("fil sans ligne", () => {
  const d = discussionOf(resp([th("a.js", { line: null, originalLine: 12 }), th("a.js", { line: null, originalLine: null })]), false);
  assert.deepEqual(d.threads.map((x) => x.where), ["a.js:12", "a.js"]);
});
t("menu : toutes les actions sur ma PR, relire et tester sur celle d'un autre", () => {
  assert.deepEqual(menuOf({ mine: true }).map((a) => a.task), ["review", "review comments", "rebase", "recette", "test", "update-desc"]);
  assert.deepEqual(menuOf({ mine: false }).map((a) => a.task), ["review", "test"]);
});
t("sans pullRequest", () => assert.throws(() => discussionOf({ data: {} }, true), /sans pullRequest/));
