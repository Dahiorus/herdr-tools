// The columns of a gh list item: its author (meta) and, for a PR, its status (tag).
// Pure, no imports: `node mods/start-work/github.test.js` checks it.
export const prStatus = (pr) => (pr.isDraft ? "Brouillon" : "Prête");

// Theme color names, so tags follow light and dark mode.
export const STATUS_COLORS = { Prête: "ansi2", Brouillon: "muted" };
// The meta of my PR that needs me (ready for QA, changes requested), so it stands out (other meta stay dim).
export const META_COLORS = { "Prête pour la QA": "ansi2", "Changements demandés": "ansi1" };
// Only my PRs' meta gets a color: a Jira status could carry the same words.
export const metaColor = (i) => (["feedback", "mine", "mineAll"].includes(i.group) ? META_COLORS[i.meta] : undefined);

export const authorLogin = (item) => item.author?.login ?? "";

// isDraft and reviews are gh pr fields only: gh issue list rejects them.
// shortcut: gh pr list reads the first 100 reviews only; page with gh api if a PR gets more.
export const GH_LISTS = {
  pr: { fields: "number,title,author,url,isDraft,reviews", meta: authorLogin, tag: prStatus },
  issue: { fields: "number,title,author,url", meta: authorLogin },
};

// The gh pr list arguments of the two lists; the groups below are cut from them.
export const PR_LISTS = { toReview: ["--search", "review-requested:@me"], mine: ["--author", "@me"] };

const COMMENTS = { kind: "comments", button: "Retours", hint: "traiter les retours" };
// mineAll: my PRs when the threads query failed (no split into Retours / Mes PR).
export const GROUPS = [
  { id: "toReview", label: "À relire", kind: "review", button: "Relire", hint: "relire" },
  { id: "feedback", label: "Retours sur mes PR", ...COMMENTS },
  { id: "mine", label: "Mes PR", kind: "switch", button: "Reprendre", hint: "reprendre la PR" },
  { id: "mineAll", label: "Mes PR", ...COMMENTS },
  { id: "toFix", label: "À corriger", kind: "issue", button: "Lancer", hint: "lancer le travail" },
  { id: "fixing", label: "En cours de correction" },
  { id: "features", label: "Features", kind: "task", button: "Lancer", skill: "/feature" },
  { id: "corrections", label: "Corrections", kind: "task", button: "Lancer", skill: "/bugfix" },
];

// My open PRs with their review threads. $n is the number of my PRs (GitHub bills what is asked, not what is found), 50 at most, with the last 100 threads per PR: more is unreadable anyway, and the newest threads are the pending ones (issue #10).
export const THREADS_QUERY = `query($q: String!, $n: Int!) {
  viewer { login }
  search(query: $q, type: ISSUE, first: $n) {
    nodes { ... on PullRequest { number reviewThreads(last: 100) { nodes {
      isResolved
      all: comments { totalCount }
      first: comments(first: 1) { nodes { author { __typename login } } }
      last: comments(last: 1) { nodes { author { login } } }
    } } } }
  }
}`;
export const threadsSearch = (repo) => `repo:${repo} is:pr is:open author:@me`;

// A thread I owe an answer to (the threads of /pr comments).
export const isPending = (thread, me) => {
  const lower = (c) => c?.author?.login?.toLowerCase();
  const mine = lower(thread.last?.nodes?.[0]) === me.toLowerCase();
  if (thread.isResolved) return false;
  if (thread.first?.nodes?.[0]?.author?.__typename === "Bot") return false;
  return !mine || thread.all?.totalCount === 1;
};

// Numbers of my PRs with a pending thread; throws when the response lacks search.nodes.
export const feedbackNumbers = (response) => {
  const nodes = response?.data?.search?.nodes;
  if (!Array.isArray(nodes)) throw new Error("réponse GraphQL sans search.nodes");
  const me = response.data.viewer?.login ?? "";
  return new Set(nodes.filter((n) => (n.reviewThreads?.nodes ?? []).some((t) => isPending(t, me))).map((n) => n.number));
};

export const APPROVALS_FOR_QA = 2;

// The row of a gh list item, as the dialog lists it.
export const ghRow = (kind, raw) => {
  const list = GH_LISTS[kind];
  return { id: "#" + raw.number, title: raw.title, meta: list.meta(raw), tag: list.tag?.(raw), url: raw.url };
};

// Each reviewer's last verdict; a comment or a pending review is not one.
export const lastVerdicts = (reviews) => {
  const last = new Map();
  const sorted = reviews.filter((r) => r.state !== "COMMENTED" && r.state !== "PENDING")
    .sort((a, b) => (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));
  for (const r of sorted) last.set(r.author?.login ?? "", r.state);
  return last;
};

export const myPrMeta = (reviews) => {
  const verdicts = [...lastVerdicts(reviews).values()];
  if (verdicts.includes("CHANGES_REQUESTED")) return "Changements demandés";
  const approvals = verdicts.filter((v) => v === "APPROVED").length;
  return approvals >= APPROVALS_FOR_QA ? "Prête pour la QA" : `${approvals}/${APPROVALS_FOR_QA}`;
};

const mineGroup = (raw, feedback) => (feedback === null ? "mineAll" : feedback.has(raw.number) ? "feedback" : "mine");
const rank = (row) => GROUPS.findIndex((g) => g.id === row.group);

// feedback: Set of my PR numbers with pending threads, or null when the threads query failed.
export const prRows = ({ toReview, mine, feedback }) => {
  const mineNumbers = new Set(mine.map((raw) => raw.number));
  return [
    ...toReview.filter((raw) => !mineNumbers.has(raw.number)).map((raw) => ({ ...ghRow("pr", raw), group: "toReview" })),
    ...mine.map((raw) => ({ ...ghRow("pr", raw), meta: myPrMeta(raw.reviews ?? []), group: mineGroup(raw, feedback) })),
  ].sort((a, b) => rank(a) - rank(b));
};

// shortcut: 100 open PRs only; a PR of another repo is not seen; a PR aimed at a non-default branch is not linked by GitHub (except through "Development").
export const fixingArgs = (repo) => ["pr", "list", "--repo", repo, "--json", "number,isDraft,closingIssuesReferences", "--limit", "100"];

// Issue URL → the open PRs that close it, in the order of prs. URLs are canonical, so a renamed repo still matches and another repo's issue never does.
const addFixing = (map, ref, pr) => map.set(ref.url, [...(map.get(ref.url) ?? []), { number: pr.number, isDraft: pr.isDraft }]);
const addPr = (map, pr) => (pr.closingIssuesReferences ?? []).forEach((ref) => addFixing(map, ref, pr));
export const fixingPrs = (prs) => {
  const map = new Map();
  for (const pr of prs) addPr(map, pr);
  return map;
};

// The first fixing PR, in its status color, and how many others.
export const fixTag = (prs) => ({
  tag: `PR #${prs[0].number}` + (prs.length > 1 ? ` +${prs.length - 1}` : ""),
  tagColor: STATUS_COLORS[prStatus(prs[0])],
});

const issueRow = (raw, fixing) => {
  const prs = fixing.get(raw.url);
  return { ...ghRow("issue", raw), ...(prs ? { group: "fixing", ...fixTag(prs) } : { group: "toFix" }) };
};

// fixing: Map from fixingPrs, or null when the PR list failed (rows stay ungrouped).
export const issueRows = (raws, fixing) =>
  fixing === null ? raws.map((r) => ghRow("issue", r)) : raws.map((r) => issueRow(r, fixing)).sort((a, b) => rank(a) - rank(b));

// A row's tag color: the one it carries, else its PR status color.
export const tagColor = (row) => row.tagColor ?? STATUS_COLORS[row.tag];

// The list's children: a title before the first row of each group, then the rows.
const titleBefore = (items, n) => {
  const group = GROUPS.find((g) => g.id === items[n].group);
  const first = group && items[n - 1]?.group !== group.id;
  return first ? [{ title: group.label, count: items.filter((i) => i.group === group.id).length }] : [];
};
export const groupLayout = (items) => items.flatMap((item, n) => [...titleBefore(items, n), { item, n }]);

// Going up onto a group's first row targets its title, so the title shows too.
export const listIndex = (items, at, up = false) => {
  const layout = groupLayout(items);
  const i = layout.findIndex((c) => c.n === at);
  return Math.max(0, up && layout[i - 1]?.title ? i - 1 : i);
};
