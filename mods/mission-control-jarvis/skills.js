// Ce que les cartes du HUD lancent : les skills de claude-config, avec les règles de Start work (start.js, copié).
import { agentTask, firstLine, refusal, takeSteps } from "./start.js";

const itemOf = (i) => ({ id: i.key, type: i.type, url: i.url, statusCategory: i.cat, statusName: i.status });

// Le HUD ne liste que mes tickets : jamais d'attribution, seulement le passage « En cours ».
export function ticketStart(i) {
  const item = itemOf(i), reason = refusal(item, true);
  return reason ? { reason } : { task: agentTask("jira", item), steps: takeSteps(item, true) };
}

// La liste a jusqu'à 3 min : relire le ticket avant de le prendre. {title, body} s'il n'est plus à moi ou a changé de statut, sinon null.
export async function ticketChanged(i, acli) {
  try {
    const r = await acli(["jira", "workitem", "search", "--jql", `key = ${i.key} AND assignee = currentUser()`, "--json"]);
    if (r.code !== 0) return { title: `${i.key} illisible dans Jira`, body: firstLine(r) || "acli a échoué" };
    const now = JSON.parse(r.stdout)[0]?.fields.status.name;
    return now === i.status ? null : { title: `${i.key} a changé dans Jira`, body: now ? `il est « ${now} »` : "il ne t'est plus attribué" };
  } catch (e) { return { title: `${i.key} illisible dans Jira`, body: e.message }; }
}

const MINE = [["Reprendre", "switch"], ["Recette", "recette"], ["Relire et traiter", "review comments"], ["Rebase", "rebase"],
  ["Tests", "test"], ["Description", "update-desc"], ["Squash", "squash"], ["Merge", "merge"]];
const OTHERS = [["Relire", "review"], ["Tests", "test"]];

export const prActions = (p, mine) => [...(mine && p.unresolved ? [[`Retours · ${p.unresolved}`, "comments"]] : []), ...(mine ? MINE : OTHERS)]
  .map(([label, action]) => ({ label, task: `/pr ${p.number} ${action}` }));
