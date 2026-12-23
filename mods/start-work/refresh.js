// Loading and refreshing the lists of Start work.
import { notify, window } from "herdr";
import { fetchGh, fetchTickets, readGh } from "./launch.js";

const ROUND_MS = 120000;
const NOT_REFRESHED = { pr: "PR non rafraîchies", issue: "Issues non rafraîchies", jira: "Tickets non rafraîchis" };
const DETECTED_GROUPS = ["feedback", "mine", "toFix", "fixing"]; // only a successful detection gives them

export async function loadGh(view, kind, account, on, profiles, cx) {
  view.lists[kind] = await fetchGh(kind, view.repo, account, on, profiles);
  cx.notify();
}

const suspended = (view) => Boolean(view.busy || view.confirming);
const hasGroups = (list) => Array.isArray(list) && list.some((row) => DETECTED_GROUPS.includes(row.group));
const failure = (found, shown) => found.error ?? (hasGroups(shown) ? found.undetected : undefined);

// {rows, undetected} or {error}; never rejects.
async function readList(view, kind, account, on, profiles) {
  try {
    if (kind === "jira") return { rows: await fetchTickets(view.source, view.machine) };
    return await readGh(kind, view.repo, account, on, profiles);
  } catch (e) {
    return { error: e.message };
  }
}

// The selected item stays selected; gone, its rank stays and render keeps it within the list.
function replaceList(view, kind, rows) {
  const selected = view.tab === kind ? view.items()[view.at] : null; // a task's id is not unique
  view.lists[kind] = rows;
  const at = selected ? view.items().findIndex((item) => item.id === selected.id) : -1;
  if (at >= 0 && at !== view.at) view.select(at); // selecting scrolls
}

// Every two minutes, reads the PRs, issues and tickets again, one round at a time; each list shows as soon as it answers.
export function startRefresh(view, account, on, profiles, cx) {
  const toasted = new Map(); // kind -> the list shown when its failure was toasted, until it answers again
  let running = false;

  const showFailure = (kind, shown, body) => {
    if (shown?.error || toasted.get(kind) === shown) return; // a list in error already shows it
    toasted.set(kind, shown);
    notify({ title: NOT_REFRESHED[kind], body, level: "warning" });
  };

  // Dropped if a launch, a mark or a confirmation is running, or if the list was loaded again meanwhile.
  const refreshList = async (kind, cx) => {
    const shown = view.lists[kind];
    const found = await readList(view, kind, account, on, profiles);
    if (suspended(view) || view.lists[kind] !== shown) return;
    const error = failure(found, shown);
    if (error !== undefined) return showFailure(kind, shown, error);
    toasted.delete(kind);
    if (JSON.stringify(found.rows) === JSON.stringify(shown)) return;
    replaceList(view, kind, found.rows);
    cx.notify();
  };

  cx.timer.every(ROUND_MS, (cx) => {
    if (running || suspended(view) || !window()?.visible) return;
    running = true;
    cx.spawn(async (cx) => {
      const kinds = view.source ? ["pr", "issue", "jira"] : ["pr", "issue"];
      try { await Promise.all(kinds.map((kind) => refreshList(kind, cx))); } finally { running = false; }
    });
  });
}
