// Pure, no herdr import: node mods/pr-panel/pr.test.js checks it.
import { EMOJI } from "./emoji.js";
import { lastVerdicts, myPrMeta, isPending, prStatus, APPROVALS_FOR_QA } from "./github.js";

export const PR_FIELDS = "number,title,url,isDraft,isCrossRepository,author,additions,deletions,changedFiles,body,reviews,statusCheckRollup";

const KO = ["FAILURE", "ERROR", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE"];
const OK = ["SUCCESS", "NEUTRAL", "SKIPPED"];
export const checkState = (check) => {
  const v = check.conclusion || check.state || check.status;
  return OK.includes(v) ? "ok" : KO.includes(v) ? "ko" : "running";
};

const SEVERITY = { ko: 0, running: 1, ok: 2 };
const worst = (states) => states.reduce((a, b) => (SEVERITY[b] < SEVERITY[a] ? b : a));
const COUNTS = [["ko", (n) => `${n} en échec`], ["running", (n) => `${n} en cours`], ["ok", (n) => `${n} ✓`]];

const httpsOnly = (url) => (/^https:\/\//.test(url ?? "") ? url : null);

export const checksOf = (rollup) => {
  const all = (rollup ?? []).map((c) => ({ name: c.name ?? c.context, state: checkState(c), url: httpsOnly(c.detailsUrl ?? c.targetUrl) }))
    .filter((c) => c.name);
  const isSonar = (c) => /sonar/i.test(c.name);
  const sonars = all.filter(isSonar);
  const others = all.filter((c) => !isSonar(c));
  const sonarState = sonars.length && worst(sonars.map((c) => c.state));
  const sonar = sonars.length ? { state: sonarState, url: sonars.find((c) => c.state === sonarState).url } : null;
  const text = COUNTS.map(([s, f]) => [others.filter((c) => c.state === s).length, f]).filter(([n]) => n).map(([n, f]) => f(n)).join(" · ");
  const ci = others.length ? { text, state: worst(others.map((c) => c.state)) } : null;
  const list = ["ko", "running", "ok"].flatMap((s) => others.filter((c) => c.state === s));
  return { sonar, ci, list };
};

// The markdown view doesn't know GitHub shortcodes. Unknown ones stay as written.
export const emojify = (text) => text.replace(/:([a-z0-9_+-]+):/g, (m, name) => EMOJI[name] ?? m);

export const isBot = (author) => author?.__typename === "Bot" || /\[bot\]$/.test(author?.login ?? "");

export const PR_THREADS_QUERY = `query($owner:String!,$name:String!,$number:Int!){viewer{login} repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(last:100){nodes{isResolved path line originalLine all:comments{totalCount} first:comments(first:1){nodes{author{__typename login}}} last:comments(last:1){nodes{author{login}}} comments(last:20){nodes{author{__typename login} body}}}} comments(last:50){nodes{author{__typename login} body}} reviews(last:50){nodes{author{__typename login} body}} }}}`;

const GHOST = "ghost";
const comment = (c) => ({ author: c.author?.login ?? GHOST, body: emojify(c.body ?? ""), bot: isBot(c.author) });
const whereOf = (t) => { const l = t.line ?? t.originalLine; return l == null ? t.path : `${t.path}:${l}`; };

export const discussionOf = (response, mine) => {
  const pr = response?.data?.repository?.pullRequest;
  if (!pr) throw new Error("réponse GraphQL sans pullRequest");
  const me = response.data.viewer?.login ?? "";
  const threads = (pr.reviewThreads?.nodes ?? []).filter((t) => !t.isResolved).map((t) => ({
    where: whereOf(t), pending: isPending(t, me), comments: (t.comments?.nodes ?? []).map(comment),
  }));
  if (mine) threads.sort((a, b) => b.pending - a.pending); // stable: ties keep GitHub's order
  const notes = [...(pr.comments?.nodes ?? []), ...(pr.reviews?.nodes ?? [])]
    .filter((c) => (c.body ?? "").trim() && c.author?.login?.toLowerCase() !== me.toLowerCase()).map(comment);
  return { me, threads, notes, pending: threads.filter((t) => t.pending).length };
};

const DECISIVE = ["APPROVED", "CHANGES_REQUESTED"]; // a final DISMISSED is no verdict any more

// The ⋯ menu: /pr actions not already a button (Relire, Retours, Reprendre, Squash, Merge). Others' PRs: their author acts.
export const menuOf = (pr) => [
  { label: pr.mine ? "Relire ma PR" : "Relire", task: "review" },
  pr.mine && { label: "Relire et traiter les retours", task: "review comments" },
  pr.mine && { label: "Rebase", task: "rebase" },
  pr.mine && { label: "Recette", task: "recette" },
  { label: "Lancer les tests", task: "test" },
  pr.mine && { label: "Réécrire la description", task: "update-desc" },
].filter(Boolean);

export const currentPrOf = (pr, { me, reviewAsked, discussion }) => {
  const login = pr.author?.login ?? GHOST;
  const mine = login.toLowerCase() === (me ?? "").toLowerCase();
  const verdicts = lastVerdicts(pr.reviews ?? []);
  const approved = [...verdicts.values()].filter((v) => v === "APPROVED").length;
  return {
    number: pr.number, title: pr.title, url: pr.url, status: prStatus(pr),
    diff: { additions: pr.additions, deletions: pr.deletions, files: pr.changedFiles },
    approvals: mine ? myPrMeta(pr.reviews ?? []) : `${approved}/${APPROVALS_FOR_QA}`,
    reviewers: [...verdicts].filter(([l, v]) => l.toLowerCase() !== login.toLowerCase() && DECISIVE.includes(v)).map(([l, state]) => ({ login: l || GHOST, state })),
    mine, reviewAsked: !mine && !!reviewAsked,
    checks: checksOf(pr.statusCheckRollup), discussion, body: emojify((pr.body ?? "").trim()) || null,
  };
};
