// Outside calls of Start work and of the PR panel (agent tab, browser). Both return an error message or null.
// mods/pr-panel/actions.js is a copy of this file (copies.test.js).
import { exec } from "herdr";
import { tabError, firstLine } from "./start.js";

// Error message, or null once the agent tab exists. exec rejects when herdr-app can't start.
export async function launchAgent(name, space, cwd, task) {
  try {
    const r = await exec("herdr-app", ["do", "tab.new", "--space", space, "--folder", cwd, "--name", name, "--argv", '["claude"]', "--task", task]);
    return tabError(r);
  } catch (e) {
    return e.message;
  }
}

// Error message, or null once the browser command succeeded.
export async function openUrl(url, platform) {
  const cmd = platform === "macos" ? "open" : "xdg-open";
  try {
    const r = await exec(cmd, [url]);
    return r.code === 0 ? null : firstLine(r) || `${cmd} a échoué pour ${url}`;
  } catch (e) {
    return `${cmd} : ${e.message}`;
  }
}
