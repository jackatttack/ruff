// Smoke test for the web-target ty_wasm, run by forge-ty-wasm.yml before publishing.
// Usage: node forge/smoke_ty.mjs crates/ty_wasm/pkg
//
// Loads the module the way the phone page does (bytes in, initSync), opens a
// snippet with deliberate type errors, checks it, and fails loudly if ty does
// not report the undefined name.

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const pkg = resolve(process.argv[2]);
const ty = await import(pathToFileURL(join(pkg, "ty_wasm.js")).href);
const bytes = readFileSync(join(pkg, "ty_wasm_bg.wasm"));

let started = Date.now();
ty.initSync({ module: bytes });
console.log("module:", (bytes.length / 1048576).toFixed(2), "MB, init", Date.now() - started, "ms");
console.log("ty", ty.version());

started = Date.now();
const workspace = new ty.Workspace("/", ty.PositionEncoding.Utf16, {});
console.log("workspace", Date.now() - started, "ms");

const source = [
  "def greet(name: str) -> str:",
  "    return 'hi ' + name",
  "",
  "count: int = 'three'",
  "print(greet(1))",
  "print(undefined_name)",
  "",
].join("\n");

function describe(diagnostics) {
  return diagnostics.map(d => {
    const range = d.toRange(workspace);
    return [String(d.id()), String(d.message()), range ? range.start.line : null, range ? range.start.column : null];
  });
}

started = Date.now();
const file = workspace.openFile("main.py", source);
let diagnostics = workspace.checkFile(file);
console.log("first check", Date.now() - started, "ms:");
for (const row of describe(diagnostics)) console.log("  ", JSON.stringify(row));
if (diagnostics.length) console.log(String(diagnostics[0].display(workspace)));

started = Date.now();
workspace.updateFile(file, source + "total: int = count + 1\n");
diagnostics = workspace.checkFile(file);
console.log("warm re-check", Date.now() - started, "ms,", diagnostics.length, "diagnostics");

try {
  const hover = workspace.hover(file, new ty.Position(1, 6));
  console.log("hover:", hover ? (hover.markdown ?? String(hover)) : null);
} catch (error) {
  console.log("hover failed (not fatal):", error);
}

const ids = describe(diagnostics).map(row => row[0]);
if (!ids.includes("unresolved-reference")) throw new Error("check did not report unresolved-reference; got " + JSON.stringify(ids));

console.log("SMOKE OK");