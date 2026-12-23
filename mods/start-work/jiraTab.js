// Third tab, Jira or Tâches: loads it, and refreshes the tasks while the window is open. For Jira, reads the repo's
// source from .config.json, fetches its tickets, saves a source typed once. Also takes a ticket over before its agent
// starts.
import { readTextFile, writeTextFile, appHome, notify, window } from "herdr";
import { jiraSource, withSource } from "./jira.js";
import { fetchTickets, fetchTasks, assess, takeTicket } from "./launch.js";
import { repoWithoutJira, taskList, taskRank } from "./tasks.js";

// Hidden: Herdr reloads the mod when any other file of its folder is saved.
const CONFIG = () => `${appHome()}/mods/start-work/.config.json`;
const FIX = "À corriger dans mods/start-work/.config.json.";
const REFRESH_MS = 5000;

// True when .config.json has a source for the repo, or cannot be read (loadJira then shows why).
async function hasJiraSource(view) {
  try { return Boolean(jiraSource(await readTextFile(CONFIG()), view.repo)); } catch { return true; }
}

// Tâches if the profile has no Jira, or if the repo has no Jira source and a readable remaining-work file with
// a Features or Corrections section; Jira otherwise. A Jira source is not worth reading the file: it skips fetchTasks.
// Tâches stays loading until issuesLoaded (null: nothing to wait for), as taskList needs the issues; Jira does not wait.
export async function loadThird(view, noJiraProfile, issuesLoaded, on, cx) {
  const skip = !noJiraProfile && await hasJiraSource(view);
  const found = skip ? null : await fetchTasks(view.repo, on);
  if (found && repoWithoutJira(noJiraProfile, found)) {
    [view.third, view.lists.task] = ["task", null];
    cx.notify();
    await issuesLoaded;
    view.lists.task = taskList(found, view.lists.issue);
    cx.timer.every(REFRESH_MS, (cx) => refreshTasks(view, on, cx));
    return cx.notify();
  }
  view.third = "jira";
  await loadJira(view, cx);
}

export function showTasks(view, found, item) {
  view.lists.task = taskList(found, view.lists.issue);
  if (view.tab === "task") view.hovered = null; // the rows moved under the pointer; other tabs keep their button
  const at = item ? taskRank(view.items(), item) : -1;
  if (at >= 0 && at !== view.at) view.select(at); // selecting scrolls; another tab or filtered out: the selection stays
}

// Reads the remaining work again, one read at a time. Dropped if a launch or a mark is running, or changed the list meanwhile.
function refreshTasks(view, on, cx) {
  if (view.busy || view.refreshing || !window()?.visible) return;
  view.refreshing = true;
  const before = view.lists.task;
  cx.spawn(async (cx) => {
    const found = await fetchTasks(view.repo, on);
    view.refreshing = false;
    if (view.busy || view.lists.task !== before) return;
    if (JSON.stringify(taskList(found, view.lists.issue)) === JSON.stringify(before)) return;
    showTasks(view, found, view.tab === "task" ? view.items()[view.at] : null);
    cx.notify();
  });
}

// view.source: the repo's Jira source once its tickets were read, even in error; null meanwhile, or without a source.
export async function loadJira(view, cx) {
  let source;
  view.source = null;
  try {
    view.configText = await readTextFile(CONFIG());
    source = jiraSource(view.configText, view.repo);
  } catch (e) {
    // No setup here: saving would overwrite every other repo's source.
    view.lists.jira = { error: `.config.json illisible : ${e.message}. ${FIX}` };
    return cx.notify();
  }
  if (!source) {
    view.lists.jira = { error: `Pas de source Jira pour ${view.repo}. Tape une clé de projet, filter=ID ou du JQL, puis Entrée. Pour la changer ensuite : mods/start-work/.config.json.`, setup: true };
    return cx.notify();
  }
  view.lists.jira = null;
  cx.notify();
  try {
    view.lists.jira = await fetchTickets(source, view.machine);
  } catch (e) {
    view.lists.jira = { error: `${e.message} (source « ${source} ». ${FIX})` };
  }
  view.source = source;
  cx.notify();
}

export async function saveJira(view, source, cx) {
  try {
    await writeTextFile(CONFIG(), withSource(view.configText, view.repo, source), view.configText ?? null);
  } catch (e) {
    await loadJira(view, cx); // re-read, so Enter again writes on top of the current file
    if (view.lists.jira?.setup) view.lists.jira.error = `Enregistrement refusé : ${e.message}. Réessaie avec Entrée.`;
    return cx.notify();
  }
  view.input.set_value("");
  view.filter = "";
  await loadJira(view, cx);
}

export function startTicket(view, item, cx) {
  view.busy = item.id; cx.notify();
  cx.spawn(async (cx) => {
    const d = await assess(item, view.machine);
    if (!d.stop && !d.ask) return takeOver(view, item, d.mine, cx);
    view.busy = null;
    if (d.ask) view.confirming = { item, mine: d.mine };
    else if (d.reload) await loadJira(view, cx);
    cx.notify();
  });
}

export function takeOver(view, item, mine, cx) {
  view.busy = item.id; cx.notify();
  cx.spawn(async (cx) => {
    const failure = await takeTicket(item, mine, view.machine);
    if (!failure) return view.launch("jira", item, cx);
    view.busy = null;
    notify({ ...failure, level: "error" });
    await loadJira(view, cx); // notifies
  });
}
