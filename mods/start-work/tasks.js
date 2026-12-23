// Tâches du reste à faire, fonctions pures. Seule la marque d'une tâche lancée s'y écrit (withMark).
const FILE_NAME = /(^|\/)(reste-a-faire|todo)\.md$/i;

export function remainingWorkFile(paths, repo) {
  const all = paths.filter((p) => FILE_NAME.test(p));
  const docs = all.filter((p) => p.startsWith("docs/"));
  const found = docs.length ? docs : all;
  if (found.length === 1) return { path: found[0] };
  if (!found.length) return { error: `Pas de reste à faire dans ${repo}. \`/todo add\` le crée dans docs/reste-a-faire.md.` };
  return { error: `Plusieurs reste à faire : ${found.join(", ")}. Garde-en un seul, ou mets-le dans docs/.` };
}

const titleOf = (text) => {
  const raw = text.match(/^\*\*(.+?)\*\*/)?.[1] ?? text.split("\n")[0].split(":")[0];
  return raw.replace(/[`*]/g, "").replace(/\b_+|_+\b/g, "").trim();
};

// Les deux sortes de sections lues, dans l'ordre d'affichage de leurs groupes (GROUPS, github.js).
const SECTIONS = [["features", /^feature/i], ["corrections", /^correction/i]];

const sectionOf = (name) => {
  const group = SECTIONS.find(([, pattern]) => pattern.test(name))?.[0];
  return group ? { group, section: name.trim() } : null;
};

const issueOf = (description) => description.match(/^\*\*.+?\*\*\s*\((#\d+)\b/)?.[1] ?? "";

const MARK = /^\s*\(lancée le (\d{4}-\d{2}-\d{2})\)\s*$/;

// Sépare le texte d'un point de sa marque, qui n'est jamais sa première ligne.
function readMark(lines) {
  const launched = lines.length > 1 ? lines.at(-1).match(MARK)?.[1] ?? "" : "";
  return { launched, description: (launched ? lines.slice(0, -1) : lines).join("\n").trimEnd() };
}

function closeTask(current, tasks) {
  if (!current) return;
  const lines = [...current.lines];
  lines[0] = lines[0].replace(/^\[ \] /, "");
  if (/^(~~|\[x\])/i.test(lines[0])) return;
  while (lines.length > 1 && !lines.at(-1).trim()) lines.pop(); // « last » désigne une ligne non vide
  const { launched, description } = readMark(lines);
  const { line, number, group, section } = current;
  const issue = issueOf(description);
  tasks.push({ key: `t${line}`, id: number || issue, group, section, issue, title: titleOf(description), description, meta: "", launched, first: line, last: line + lines.length - 1 });
}

const unindent = (text) => text.replace(/^(?: {1,4}|\t)/, "");

// Un titre ferme la tâche en cours ; seul un titre de niveau 1 ou 2 change de section.
function readHeading(state, [, marks, name], close) {
  close();
  if (marks.length <= 2) state.section = marks.length === 2 ? sectionOf(name) : null;
  state.seen ||= Boolean(state.section);
}

// Fait avancer l'état d'une ligne : titre, puce, suite ou fin de tâche.
function readLine(state, text, line) {
  const close = () => { closeTask(state.current, state.tasks); state.current = null; };
  const fence = /^\s*```/.test(text);
  const heading = !fence && !state.fenced && text.match(/^(#+)\s+(.*)/);
  if (fence) state.fenced = !state.fenced;
  if (heading) return readHeading(state, heading, close);
  if (!state.section) return;
  const item = fence || state.fenced ? null : text.match(/^(?:(\d+)\.|[-*])\s+(.*)/);
  if (item) { close(); state.current = { ...state.section, line, number: item[1] ?? "", lines: [item[2]] }; }
  else if (fence || state.fenced || text.trim() === "" || /^\s/.test(text)) state.current?.lines.push(unindent(text));
  else close();
}

export function parseTasks(md) {
  const state = { tasks: [], current: null, section: null, seen: false, fenced: false };
  md.split(/\r?\n/).forEach((text, line) => readLine(state, text, line));
  closeTask(state.current, state.tasks);
  return state.seen ? SECTIONS.flatMap(([group]) => state.tasks.filter((t) => t.group === group)) : null;
}

export const sameTask = (a, b) => a.section === b.section && a.description === b.description;

// Le rang de la tâche dans la liste, ou -1 : même texte, sinon même section et même numéro (« #7 » est une issue).
export function taskRank(list, task) {
  const at = list.findIndex((t) => sameTask(t, task));
  if (at >= 0 || !/^\d/.test(task.id)) return at;
  return list.findIndex((t) => t.section === task.section && t.id === task.id);
}

// Le retrait des lignes de suite, sinon la largeur de « 1. » ou « - ».
function markIndent([head, ...rest]) {
  const next = rest.find((text) => /^\s+\S/.test(text));
  return next ? next.match(/^\s+/)[0] : " ".repeat(head.match(/^\S+\s+/)[0].length);
}

// Le texte du fichier avec la marque de la tâche datée, ou retirée (date vide) ; null si la tâche n'y est plus.
export function withMark(md, task, date) {
  const found = parseTasks(md)?.find((t) => sameTask(t, task));
  if (!found) return null;
  const parts = md.split(/(\r?\n)/); // les lignes aux rangs pairs, leurs fins aux rangs impairs
  const at = found.last * 2;
  const lines = parts.filter((_part, n) => n % 2 === 0).slice(found.first, found.last + 1);
  if (found.launched && date) parts[at] = parts[at].replace(found.launched, date);
  else if (found.launched) parts.splice(at - 1, 2);
  else if (date) parts.splice(at + 1, 0, parts[at - 1], `${markIndent(lines)}(lancée le ${date})`);
  return parts.join("");
}

// Le jour local, « AAAA-MM-JJ ».
export const isoDay = (day) => [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

// « lancée le JJ/MM » ; l'année s'ajoute quand ce n'est pas celle de today. Les deux dates en « AAAA-MM-JJ ».
export function launchedText(date, today) {
  const [year, month, day] = date.split("-");
  return `lancée le ${day}/${month}${today.startsWith(year) ? "" : `/${year}`}`;
}

export const repoWithoutJira = (noJiraProfile, found) => noJiraProfile || Array.isArray(found?.tasks);

// Un point de Corrections dont l'onglet Issues liste déjà l'issue y ferait doublon : il se suit là.
// Sans cette liste (chargement en échec), rien n'est retiré.
export function taskList(found, issues) {
  if (found.error) return { error: found.error };
  const listed = Array.isArray(issues) ? issues.map((i) => i.id) : [];
  return (found.tasks ?? []).filter((t) => t.group !== "corrections" || !listed.includes(t.issue));
}

export const taskName = (item) => item.title.slice(0, 30).trimEnd();

// « /todo done » : un numéro de point commence par un chiffre ; « #12 » est une issue, le titre désigne alors la tâche.
export function donePrompt({ id, path, section, title }) {
  const where = `(${path}, section ${section})`;
  return /^\d/.test(id) ? `/todo done ${id} ${where} : ${title}` : `/todo done « ${title} » ${where}`;
}
