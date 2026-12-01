// exec/gh helpers of Start work: errors worded in French, gh run with the profile's account.
import { exec } from "herdr";
import { firstLine } from "./start.js";

export { ghCommand } from "./profile.js";

// exec rejects when the program can't start, the machine is unreachable or it times out (30 s).
export const sh = (cmd, args, opts) => exec(cmd, args, opts).catch((e) => { throw new Error(`${cmd} : ${e.message}`); });

export async function json(cmd, args, opts) {
  const r = await sh(cmd, args, opts);
  if (r.code !== 0) throw new Error(firstLine(r) || `${cmd} a échoué`);
  return JSON.parse(r.stdout);
}
