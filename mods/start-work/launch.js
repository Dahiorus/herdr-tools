// Every outside call of Start work (gh, git, acli, herdr-app, browser).
import { exec, notify, readTextFile, writeTextFile, closeOverlay, props, window } from "herdr";
import { GH_LISTS, PR_LISTS, THREADS_QUERY, threadsSearch, feedbackNumbers, prRows, fixingArgs, fixingPrs, issueRows } from "./github.js";
import { ghCommand, json, sh } from "./run.js";
import { githubRepo } from "./profile.js";
import { firstLine, ticketRow, decide, takeSteps, takeWith, agentTask } from "./start.js";
import { toJql, projectKey, withoutBlocked } from "./jira.js";
import { remainingWorkFile, parseTasks, withMark, taskName, donePrompt } from "./tasks.js";
import { openUrl } from "./actions.js";

// Runs a JQL search on the repo's machine; summary because acli --fields key alone returns [null].
const searchKeys = (machine) => (jql, limit) =>
  json("acli", ["jira", "workitem", "search", "--jql", jql, "--fields", "summary", "--limit", String(limit), "--json"], { on: machine });

export async function fetchTickets(source, machine) {
  const [r, auth] = await Promise.all([
    json("acli", ["jira", "workitem", "search", "--jql", toJql(source), "--fields", "key,summary,status,assignee,issuetype", "--limit", "50", "--json"], { on: machine }),
    sh("acli", ["jira", "auth", "status"], { on: machine }),
  ]);
  // `self` points at an internal Atlassian host, not the site: take the site from auth status.
  const site = auth.stdout.match(/Site:\s*(\S+)/)?.[1];
  if (!site) throw new Error(auth.code !== 0 ? (firstLine(auth) || "acli jira auth status a échoué") : "site Jira absent de acli jira auth status (acli jira auth login)");
  const items = projectKey(source) === null ? r : await withoutBlocked(r, searchKeys(machine));
  return items.map((i) => ticketRow(i, site));
}

// GitHub repo (owner/name) of the origin remote, or an error message.
export async function originRepo(on) {
  try {
    const r = await sh("git", ["remote", "get-url", "origin"], on);
    if (r.code !== 0) return { error: firstLine(r) || "git remote get-url origin a échoué" };
    const repo = githubRepo(r.stdout);
    return repo ? { repo } : { error: "Le remote origin n'est pas un repo GitHub" };
  } catch (e) {
    return { error: e.message };
  }
}

// acli --fields key alone returns [null]: ask for summary. Rejects when acli fails.
export async function isMine(key, machine) {
  const r = await json("acli", ["jira", "workitem", "search", "--jql", `key = ${key} AND assignee = currentUser()`, "--fields", "summary", "--json"], { on: machine });
  return r.length > 0;
}

// {title, body} of the first failing step, or null once the ticket is taken.
export const takeTicket = (item, mine, machine) => takeWith(takeSteps(item, mine), (args) => sh("acli", args, { on: machine }));

// What Lancer does on a ticket: toasts a refusal or failure ({stop, reload}), else {mine, ask} (ask: confirm before taking it over).
export async function assess(item, machine) {
  let mine;
  try {
    mine = await isMine(item.id, machine);
  } catch (e) {
    notify({ title: `Prise en charge de ${item.id} impossible`, body: e.message, level: "error" });
    return { stop: true, reload: true };
  }
  const d = decide(item, mine);
  if (d.refusal) { notify({ title: d.refusal, body: "", level: "warning" }); return { stop: true }; }
  return { mine, ask: Boolean(d.ask) };
}

const ghList = (kind, repo, account, extra, on) =>
  json(...ghCommand(account, [kind, "list", "--repo", repo, "--json", GH_LISTS[kind].fields, "--limit", "50", ...extra]), on);

// {rows, undetected} of a gh list, or {error}; never rejects and shows nothing. PRs come as two lists (to review, mine) plus
// the threads query, tagged by group; issues come with the open PRs that close them.
export async function readGh(kind, repo, account, on, profiles) {
  try {
    return kind === "pr" ? await readPrs(repo, account, on) : await readIssues(repo, account, on);
  } catch (e) {
    return ghError(e, repo, account, on, profiles);
  }
}

const UNDETECTED = { pr: "Retours non détectés", issue: "PR de correction non détectées" };

// Rows of a gh list, or {error}; toasts a failed detection (the rows then come without groups).
export async function fetchGh(kind, repo, account, on, profiles) {
  const { rows, undetected, error } = await readGh(kind, repo, account, on, profiles);
  if (undetected) notify({ title: UNDETECTED[kind], body: undetected, level: "warning" });
  return rows ?? { error };
}

async function readIssues(repo, account, on) {
  const [issues, fixing] = await Promise.all([ghList("issue", repo, account, [], on), fetchFixing(repo, account, on)]);
  return { rows: issueRows(issues, fixing.error ? null : fixing.prs), undetected: fixing.error };
}

// Never rejects: {prs} (Map issue URL -> fixing PR) or {error}.
async function fetchFixing(repo, account, on) {
  try {
    return { prs: fixingPrs(await json(...ghCommand(account, fixingArgs(repo)), on)) };
  } catch (e) {
    return { error: e.message };
  }
}

async function readPrs(repo, account, on) {
  const [toReview, { mine, feedback }] = await Promise.all([
    ghList("pr", repo, account, PR_LISTS.toReview, on),
    readMine(repo, account, on),
  ]);
  return { rows: prRows({ toReview, mine, feedback: feedback.error ? null : feedback.numbers }), undetected: feedback.error };
}

// The threads query follows my list: it asks for that many PRs, and is not sent when there is none.
async function readMine(repo, account, on) {
  const mine = await ghList("pr", repo, account, PR_LISTS.mine, on);
  const feedback = mine.length ? await fetchFeedback(repo, account, mine.length, on) : { numbers: new Set() };
  return { mine, feedback };
}

// Never rejects: {numbers} (PRs of mine with a pending thread) or {error}.
async function fetchFeedback(repo, account, count, on) {
  try {
    const args = ["api", "graphql", "-f", `query=${THREADS_QUERY}`, "-f", `q=${threadsSearch(repo)}`, "-F", `n=${count}`];
    return { numbers: feedbackNumbers(await json(...ghCommand(account, args), on)) };
  } catch (e) {
    return { error: e.message };
  }
}

// A repo gh can't see gets the account that was used.
async function ghError(e, repo, account, on, profiles) {
  if (!/Could not resolve to a Repository/.test(e.message)) return { error: e.message };
  if (account) return { error: `Le compte gh ${account} (profil du projet) ne voit pas ${repo}.` };
  const login = (await exec("gh", ["api", "user", "--jq", ".login"], on).catch(() => null))?.stdout.trim();
  return { error: `Le compte gh actif${login ? ` (${login})` : ""} ne voit pas ${repo}, et aucun profil (${profiles}) ne couvre ce propriétaire. Change de compte avec gh auth switch.` };
}

// Opens the item in the browser, then closes the dialog; toasts on failure.
export async function openItem(item) {
  const error = await openUrl(item.url, window().platform);
  if (!error) return closeOverlay(props().overlay);
  notify({ title: "Ouverture impossible", body: error, level: "error" });
}

const gitOut = async (args, on) => {
  const r = await sh("git", args, on);
  if (r.code !== 0) throw new Error(firstLine(r) || `git ${args[0]} a échoué`);
  return r.stdout;
};

// Tasks of the text, each with its file: `path` in the repo, `file` absolute. null: no section to read.
const tasksOf = (md, path, file) => parseTasks(md)?.map((t) => ({ ...t, path, file })) ?? null;

// Remaining work read on the terminal's machine: {tasks} (null: no « Features » nor « Corrections » section) or {error}.
export async function fetchTasks(repo, on) {
  try {
    const root = (await gitOut(["rev-parse", "--show-toplevel"], on)).trim();
    const found = remainingWorkFile((await gitOut(["ls-files", "-z"], { ...on, cwd: root })).split("\0").filter(Boolean), repo);
    if (found.error) return { error: found.error };
    const file = `${root}/${found.path}`;
    const md = await readTextFile(file, { on: on.on });
    if (md === null) throw new Error(`${found.path} absent`);
    return { tasks: tasksOf(md, found.path, file) };
  } catch (e) {
    return { error: `Reste à faire illisible : ${firstLine({ stderr: e.message })}` };
  }
}

// Dates the task's mark in the remaining work (no date: removes it): {tasks} read back from the new text, or {error}. Never rejects.
export async function markTask(task, date, machine) {
  if (machine) return { error: "Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci." };
  try {
    const md = await readTextFile(task.file);
    const text = md === null ? null : withMark(md, task, date);
    if (text === null) return { error: "La tâche a changé dans le fichier." };
    // Agents and the user edit this file too: writeTextFile refuses if it no longer holds the text just read.
    if (text !== md) await writeTextFile(task.file, text, md);
    return { tasks: tasksOf(text, task.path, task.file) };
  } catch (e) {
    return { error: firstLine({ stderr: e.message }) };
  }
}

// Name of the agent's tab and its prompt; "done" settles a task, the other kinds are those of start.js.
export function agentTab(kind, item) {
  if (kind === "done") return [`Solder ${taskName(item)}`, donePrompt(item)];
  return [kind === "task" ? taskName(item) : item.id, agentTask(kind, item)];
}
