import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatPart,
  formatMessage,
  formatArtifact,
  formatSkill,
  formatAgentCard,
  formatTask,
  formatSendResponse,
  formatStreamEvent,
} from "../format.js";
import type {
  Part,
  Message,
  Artifact,
  AgentSkill,
  AgentCard,
  Task,
  SendMessageResponse,
  StreamResponse,
} from "../types.js";

describe("formatPart", () => {
  it("formats text part", () => {
    const part: Part = { text: "Hello world" };
    assert.equal(formatPart(part), "Hello world");
  });

  it("formats empty text part", () => {
    const part: Part = { text: "" };
    assert.equal(formatPart(part), "");
  });

  it("formats url part", () => {
    const part: Part = { url: "https://example.com/file.pdf" };
    const result = formatPart(part);
    assert.ok(result.includes("https://example.com/file.pdf"));
  });

  it("formats data part", () => {
    const part: Part = { data: { key: "value" } };
    const result = formatPart(part);
    assert.ok(result.includes('"key"'));
    assert.ok(result.includes('"value"'));
  });

  it("formats raw binary part", () => {
    const part: Part = { raw: "AQID", mediaType: "image/png" };
    const result = formatPart(part);
    assert.ok(result.includes("binary"));
    assert.ok(result.includes("image/png"));
  });

  it("formats raw binary part without mediaType", () => {
    const part: Part = { raw: "AQID" };
    const result = formatPart(part);
    assert.ok(result.includes("binary"));
    assert.ok(result.includes("data"));
  });

  it("formats empty part", () => {
    const part: Part = {};
    assert.equal(formatPart(part), "[empty part]");
  });
});

describe("formatMessage", () => {
  it("formats user message", () => {
    const msg: Message = {
      messageId: "m1",
      role: "ROLE_USER",
      parts: [{ text: "Hello" }],
    };
    const result = formatMessage(msg);
    assert.ok(result.includes("user"));
    assert.ok(result.includes("Hello"));
  });

  it("formats agent message", () => {
    const msg: Message = {
      messageId: "m2",
      role: "ROLE_AGENT",
      parts: [{ text: "Hi there" }],
    };
    const result = formatMessage(msg);
    assert.ok(result.includes("agent"));
    assert.ok(result.includes("Hi there"));
  });

  it("handles multiple parts", () => {
    const msg: Message = {
      messageId: "m3",
      role: "ROLE_USER",
      parts: [{ text: "Part 1" }, { text: "Part 2" }],
    };
    const result = formatMessage(msg);
    assert.ok(result.includes("Part 1"));
    assert.ok(result.includes("Part 2"));
  });

  it("handles empty parts array", () => {
    const msg: Message = {
      messageId: "m4",
      role: "ROLE_USER",
      parts: [],
    };
    const result = formatMessage(msg);
    assert.ok(result.includes("user"));
  });
});

describe("formatArtifact", () => {
  it("formats artifact with name", () => {
    const artifact: Artifact = {
      artifactId: "a1",
      name: "report.pdf",
      parts: [{ text: "content" }],
    };
    const result = formatArtifact(artifact);
    assert.ok(result.includes("report.pdf"));
    assert.ok(result.includes("content"));
  });

  it("falls back to artifactId when no name", () => {
    const artifact: Artifact = {
      artifactId: "a1",
      parts: [{ text: "content" }],
    };
    const result = formatArtifact(artifact);
    assert.ok(result.includes("a1"));
  });

  it("shows description", () => {
    const artifact: Artifact = {
      artifactId: "a1",
      name: "file",
      description: "A generated file",
      parts: [],
    };
    const result = formatArtifact(artifact);
    assert.ok(result.includes("A generated file"));
  });
});

describe("formatSkill", () => {
  it("formats skill with all fields", () => {
    const skill: AgentSkill = {
      id: "translate",
      name: "Translate",
      description: "Translates text",
      tags: ["nlp", "translation"],
      examples: ["Translate hello to French"],
    };
    const result = formatSkill(skill);
    assert.ok(result.includes("Translate"));
    assert.ok(result.includes("translate"));
    assert.ok(result.includes("Translates text"));
    assert.ok(result.includes("nlp"));
    assert.ok(result.includes("Translate hello to French"));
  });

  it("formats skill with minimal fields", () => {
    const skill: AgentSkill = { id: "s1", name: "Simple" };
    const result = formatSkill(skill);
    assert.ok(result.includes("Simple"));
    assert.ok(result.includes("s1"));
  });
});

describe("formatAgentCard", () => {
  const card: AgentCard = {
    name: "Test Agent",
    description: "Does testing",
    version: "2.0.0",
    provider: { organization: "Acme", url: "https://acme.com" },
    capabilities: { streaming: true, pushNotifications: true },
    skills: [{ id: "test", name: "Test Skill" }],
    defaultInputModes: ["text/plain"],
    defaultOutputModes: ["application/json"],
    supportedInterfaces: [
      { url: "https://api.acme.com/a2a", protocolBinding: "JSONRPC", protocolVersion: "1.0" },
    ],
    documentationUrl: "https://docs.acme.com",
  };

  it("includes agent name", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("Test Agent"));
  });

  it("includes version", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("v2.0.0"));
  });

  it("includes description", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("Does testing"));
  });

  it("includes provider info", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("Acme"));
    assert.ok(result.includes("https://acme.com"));
  });

  it("includes capabilities", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("streaming"));
    assert.ok(result.includes("push-notifications"));
  });

  it("includes skills", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("Test Skill"));
  });

  it("includes interfaces", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("https://api.acme.com/a2a"));
    assert.ok(result.includes("JSONRPC"));
  });

  it("includes documentation URL", () => {
    const result = formatAgentCard(card);
    assert.ok(result.includes("https://docs.acme.com"));
  });

  it("handles minimal card", () => {
    const minimal: AgentCard = { name: "Minimal" };
    const result = formatAgentCard(minimal);
    assert.ok(result.includes("Minimal"));
  });
});

describe("formatTask", () => {
  it("formats completed task", () => {
    const task: Task = {
      id: "t-123",
      contextId: "ctx-1",
      status: {
        state: "TASK_STATE_COMPLETED",
        timestamp: "2025-01-01T00:00:00Z",
      },
    };
    const result = formatTask(task);
    assert.ok(result.includes("t-123"));
    assert.ok(result.includes("completed"));
    assert.ok(result.includes("ctx-1"));
  });

  it("formats task with artifacts", () => {
    const task: Task = {
      id: "t-1",
      status: { state: "TASK_STATE_COMPLETED" },
      artifacts: [{ artifactId: "a1", name: "output", parts: [{ text: "result data" }] }],
    };
    const result = formatTask(task);
    assert.ok(result.includes("output"));
    assert.ok(result.includes("result data"));
  });

  it("formats task with history", () => {
    const task: Task = {
      id: "t-1",
      status: { state: "TASK_STATE_WORKING" },
      history: [
        { messageId: "m1", role: "ROLE_USER", parts: [{ text: "Do something" }] },
        { messageId: "m2", role: "ROLE_AGENT", parts: [{ text: "Working on it" }] },
      ],
    };
    const result = formatTask(task);
    assert.ok(result.includes("Do something"));
    assert.ok(result.includes("Working on it"));
  });

  it("formats task with status message", () => {
    const task: Task = {
      id: "t-1",
      status: {
        state: "TASK_STATE_FAILED",
        message: { messageId: "m1", role: "ROLE_AGENT", parts: [{ text: "Something went wrong" }] },
      },
    };
    const result = formatTask(task);
    assert.ok(result.includes("failed"));
    assert.ok(result.includes("Something went wrong"));
  });

  it("formats all task states", () => {
    const states = [
      "TASK_STATE_SUBMITTED",
      "TASK_STATE_WORKING",
      "TASK_STATE_COMPLETED",
      "TASK_STATE_FAILED",
      "TASK_STATE_CANCELED",
      "TASK_STATE_INPUT_REQUIRED",
      "TASK_STATE_REJECTED",
      "TASK_STATE_AUTH_REQUIRED",
    ] as const;

    for (const state of states) {
      const task: Task = { id: "t-1", status: { state } };
      const result = formatTask(task);
      const short = state.replace("TASK_STATE_", "").toLowerCase();
      assert.ok(result.includes(short), `Expected "${short}" in output for state ${state}`);
    }
  });
});

describe("formatSendResponse", () => {
  it("formats response with task and message", () => {
    const res: SendMessageResponse = {
      task: { id: "t-1", status: { state: "TASK_STATE_COMPLETED" } },
      message: { messageId: "m1", role: "ROLE_AGENT", parts: [{ text: "Done" }] },
    };
    const result = formatSendResponse(res);
    assert.ok(result.includes("t-1"));
    assert.ok(result.includes("Done"));
  });

  it("formats response with only task", () => {
    const res: SendMessageResponse = {
      task: { id: "t-1", status: { state: "TASK_STATE_WORKING" } },
    };
    const result = formatSendResponse(res);
    assert.ok(result.includes("t-1"));
    assert.ok(result.includes("working"));
  });

  it("formats response with only message", () => {
    const res: SendMessageResponse = {
      message: { messageId: "m1", role: "ROLE_AGENT", parts: [{ text: "Reply" }] },
    };
    const result = formatSendResponse(res);
    assert.ok(result.includes("Reply"));
  });

  it("handles empty response", () => {
    const res: SendMessageResponse = {};
    const result = formatSendResponse(res);
    assert.equal(result, "");
  });
});

describe("formatStreamEvent", () => {
  it("formats message event", () => {
    const event: StreamResponse = {
      message: { messageId: "m1", role: "ROLE_AGENT", parts: [{ text: "Streaming text" }] },
    };
    const result = formatStreamEvent(event);
    assert.ok(result.includes("Streaming text"));
  });

  it("formats status update event", () => {
    const event: StreamResponse = {
      statusUpdate: {
        taskId: "t-1",
        status: { state: "TASK_STATE_WORKING" },
      },
    };
    const result = formatStreamEvent(event);
    assert.ok(result.includes("t-1"));
    assert.ok(result.includes("working"));
  });

  it("formats status update with message", () => {
    const event: StreamResponse = {
      statusUpdate: {
        taskId: "t-1",
        status: {
          state: "TASK_STATE_FAILED",
          message: { messageId: "m1", role: "ROLE_AGENT", parts: [{ text: "Error occurred" }] },
        },
      },
    };
    const result = formatStreamEvent(event);
    assert.ok(result.includes("Error occurred"));
  });

  it("formats artifact update event", () => {
    const event: StreamResponse = {
      artifactUpdate: {
        taskId: "t-1",
        artifact: { artifactId: "a-1", name: "doc.txt", parts: [{ text: "file content" }] },
        lastChunk: true,
      },
    };
    const result = formatStreamEvent(event);
    assert.ok(result.includes("doc.txt"));
    assert.ok(result.includes("file content"));
    assert.ok(result.includes("final"));
  });

  it("formats artifact update without lastChunk", () => {
    const event: StreamResponse = {
      artifactUpdate: {
        taskId: "t-1",
        artifact: { artifactId: "a-1", parts: [{ text: "chunk" }] },
      },
    };
    const result = formatStreamEvent(event);
    assert.ok(result.includes("a-1"));
    assert.ok(!result.includes("final"));
  });

  it("formats task event", () => {
    const event: StreamResponse = {
      task: { id: "t-1", status: { state: "TASK_STATE_COMPLETED" } },
    };
    const result = formatStreamEvent(event);
    assert.ok(result.includes("t-1"));
    assert.ok(result.includes("completed"));
  });

  it("falls back to JSON for unknown event", () => {
    const event = {} as StreamResponse;
    const result = formatStreamEvent(event);
    assert.equal(result, "{}");
  });
});
