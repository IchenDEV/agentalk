import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import path from "node:path";

const exec = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, "..", "cli.js");

async function run(...args: string[]) {
  try {
    const { stdout, stderr } = await exec("node", [CLI, ...args]);
    return { stdout, stderr, exitCode: 0 };
  } catch (err: unknown) {
    const e = err as { stdout: string; stderr: string; code: number };
    return { stdout: e.stdout ?? "", stderr: e.stderr ?? "", exitCode: e.code ?? 1 };
  }
}

describe("CLI", () => {
  it("shows help", async () => {
    const { stdout } = await run("--help");
    assert.ok(stdout.includes("agentalk"));
    assert.ok(stdout.includes("agent"));
    assert.ok(stdout.includes("send"));
    assert.ok(stdout.includes("stream"));
    assert.ok(stdout.includes("task"));
  });

  it("shows version", async () => {
    const { stdout } = await run("--version");
    assert.ok(stdout.trim().match(/^\d+\.\d+\.\d+$/));
  });

  it("shows agent subcommand help", async () => {
    const { stdout } = await run("agent", "--help");
    assert.ok(stdout.includes("Fetch and display"));
    assert.ok(stdout.includes("<url>"));
  });

  it("shows send subcommand help", async () => {
    const { stdout } = await run("send", "--help");
    assert.ok(stdout.includes("--message"));
    assert.ok(stdout.includes("--context"));
    assert.ok(stdout.includes("--async"));
  });

  it("shows stream subcommand help", async () => {
    const { stdout } = await run("stream", "--help");
    assert.ok(stdout.includes("--message"));
    assert.ok(stdout.includes("SSE"));
  });

  it("shows task subcommand help", async () => {
    const { stdout } = await run("task", "--help");
    assert.ok(stdout.includes("get"));
    assert.ok(stdout.includes("cancel"));
    assert.ok(stdout.includes("list"));
  });

  it("shows task get help", async () => {
    const { stdout } = await run("task", "get", "--help");
    assert.ok(stdout.includes("<url>"));
    assert.ok(stdout.includes("<taskId>"));
    assert.ok(stdout.includes("--history-length"));
  });

  it("shows task list help", async () => {
    const { stdout } = await run("task", "list", "--help");
    assert.ok(stdout.includes("--context"));
    assert.ok(stdout.includes("--status"));
    assert.ok(stdout.includes("--page-size"));
  });

  it("requires message for send", async () => {
    const { stderr, exitCode } = await run("send", "http://localhost:9999");
    assert.notEqual(exitCode, 0);
    assert.ok(stderr.includes("--message"));
  });

  it("requires message for stream", async () => {
    const { stderr, exitCode } = await run("stream", "http://localhost:9999");
    assert.notEqual(exitCode, 0);
    assert.ok(stderr.includes("--message"));
  });
});
