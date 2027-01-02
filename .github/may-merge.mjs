// Whether a pull request may be merged by hand (factory J-274, ADR-0005). Owner-added, like the workflow that runs it: the
// factory's gate app never changes this file. Checks that passed are enough. Tests are merged before their code, so a pull
// request that holds only tests and plans may fail them too, if nothing but its own jobs' tests fails.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const jobOf = (path) => /^tests\/(J-[0-9]+)\//.exec(path)?.[1];

/** The files a browser report says failed, or undefined if it cannot be read. */
function browserFailures(json) {
  const failed = new Set();
  const walk = (suite, above) => {
    const here = suite.file ?? above;
    for (const spec of suite.specs ?? []) if ((spec.tests ?? []).some((t) => !["expected", "skipped", "flaky"].includes(t.status))) failed.add(spec.file ?? here ?? "a test with no file");
    for (const child of suite.suites ?? []) walk(child, here);
  };
  try { const report = JSON.parse(json); if (!Array.isArray(report.suites)) return undefined; for (const s of report.suites) walk(s); } catch { return undefined; }
  return [...failed].map((f) => (f.startsWith("tests/") ? f : `tests/${f}`));
}

/** Why it may not be merged, or undefined if it may. */
export function mayMerge({ changed, test, typecheck }) {
  if (test.passed && typecheck.passed) return undefined;
  if (changed.length === 0) return "a check failed, and nothing says what changed";
  const other = changed.filter((p) => jobOf(p) === undefined && p !== "graph.md" && !/^prd\/[^/]+\.md$/.test(p));
  if (other.length > 0) return `a check failed, and it changes more than tests and plans: ${other.join(", ")}`;
  const failed = [];
  if (!test.passed) {
    const browser = test.playwright === undefined ? [] : browserFailures(test.playwright);
    const files = [...(test.unit ?? "").split("\n").filter((l) => l.startsWith("fail ")).map((l) => l.slice(5).trim()), ...(browser ?? [])];
    if (browser === undefined || files.length === 0) return "the tests failed, and no report says which";
    failed.push(...files);
  }
  if (!typecheck.passed) {
    const files = (typecheck.text ?? "").split("\n").map((l) => /^([^\s(][^(]*)\([0-9]+,[0-9]+\): error TS[0-9]+/.exec(l)?.[1]).filter((f) => f !== undefined);
    if (files.length === 0) return "the type check failed, and no report says where";
    failed.push(...files);
  }
  const jobs = new Set(changed.map(jobOf).filter((j) => j !== undefined));
  const strange = [...new Set(failed)].filter((f) => !jobs.has(jobOf(f)));
  return strange.length === 0 ? undefined : `what fails is not only its own jobs' tests: ${strange.join(", ")}`;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = (path) => (existsSync(path) ? readFileSync(path, "utf8") : undefined), passed = (name) => process.env[name] === "success";
  // The pull request as GitHub would merge it: its first parent is main.
  const changed = execFileSync("git", ["diff", "--name-only", "--no-renames", "-z", "HEAD^1", "HEAD"], { encoding: "utf8" }).split("\0").filter((p) => p !== "");
  const why = mayMerge({ changed, test: { passed: passed("TEST"), unit: text("reports/unit.txt"), playwright: text("reports/playwright.json") }, typecheck: { passed: passed("TYPECHECK"), text: text("reports/typecheck.txt") } });
  console.log(why ?? "It may be merged.");
  process.exit(why === undefined ? 0 : 1);
}
