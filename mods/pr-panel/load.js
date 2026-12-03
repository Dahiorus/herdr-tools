// Target following and PR loading of the PR panel. Pure, no herdr import: `run` is injected
// (herdr's `exec` live, a fake under node). node mods/pr-panel/load.test.js checks it.
import { ghCommand, githubRepo, profileAccount } from "./profile.js";
import { PR_FIELDS, PR_THREADS_QUERY, discussionOf, currentPrOf } from "./pr.js";

// null: keep the last PR (nothing focused, or a mod pane that has no terminal).
export function targetOf(focused, panes, spaces) {
  const pane = focused?.pane && panes.find((p) => p.pane === focused.pane);
  if (!pane?.terminal) return null;
  const on = spaces.find((s) => s.id === focused.space)?.machine ?? null;
  return { key: [pane.terminal, pane.cwd, pane.branch, on].join("\n"), space: focused.space, terminal: pane.terminal, cwd: pane.cwd, branch: pane.branch, on };
}

// A new target empties the panel, except a plain cd: the old PR stays until the new answer replaces it.
export const resetsPanel = (prev, next) => !prev || ["space", "terminal", "branch", "on"].some((k) => prev[k] !== next[k]);

// Counter of requests: only the answer of the last one is applied.
export function latestOf() {
  let last = 0;
  return { start: () => ++last, isLatest: (id) => id === last };
}

const firstStderrLine = (r) => r.stderr.split("\n").map((l) => l.trim()).find(Boolean) ?? `gh a échoué (code ${r.code})`;

// readProfiles: null when the file is absent; a rejection (rights, I/O) is shown, never taken for "no profile".
const accountOf = async (readProfiles, owner) => {
  try {
    return { account: profileAccount(await readProfiles(), owner) };
  } catch (e) {
    return { error: `~/.claude/profiles.json illisible : ${e.message}` };
  }
};

// The review-requested set and the GraphQL answers (null when one failed): both fall back, never reject.
function fetchExtras(gh, list, repo, branch) {
  const [owner, name] = repo.split("/");
  const asked = gh(["pr", "list", "--repo", repo, "--head", branch, "--state", "open", "--search", "review-requested:@me", "--json", "number"])
    .then((r) => (r.code === 0 ? new Set(JSON.parse(r.stdout).map((p) => p.number)) : new Set()))
    .catch(() => new Set());
  const answers = Promise.all(list.map((p) =>
    gh(["api", "graphql", "-f", `query=${PR_THREADS_QUERY}`, "-f", `owner=${owner}`, "-f", `name=${name}`, "-F", `number=${p.number}`])
      .then((r) => (r.code === 0 ? JSON.parse(r.stdout) : null))
      .catch(() => null)));
  return Promise.all([asked, answers]);
}

// My login: from a GraphQL answer, else gh api user. Without it `mine` would be wrong: { error } instead.
async function loginOf(answers, gh) {
  const viewer = answers.find(Boolean)?.data?.viewer?.login;
  if (viewer !== undefined) return { me: viewer };
  const u = await gh(["api", "user", "--jq", ".login"]).catch((e) => ({ code: 1, stderr: e.message }));
  return u.code === 0 ? { me: u.stdout.trim() } : { error: `Compte GitHub introuvable : ${firstStderrLine(u)}` };
}

function prOf(p, answer, me, asked) {
  let discussion = null;
  try {
    if (answer) discussion = discussionOf(answer, (p.author?.login ?? "").toLowerCase() === me.toLowerCase());
  } catch { /* threads not fetched: the panel shows it */ }
  return currentPrOf(p, { me, reviewAsked: asked, discussion });
}

const prsOf = (list, answers, me, reviewAsked) => list.map((p, i) => prOf(p, answers[i], me, reviewAsked.has(p.number)));

// Number of the branch's merged PR of the repo itself (not a fork's), else null. Never rejects: a failed search is "no PR".
async function mergedOf(gh, repo, branch) {
  if (branch === "main") return null;
  try {
    const r = await gh(["pr", "list", "--repo", repo, "--head", branch, "--state", "merged", "--json", "number,isCrossRepository"]);
    return r.code === 0 ? (JSON.parse(r.stdout).find((p) => !p.isCrossRepository)?.number ?? null) : null;
  } catch {
    return null;
  }
}

async function load({ cwd, branch, on, run, readProfiles }) {
  const opts = { cwd, on };
  const origin = await run("git", ["remote", "get-url", "origin"], opts);
  const repo = origin.code === 0 ? githubRepo(origin.stdout) : null;
  if (!repo) return { kind: "none" };
  if (!branch) return { kind: "nobranch" };
  const { account, error } = await accountOf(readProfiles, repo.split("/")[0]);
  if (error) return { kind: "error", message: error };
  const gh = (args) => run(...ghCommand(account, args), opts);

  const main = await gh(["pr", "list", "--repo", repo, "--head", branch, "--state", "open", "--json", PR_FIELDS]);
  if (main.code !== 0) return { kind: "error", message: firstStderrLine(main) };
  const list = JSON.parse(main.stdout).filter((p) => !p.isCrossRepository);
  if (!list.length) return { kind: "nopr", branch, merged: await mergedOf(gh, repo, branch) };
  const [reviewAsked, answers] = await fetchExtras(gh, list, repo, branch);
  const { me, error: meError } = await loginOf(answers, gh);
  if (meError) return { kind: "error", message: meError };
  return { kind: "pr", repo, branch, prs: prsOf(list, answers, me, reviewAsked) };
}

// Never rejects: an unreachable machine or a missing git/gh is a { kind: "error" }.
export const loadPanel = (args) => load(args).catch((e) => ({ kind: "error", message: e.message }));
