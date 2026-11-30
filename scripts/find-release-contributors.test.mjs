import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { contributorsFromGitLog } from "./find-release-contributors.mjs";

const recordSeparator = "\x1e";
const fieldSeparator = "\x1f";

test("finds unique human GitHub contributors", () => {
  const log = [
    `Alice${fieldSeparator}123+alice@users.noreply.github.com`,
    `Alice${fieldSeparator}123+alice@users.noreply.github.com`,
    `Bob${fieldSeparator}bob@example.com`,
    `dependabot[bot]${fieldSeparator}49699333+dependabot[bot]@users.noreply.github.com`,
    `Zed${fieldSeparator}zed@users.noreply.github.com`,
  ].join(recordSeparator);

  assert.deepEqual(contributorsFromGitLog(log), [
    "[@alice](https://github.com/alice)",
    "[@zed](https://github.com/zed)",
  ]);
});

test("stable releases include contributors since the last stable tag", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "release-contributors-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  git("init");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@users.noreply.github.com");
  writeFileSync(join(dir, "file"), "initial");
  git("add", "file");
  git("commit", "-m", "initial");
  git("tag", "v2.8.4");
  git("commit", "--allow-empty", "--author", "Alice <alice@users.noreply.github.com>", "-m", "feature");
  git("tag", "v2.9.0-beta.1");
  git("commit", "--allow-empty", "--author", "Bob <bob@users.noreply.github.com>", "-m", "fix");

  const script = fileURLToPath(new URL("./find-release-contributors.mjs", import.meta.url));
  const run = (version) => execFileSync(process.execPath, [script], {
    cwd: dir,
    env: { ...process.env, RELEASE_VERSION: version },
    encoding: "utf8",
  });
  assert.match(run("2.9.0"), /@alice.*@bob/);
  assert.doesNotMatch(run("2.9.0-beta.2"), /@alice/);
  assert.match(run("2.9.0-beta.2"), /@bob/);
});
