// Tests only: a gpui-kit and gpui-base that keep every call, so a test can read what rows.js draws.
// Import it before rows.js, then load rows.js with `await import(...)`. fake.js keeps ids and handlers only.
import { registerHooks } from "node:module";

const SELF = import.meta.url;
registerHooks({ resolve: (spec, ctx, next) => (["gpui-kit", "gpui-base"].includes(spec) ? { url: SELF, shortCircuit: true } : next(spec, ctx)) });

const CALLS = Symbol("calls");
// An element as nested arrays: [kind, [method, ...args], ...]; a callback is "fn".
export const tree = (x) => (x?.[CALLS] ? x[CALLS].map(tree) : Array.isArray(x) ? x.map(tree) : typeof x === "function" ? "fn" : x);

const RUN = { // the callbacks that draw: their calls are kept in place
  when: (el, on, draw) => { if (on) draw(el); },
  hover: (el, style) => el[CALLS].push(["hover", style(element("style"))]),
};
function element(kind) {
  const calls = [kind];
  const el = new Proxy({}, {
    get: (_t, k) => (k === CALLS ? calls : typeof k === "symbol" ? undefined : (...args) => { (RUN[k] ?? ((_el, ...a) => calls.push([k, ...a])))(el, ...args); return el; }),
  });
  return el;
}
export const [div, h_flex, v_flex] = ["div", "h_flex", "v_flex"].map((kind) => () => element(kind));
export const Input = { new: () => element("Input") };
export const TextView = { markdown: (id, text) => element("TextView").markdown(id, text) };
