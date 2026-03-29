import chalk from "chalk";
import type {
  AgentCard,
  AgentSkill,
  Task,
  TaskState,
  Message,
  Part,
  Artifact,
  SendMessageResponse,
  StreamResponse,
} from "./types.js";

const stateColors: Record<string, (s: string) => string> = {
  TASK_STATE_SUBMITTED: chalk.blue,
  TASK_STATE_WORKING: chalk.yellow,
  TASK_STATE_COMPLETED: chalk.green,
  TASK_STATE_FAILED: chalk.red,
  TASK_STATE_CANCELED: chalk.gray,
  TASK_STATE_INPUT_REQUIRED: chalk.magenta,
  TASK_STATE_REJECTED: chalk.red,
  TASK_STATE_AUTH_REQUIRED: chalk.cyan,
};

function stateLabel(state: TaskState): string {
  const short = state.replace("TASK_STATE_", "").toLowerCase();
  const colorFn = stateColors[state] ?? chalk.white;
  return colorFn(short);
}

function indent(text: string, spaces = 2): string {
  const pad = " ".repeat(spaces);
  return text
    .split("\n")
    .map((l) => pad + l)
    .join("\n");
}

export function formatPart(part: Part): string {
  if (part.text !== undefined) return part.text;
  if (part.url) return chalk.underline(part.url);
  if (part.data !== undefined) return JSON.stringify(part.data, null, 2);
  if (part.raw) return `[binary ${part.mediaType ?? "data"} ${part.raw.length} bytes]`;
  return "[empty part]";
}

export function formatMessage(msg: Message): string {
  const role = msg.role === "ROLE_USER" ? chalk.cyan("user") : chalk.green("agent");
  const parts = (msg.parts ?? []).map(formatPart).join("\n");
  return `${role}: ${parts}`;
}

export function formatArtifact(artifact: Artifact): string {
  const lines: string[] = [];
  const label = artifact.name ?? artifact.artifactId;
  lines.push(chalk.bold(`  📎 ${label}`));
  if (artifact.description) lines.push(`     ${chalk.dim(artifact.description)}`);
  for (const part of artifact.parts ?? []) {
    lines.push(indent(formatPart(part), 5));
  }
  return lines.join("\n");
}

export function formatSkill(skill: AgentSkill): string {
  const lines: string[] = [];
  lines.push(chalk.bold(`  • ${skill.name}`) + chalk.dim(` (${skill.id})`));
  if (skill.description) lines.push(`    ${skill.description}`);
  if (skill.tags?.length) lines.push(`    ${chalk.dim("tags:")} ${skill.tags.join(", ")}`);
  if (skill.examples?.length) {
    lines.push(`    ${chalk.dim("examples:")}`);
    for (const ex of skill.examples) lines.push(`      - "${ex}"`);
  }
  return lines.join("\n");
}

export function formatAgentCard(card: AgentCard): string {
  const lines: string[] = [];

  lines.push(chalk.bold.cyan(`🤖 ${card.name}`));
  if (card.version) lines.push(chalk.dim(`   v${card.version}`));
  if (card.description) lines.push(`   ${card.description}`);
  lines.push("");

  if (card.provider) {
    lines.push(chalk.bold("Provider:"));
    lines.push(`  ${card.provider.organization}${card.provider.url ? ` (${card.provider.url})` : ""}`);
    lines.push("");
  }

  if (card.capabilities) {
    lines.push(chalk.bold("Capabilities:"));
    const cap = card.capabilities;
    const flags = [
      cap.streaming && "streaming",
      cap.pushNotifications && "push-notifications",
      cap.extendedAgentCard && "extended-card",
    ].filter(Boolean);
    lines.push(`  ${flags.join(", ") || chalk.dim("none")}`);
    lines.push("");
  }

  if (card.defaultInputModes?.length) {
    lines.push(chalk.bold("Input modes:") + ` ${card.defaultInputModes.join(", ")}`);
  }
  if (card.defaultOutputModes?.length) {
    lines.push(chalk.bold("Output modes:") + ` ${card.defaultOutputModes.join(", ")}`);
  }

  if (card.supportedInterfaces?.length) {
    lines.push("");
    lines.push(chalk.bold("Interfaces:"));
    for (const iface of card.supportedInterfaces) {
      lines.push(`  ${iface.url} ${chalk.dim(`[${iface.protocolBinding}${iface.protocolVersion ? ` v${iface.protocolVersion}` : ""}]`)}`);
    }
  }

  if (card.skills?.length) {
    lines.push("");
    lines.push(chalk.bold("Skills:"));
    for (const skill of card.skills) {
      lines.push(formatSkill(skill));
    }
  }

  if (card.documentationUrl) {
    lines.push("");
    lines.push(chalk.dim(`Docs: ${card.documentationUrl}`));
  }

  return lines.join("\n");
}

export function formatTask(task: Task): string {
  const lines: string[] = [];

  lines.push(chalk.bold(`Task ${task.id}`) + ` [${stateLabel(task.status.state)}]`);
  if (task.contextId) lines.push(chalk.dim(`  context: ${task.contextId}`));
  if (task.status.timestamp) lines.push(chalk.dim(`  updated: ${task.status.timestamp}`));

  if (task.status.message) {
    lines.push("");
    lines.push(chalk.bold("Status message:"));
    lines.push(indent(formatMessage(task.status.message)));
  }

  if (task.artifacts?.length) {
    lines.push("");
    lines.push(chalk.bold("Artifacts:"));
    for (const artifact of task.artifacts) {
      lines.push(formatArtifact(artifact));
    }
  }

  if (task.history?.length) {
    lines.push("");
    lines.push(chalk.bold("History:"));
    for (const msg of task.history) {
      lines.push(indent(formatMessage(msg)));
    }
  }

  return lines.join("\n");
}

export function formatSendResponse(res: SendMessageResponse): string {
  const lines: string[] = [];

  if (res.task) {
    lines.push(formatTask(res.task));
  }
  if (res.message) {
    if (lines.length) lines.push("");
    lines.push(formatMessage(res.message));
  }

  return lines.join("\n");
}

export function formatStreamEvent(event: StreamResponse): string {
  if (event.message) {
    return formatMessage(event.message);
  }
  if (event.statusUpdate) {
    const su = event.statusUpdate;
    const state = stateLabel(su.status.state);
    let line = chalk.dim(`[${su.taskId}]`) + ` status → ${state}`;
    if (su.status.message) {
      const text = (su.status.message.parts ?? []).map(formatPart).join(" ");
      if (text) line += `: ${text}`;
    }
    return line;
  }
  if (event.artifactUpdate) {
    const au = event.artifactUpdate;
    const label = au.artifact.name ?? au.artifact.artifactId;
    const parts = (au.artifact.parts ?? []).map(formatPart).join(" ");
    const suffix = au.lastChunk ? chalk.dim(" (final)") : "";
    return chalk.dim(`[${au.taskId}]`) + ` 📎 ${label}: ${parts}${suffix}`;
  }
  if (event.task) {
    return formatTask(event.task);
  }
  return JSON.stringify(event);
}
