import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { A2AClient } from "../client.js";
import type {
  AgentCard,
  SendMessageResponse,
  Task,
  ListTasksResponse,
} from "../types.js";

// --- Helpers ---

interface FetchCall {
  url: string;
  init?: RequestInit;
}

function mockFetch(response: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  const status = init.status ?? 200;
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string | URL | Request, reqInit?: RequestInit) => {
    calls.push({ url: String(input), init: reqInit });
    return new Response(JSON.stringify(response), {
      status,
      statusText: status === 200 ? "OK" : "Error",
      headers: { "Content-Type": "application/json", ...init.headers },
    });
  };
  globalThis.fetch = fakeFetch as typeof fetch;
  return calls;
}

function mockFetchSSE(events: string[]) {
  const body = events.join("");
  const calls: FetchCall[] = [];
  const fakeFetch = async (input: string | URL | Request, reqInit?: RequestInit) => {
    calls.push({ url: String(input), init: reqInit });
    return new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    });
  };
  globalThis.fetch = fakeFetch as typeof fetch;
  return calls;
}

const originalFetch = globalThis.fetch;

// --- Fixtures ---

const agentCard: AgentCard = {
  name: "Test Agent",
  description: "A test agent",
  version: "1.0.0",
  provider: { organization: "TestOrg", url: "https://test.org" },
  capabilities: { streaming: true, pushNotifications: false },
  skills: [
    { id: "greet", name: "Greet", description: "Says hello", tags: ["greeting"] },
  ],
  defaultInputModes: ["text/plain"],
  defaultOutputModes: ["text/plain"],
};

const task: Task = {
  id: "task-123",
  contextId: "ctx-456",
  status: { state: "TASK_STATE_COMPLETED", timestamp: "2025-01-01T00:00:00Z" },
  artifacts: [
    { artifactId: "art-1", name: "result", parts: [{ text: "Hello!" }] },
  ],
};

const sendResponse: SendMessageResponse = {
  task,
  message: {
    messageId: "msg-1",
    role: "ROLE_AGENT",
    parts: [{ text: "Hello from agent" }],
  },
};

// --- Tests ---

describe("A2AClient", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("constructor", () => {
    it("strips trailing slash from baseUrl", async () => {
      const client = new A2AClient("https://example.com/");
      const calls = mockFetch(agentCard);
      await client.getAgentCard();
      assert.ok(!calls[0].url.includes("//.")); // no double slash before .well-known
    });

    it("merges custom headers", async () => {
      const calls = mockFetch(agentCard);
      const client = new A2AClient("https://example.com", {
        headers: { Authorization: "Bearer tok123" },
      });
      await client.getAgentCard();
      const headers = calls[0].init?.headers as Record<string, string>;
      assert.equal(headers["Authorization"], "Bearer tok123");
    });
  });

  describe("getAgentCard", () => {
    it("fetches from /.well-known/agent.json by default", async () => {
      const calls = mockFetch(agentCard);
      const client = new A2AClient("https://agent.example.com");
      const card = await client.getAgentCard();

      assert.equal(card.name, "Test Agent");
      assert.equal(card.version, "1.0.0");
      assert.equal(calls[0].url, "https://agent.example.com/.well-known/agent.json");
    });

    it("fetches from custom URL when provided", async () => {
      const calls = mockFetch(agentCard);
      const client = new A2AClient("https://agent.example.com");
      await client.getAgentCard("https://other.com/card.json");

      assert.equal(calls[0].url, "https://other.com/card.json");
    });

    it("throws on HTTP error", async () => {
      mockFetch({ error: "not found" }, { status: 404 });
      const client = new A2AClient("https://agent.example.com");
      await assert.rejects(() => client.getAgentCard(), /HTTP 404/);
    });
  });

  describe("sendMessage", () => {
    it("sends a string message", async () => {
      const calls = mockFetch(sendResponse);
      const client = new A2AClient("https://agent.example.com");
      const res = await client.sendMessage("Hello");

      assert.equal(res.message?.parts[0].text, "Hello from agent");
      assert.equal(res.task?.id, "task-123");
      assert.equal(calls[0].url, "https://agent.example.com");

      const body = JSON.parse(calls[0].init?.body as string);
      assert.equal(body.message.role, "ROLE_USER");
      assert.equal(body.message.parts[0].text, "Hello");
      assert.ok(body.message.messageId);
    });

    it("sends with contextId and taskId", async () => {
      const calls = mockFetch(sendResponse);
      const client = new A2AClient("https://agent.example.com");
      await client.sendMessage("Continue", { contextId: "ctx-1", taskId: "task-1" });

      const body = JSON.parse(calls[0].init?.body as string);
      assert.equal(body.message.contextId, "ctx-1");
      assert.equal(body.message.taskId, "task-1");
    });

    it("includes configuration when options provided", async () => {
      const calls = mockFetch(sendResponse);
      const client = new A2AClient("https://agent.example.com");
      await client.sendMessage("Hello", {
        acceptedOutputModes: ["text/plain", "application/json"],
        historyLength: 5,
        returnImmediately: true,
      });

      const body = JSON.parse(calls[0].init?.body as string);
      assert.deepEqual(body.configuration.acceptedOutputModes, ["text/plain", "application/json"]);
      assert.equal(body.configuration.historyLength, 5);
      assert.equal(body.configuration.returnImmediately, true);
    });

    it("omits configuration when no options", async () => {
      const calls = mockFetch(sendResponse);
      const client = new A2AClient("https://agent.example.com");
      await client.sendMessage("Hello");

      const body = JSON.parse(calls[0].init?.body as string);
      assert.equal(body.configuration, undefined);
    });

    it("includes tenant when set", async () => {
      const calls = mockFetch(sendResponse);
      const client = new A2AClient("https://agent.example.com", { tenant: "acme" });
      await client.sendMessage("Hello");

      assert.equal(calls[0].url, "https://agent.example.com/tenant/acme");
      const body = JSON.parse(calls[0].init?.body as string);
      assert.equal(body.tenant, "acme");
    });

    it("sends a pre-built Message object", async () => {
      const calls = mockFetch(sendResponse);
      const client = new A2AClient("https://agent.example.com");
      await client.sendMessage({
        messageId: "custom-id",
        role: "ROLE_USER",
        parts: [{ text: "Custom message" }],
      });

      const body = JSON.parse(calls[0].init?.body as string);
      assert.equal(body.message.messageId, "custom-id");
      assert.equal(body.message.parts[0].text, "Custom message");
    });

    it("throws on HTTP error", async () => {
      mockFetch({ error: "bad request" }, { status: 400 });
      const client = new A2AClient("https://agent.example.com");
      await assert.rejects(() => client.sendMessage("Hello"), /HTTP 400/);
    });
  });

  describe("sendMessageStream", () => {
    it("yields parsed SSE events", async () => {
      const event1 = JSON.stringify({
        statusUpdate: { taskId: "t-1", status: { state: "TASK_STATE_WORKING" } },
      });
      const event2 = JSON.stringify({
        message: { messageId: "m-1", role: "ROLE_AGENT", parts: [{ text: "streaming..." }] },
      });

      mockFetchSSE([
        `data: ${event1}\n\n`,
        `data: ${event2}\n\n`,
      ]);

      const client = new A2AClient("https://agent.example.com");
      const events = [];
      for await (const event of client.sendMessageStream("Hello")) {
        events.push(event);
      }

      assert.equal(events.length, 2);
      assert.equal(events[0].statusUpdate?.taskId, "t-1");
      assert.equal(events[1].message?.parts[0].text, "streaming...");
    });

    it("throws on HTTP error", async () => {
      mockFetch({ error: "forbidden" }, { status: 403 });
      const client = new A2AClient("https://agent.example.com");
      await assert.rejects(
        async () => {
          for await (const _ of client.sendMessageStream("Hello")) { /* drain */ }
        },
        /HTTP 403/,
      );
    });

    it("posts to /stream endpoint", async () => {
      const calls = mockFetchSSE([]);
      const client = new A2AClient("https://agent.example.com");
      for await (const _ of client.sendMessageStream("Hello")) { /* drain */ }

      assert.equal(calls[0].url, "https://agent.example.com/stream");
    });
  });

  describe("getTask", () => {
    it("fetches a task by ID", async () => {
      const calls = mockFetch(task);
      const client = new A2AClient("https://agent.example.com");
      const result = await client.getTask("task-123");

      assert.equal(result.id, "task-123");
      assert.equal(result.status.state, "TASK_STATE_COMPLETED");
      assert.equal(calls[0].url, "https://agent.example.com/tasks/task-123");
    });

    it("includes historyLength query param", async () => {
      const calls = mockFetch(task);
      const client = new A2AClient("https://agent.example.com");
      await client.getTask("task-123", 10);

      assert.ok(calls[0].url.includes("historyLength=10"));
    });
  });

  describe("cancelTask", () => {
    it("posts to cancel endpoint", async () => {
      const calls = mockFetch({ ...task, status: { state: "TASK_STATE_CANCELED" } });
      const client = new A2AClient("https://agent.example.com");
      const result = await client.cancelTask("task-123");

      assert.equal(result.status.state, "TASK_STATE_CANCELED");
      assert.equal(calls[0].url, "https://agent.example.com/tasks/task-123/cancel");
      assert.equal(calls[0].init?.method, "POST");
    });

    it("includes tenant in body when set", async () => {
      const calls = mockFetch(task);
      const client = new A2AClient("https://agent.example.com", { tenant: "acme" });
      await client.cancelTask("task-123");

      const body = JSON.parse(calls[0].init?.body as string);
      assert.equal(body.tenant, "acme");
    });
  });

  describe("listTasks", () => {
    const listResponse: ListTasksResponse = {
      tasks: [task],
      totalSize: 1,
      nextPageToken: "",
    };

    it("fetches tasks list", async () => {
      const calls = mockFetch(listResponse);
      const client = new A2AClient("https://agent.example.com");
      const result = await client.listTasks();

      assert.equal(result.tasks.length, 1);
      assert.equal(result.totalSize, 1);
      assert.equal(calls[0].url, "https://agent.example.com/tasks");
    });

    it("applies filter params", async () => {
      const calls = mockFetch(listResponse);
      const client = new A2AClient("https://agent.example.com");
      await client.listTasks({
        contextId: "ctx-1",
        status: "TASK_STATE_COMPLETED",
        historyLength: 3,
        includeArtifacts: true,
        pageSize: 10,
        pageToken: "tok-abc",
      });

      const url = new URL(calls[0].url);
      assert.equal(url.searchParams.get("contextId"), "ctx-1");
      assert.equal(url.searchParams.get("status"), "TASK_STATE_COMPLETED");
      assert.equal(url.searchParams.get("historyLength"), "3");
      assert.equal(url.searchParams.get("includeArtifacts"), "true");
      assert.equal(url.searchParams.get("pageSize"), "10");
      assert.equal(url.searchParams.get("pageToken"), "tok-abc");
    });
  });
});
