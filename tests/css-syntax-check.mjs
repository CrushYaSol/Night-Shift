import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styling.css", import.meta.url), "utf8");
const stack = [];
let quote = null;
let comment = false;
let escaped = false;

for (let i = 0; i < css.length; i++) {
  const ch = css[i], next = css[i + 1];
  if (comment) {
    if (ch === "*" && next === "/") { comment = false; i++; }
    continue;
  }
  if (quote) {
    if (escaped) { escaped = false; continue; }
    if (ch === "\\") { escaped = true; continue; }
    if (ch === quote) quote = null;
    continue;
  }
  if (ch === "/" && next === "*") { comment = true; i++; continue; }
  if (ch === '"' || ch === "'") { quote = ch; continue; }
  if ("({[".includes(ch)) stack.push({ ch, index:i });
  else if (")}]".includes(ch)) {
    const expected = ch === ")" ? "(" : ch === "}" ? "{" : "[";
    const top = stack.pop();
    if (!top || top.ch !== expected) {
      const line = css.slice(0, i).split("\n").length;
      throw new Error("Mismatched CSS delimiter " + ch + " at line " + line + "; opened " + (top?.ch ?? "nothing"));
    }
  }
}

if (comment) throw new Error("Unclosed CSS comment");
if (quote) throw new Error("Unclosed CSS string");
if (stack.length) {
  const item = stack[stack.length - 1];
  const line = css.slice(0, item.index).split("\n").length;
  throw new Error("Unclosed CSS delimiter " + item.ch + " from line " + line);
}
for (const selector of [".main-menu-screen", ".main-menu-content", ".main-menu-artwork", ".touch-controls", ".camera-panel"]) {
  if (!css.includes(selector)) throw new Error("Required UI selector missing from stylesheet: " + selector);
}
console.log("CSS syntax and required UI selectors passed");
