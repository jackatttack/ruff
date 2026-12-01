// Smoke test for the web-target ruff_wasm, run by forge-wasm.yml before publishing.
// Usage: node forge/smoke.mjs crates/ruff_wasm/pkg
//
// Loads the module the way the phone page does (bytes in, initSync), formats a
// messy snippet and lints it, and fails loudly if either result looks wrong.

import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const pkg = resolve(process.argv[2]);
const ruff = await import(pathToFileURL(join(pkg, "ruff_wasm.js")).href);
const bytes = readFileSync(join(pkg, "ruff_wasm_bg.wasm"));

let started = Date.now();
ruff.initSync({ module: bytes });
console.log("module:", (bytes.length / 1048576).toFixed(2), "MB, init", Date.now() - started, "ms");

const workspace = new ruff.Workspace(ruff.Workspace.defaultSettings(), ruff.PositionEncoding.Utf16);
console.log("ruff", ruff.Workspace.version());

const messy = "import os\nx = {  'a':1,'b' :2 }\ndef f( a,b ):\n  return a+b\n";

started = Date.now();
const formatted = workspace.format(messy);
console.log("format", Date.now() - started, "ms:\n" + formatted);
if (!formatted.includes('"a": 1')) throw new Error("format did not normalise the dict");

started = Date.now();
const diagnostics = workspace.check(messy);
console.log("check", Date.now() - started, "ms:", JSON.stringify(diagnostics.map(d => [d.code, d.message, d.start_location])));
if (!diagnostics.some(d => d.code === "F401")) throw new Error("check did not report the unused import (F401)");

console.log("SMOKE OK");