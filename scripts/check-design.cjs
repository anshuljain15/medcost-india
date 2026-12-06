// Design-rule check (docs/design-system.md §9.2, items 2 and 3), so the rules
// that used to be manual greps run with `npm run lint`:
//   - no raw colour literals in app/ or components/ .tsx (role tokens only);
//     the one exception is app/layout.tsx's themeColor pair;
//   - no banned utilities: dark:, text-white, bg-white, uppercase, tracking-*,
//     text-xs/sm, text-[Npx], border-dashed (except PatientReported),
//     backdrop-*, font-bold, bg-gradient, bare outline-none.
// Exits 1 and lists file:line for anything found. No dependencies.
/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS script run directly by node */
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");

const HEX = /#[0-9a-fA-F]{3,8}\b/;
const BANNED =
  /\bdark:|text-white|bg-white|uppercase|tracking-|text-(xs|sm)\b|text-\[[0-9]+px\]|border-dashed|backdrop-|font-bold|bg-gradient|(^|[" ])outline-none/;

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".tsx")) out.push(p);
  }
  return out;
}

const problems = [];
for (const file of [...walk(path.join(root, "app"), []), ...walk(path.join(root, "components"), [])]) {
  const rel = path.relative(root, file).split(path.sep).join("/");
  fs.readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (HEX.test(line) && !(rel === "app/layout.tsx" && /color: "#/.test(line))) {
        problems.push(`${rel}:${i + 1} raw colour: ${line.trim()}`);
      }
      const m = BANNED.exec(line);
      if (m && !(rel === "components/ui/PatientReported.tsx" && m[0] === "border-dashed")) {
        problems.push(`${rel}:${i + 1} banned "${m[0].trim()}": ${line.trim()}`);
      }
    });
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`design check: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log("design check: 0 problems");
