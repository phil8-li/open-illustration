#!/usr/bin/env node
/**
 * Points every install command at one commit: `tools/entity.json`, `README.md` and the generated pages.
 * A commit cannot contain its own SHA, so run this after the release commit and commit the result on top of it.
 *
 *   node tools/set-install-pin.mjs [commit]   # default: HEAD
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENTITY_PATH = path.join(ROOT, "tools/entity.json");
const README_PATH = path.join(ROOT, "README.md");
const TARBALL = /https:\/\/codeload\.github\.com\/phil8-li\/open-illustration\/tar\.gz\/[0-9a-f]{40}/g;

const git = (...args) => execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8" }).trim();
const [sha, date] = git("log", "-1", "--format=%H %cs", process.argv[2] ?? "HEAD", "--").split(" ");

const tarball = `https://codeload.github.com/phil8-li/open-illustration/tar.gz/${sha}`;
const entity = JSON.parse(fs.readFileSync(ENTITY_PATH, "utf8").replace(TARBALL, tarball));
entity.pinnedCommit = sha;
entity.pinnedCommitShort = sha.slice(0, 7);
entity.pinnedCommitDate = date;
entity.tarballUrl = tarball;
entity.installCommand = `npm install ${tarball}`;
fs.writeFileSync(ENTITY_PATH, `${JSON.stringify(entity, null, 2)}\n`);
fs.writeFileSync(README_PATH, fs.readFileSync(README_PATH, "utf8").replace(TARBALL, tarball));
execFileSync(process.execPath, [path.join(ROOT, "tools/aeo-gen.mjs")], { stdio: "inherit" });
console.log(`The install commands now point at ${sha} (${date}).`);
