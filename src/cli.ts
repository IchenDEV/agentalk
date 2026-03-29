#!/usr/bin/env node

import { Command } from "commander";
import chalk from "chalk";
import { agentCommand } from "./commands/agent.js";
import { sendCommand } from "./commands/send.js";
import { streamCommand } from "./commands/stream.js";
import { taskGetCommand, taskCancelCommand, taskListCommand } from "./commands/task.js";

const program = new Command();

function parseHeaders(val: string, prev: Record<string, string>): Record<string, string> {
  const [key, ...rest] = val.split(":");
  prev[key.trim()] = rest.join(":").trim();
  return prev;
}

program
  .name("agentalk")
  .description("A2A Protocol CLI client — discover and interact with A2A agents")
  .version("0.1.0");

// Global options
program
  .option("--json", "Output raw JSON")
  .option("-H, --header <key:value>", "Add HTTP header (repeatable)", parseHeaders, {})
  .option("--tenant <id>", "Tenant ID");

// agentalk agent <url>
program
  .command("agent")
  .description("Fetch and display an agent card")
  .argument("<url>", "Agent base URL")
  .action(async (url: string) => {
    const opts = program.opts();
    await agentCommand(url, { json: opts.json, headers: opts.header, tenant: opts.tenant });
  });

// agentalk send <url>
program
  .command("send")
  .description("Send a message to an agent")
  .argument("<url>", "Agent base URL")
  .requiredOption("-m, --message <text>", "Message text to send")
  .option("-c, --context <id>", "Context ID")
  .option("-t, --task <id>", "Task ID (continue existing task)")
  .option("--output-modes <modes>", "Accepted output MIME types (comma-separated)")
  .option("--history-length <n>", "Max history messages to return")
  .option("--async", "Return immediately without waiting for completion")
  .action(async (url: string, cmdOpts: Record<string, unknown>) => {
    const opts = program.opts();
    await sendCommand(url, {
      ...cmdOpts,
      message: cmdOpts.message as string,
      context: cmdOpts.context as string | undefined,
      task: cmdOpts.task as string | undefined,
      outputModes: cmdOpts.outputModes as string | undefined,
      historyLength: cmdOpts.historyLength as string | undefined,
      async: cmdOpts.async as boolean | undefined,
      json: opts.json,
      headers: opts.header,
      tenant: opts.tenant,
    });
  });

// agentalk stream <url>
program
  .command("stream")
  .description("Send a message and stream the response (SSE)")
  .argument("<url>", "Agent base URL")
  .requiredOption("-m, --message <text>", "Message text to send")
  .option("-c, --context <id>", "Context ID")
  .option("-t, --task <id>", "Task ID")
  .option("--output-modes <modes>", "Accepted output MIME types (comma-separated)")
  .action(async (url: string, cmdOpts: Record<string, unknown>) => {
    const opts = program.opts();
    await streamCommand(url, {
      ...cmdOpts,
      message: cmdOpts.message as string,
      context: cmdOpts.context as string | undefined,
      task: cmdOpts.task as string | undefined,
      outputModes: cmdOpts.outputModes as string | undefined,
      json: opts.json,
      headers: opts.header,
      tenant: opts.tenant,
    });
  });

// agentalk task <subcommand>
const task = program.command("task").description("Task management commands");

// agentalk task get <url> <taskId>
task
  .command("get")
  .description("Get a task by ID")
  .argument("<url>", "Agent base URL")
  .argument("<taskId>", "Task ID")
  .option("--history-length <n>", "Max history messages to return")
  .action(async (url: string, taskId: string, cmdOpts: Record<string, unknown>) => {
    const opts = program.opts();
    await taskGetCommand(url, taskId, {
      historyLength: cmdOpts.historyLength as string | undefined,
      json: opts.json,
      headers: opts.header,
      tenant: opts.tenant,
    });
  });

// agentalk task cancel <url> <taskId>
task
  .command("cancel")
  .description("Cancel a task")
  .argument("<url>", "Agent base URL")
  .argument("<taskId>", "Task ID")
  .action(async (url: string, taskId: string) => {
    const opts = program.opts();
    await taskCancelCommand(url, taskId, {
      json: opts.json,
      headers: opts.header,
      tenant: opts.tenant,
    });
  });

// agentalk task list <url>
task
  .command("list")
  .description("List tasks")
  .argument("<url>", "Agent base URL")
  .option("-c, --context <id>", "Filter by context ID")
  .option("-s, --status <state>", "Filter by task state")
  .option("--history-length <n>", "Max history messages per task")
  .option("--artifacts", "Include artifacts")
  .option("--page-size <n>", "Results per page")
  .option("--page-token <token>", "Pagination token")
  .action(async (url: string, cmdOpts: Record<string, unknown>) => {
    const opts = program.opts();
    await taskListCommand(url, {
      context: cmdOpts.context as string | undefined,
      status: cmdOpts.status as string | undefined,
      historyLength: cmdOpts.historyLength as string | undefined,
      artifacts: cmdOpts.artifacts as boolean | undefined,
      pageSize: cmdOpts.pageSize as string | undefined,
      pageToken: cmdOpts.pageToken as string | undefined,
      json: opts.json,
      headers: opts.header,
      tenant: opts.tenant,
    });
  });

program.parseAsync().catch((err: Error) => {
  console.error(chalk.red("Error:"), err.message);
  process.exit(1);
});
