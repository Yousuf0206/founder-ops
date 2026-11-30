/**
 * CI guard: every colour in the UI comes from the token set, and every token a
 * class names actually exists.
 *
 * Two failures this exists to stop, both of which are silent:
 *
 *   1. `text-fg` was written in five places before `--color-fg` was defined.
 *      Tailwind v4 is CSS-first with no config file, so an undefined token
 *      generates no class at all — no warning, no build error, just an element
 *      that keeps its inherited colour and four hover states that did nothing.
 *
 *   2. A raw palette value (`text-red-600`, `bg-amber-50`, `text-white`) is a
 *      fixed light-mode colour. It cannot follow the theme, so it survives the
 *      dark-mode media query as a light island on a dark page.
 *
 *   npm run check:tokens
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CSS = join(ROOT, "app", "globals.css");

/** Token names declared in @theme, e.g. "danger-soft" from --color-danger-soft. */
const declared = new Set(
  [...readFileSync(CSS, "utf8").matchAll(/--color-([a-z0-9-]+)\s*:/g)].map((m) => m[1]),
);

/**
 * Our own namespace: a class naming one of these must resolve to a declared
 * token. Written as a literal rather than built from strings so the escapes
 * stay readable.
 */
const OURS =
  /\b(?:text|bg|border|ring|fill|stroke|placeholder|divide|outline|from|via|to)-((?:on-accent|accent|danger|warn|success|info|pending|ink|fg|muted|line|surface|ground)(?:-[a-z]+)?)\b/g;

/** Tailwind's built-in palette, which must not appear at all. */
const RAW =
  /\b(?:text|bg|border|ring|fill|stroke|placeholder|divide|outline|from|via|to)-(?:(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}|white|black)\b/g;

const problems = [];

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      walk(path);
      continue;
    }
    if (!/\.tsx?$/.test(entry)) continue;

    const where = relative(ROOT, path).split("\\").join("/");

    readFileSync(path, "utf8")
      .split("\n")
      .forEach((line, index) => {
        // A line of prose about a class is not a use of it.
        if (/^\s*(\*|\/\/)/.test(line)) return;

        for (const [, token] of line.matchAll(OURS)) {
          if (!declared.has(token)) {
            problems.push(
              `${where}:${index + 1}  uses "${token}", which @theme does not declare`,
            );
          }
        }
        for (const [match] of line.matchAll(RAW)) {
          problems.push(
            `${where}:${index + 1}  uses "${match}" — a fixed colour; name it in @theme`,
          );
        }
      });
  }
}

walk(join(ROOT, "app"));

if (problems.length) {
  console.error(`check:tokens — ${problems.length} problem(s):\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(`\nDeclared in app/globals.css: ${[...declared].sort().join(", ")}`);
  process.exit(1);
}

console.log(`check:tokens — ok (${declared.size} tokens declared)`);
