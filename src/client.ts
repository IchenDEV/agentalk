import type {
  AgentCard,
  SendMessageRequest,
  SendMessageResponse,
  Task,
  ListTasksRequest,
  ListTasksResponse,
  StreamResponse,
  Message,
  Part,
} from "./types.js";

export interface ClientOptions {
  headers?: Record<string, string>;
  tenant?: string;
}

export class A2AClient {
  private baseUrl: string;
  private headers: Record<string, string>;
  private tenant?: string;

  constructor(baseUrl: string, options: ClientOptions = {}) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.headers = {
      "Content-Type": "application/json",
      ...options.headers,
    };
    this.tenant = options.tenant;
  }

  private url(path: string): string {
    const tenantPrefix = this.tenant ? `/tenant/${this.tenant}` : "";
    return `${this.baseUrl}${tenantPrefix}${path}`;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(this.url(path), {
      ...options,
      headers: { ...this.headers, ...(options.headers as Record<string, string>) },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${res.statusText}\n${body}`);
    }
    return res.json() as Promise<T>;
  }

  async getAgentCard(cardUrl?: string): Promise<AgentCard> {
    const url = cardUrl ?? `${this.baseUrl}/.well-known/agent.json`;
    const res = await fetch(url, { headers: this.headers });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${res.statusText}\n${body}`);
    }
    return res.json() as Promise<AgentCard>;
  }

  async sendMessage(
    message: string | Message,
    options: {
      contextId?: string;
      taskId?: string;
      acceptedOutputModes?: string[];
      historyLength?: number;
      returnImmediately?: boolean;
    } = {},
  ): Promise<SendMessageResponse> {
    const msg: Message =
      typeof message === "string"
        ? {
            messageId: crypto.randomUUID(),
            role: "ROLE_USER",
            parts: [{ text: message } as Part],
            ...(options.contextId && { contextId: options.contextId }),
            ...(options.taskId && { taskId: options.taskId }),
          }
        : message;

    const body: SendMessageRequest = {
      message: msg,
      ...(options.acceptedOutputModes || options.historyLength !== undefined || options.returnImmediately
        ? {
            configuration: {
              ...(options.acceptedOutputModes && { acceptedOutputModes: options.acceptedOutputModes }),
              ...(options.historyLength !== undefined && { historyLength: options.historyLength }),
              ...(options.returnImmediately !== undefined && { returnImmediately: options.returnImmediately }),
            },
          }
        : {}),
      ...(this.tenant && { tenant: this.tenant }),
    };

    return this.request<SendMessageResponse>("", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async *sendMessageStream(
    message: string | Message,
    options: {
      contextId?: string;
      taskId?: string;
      acceptedOutputModes?: string[];
    } = {},
  ): AsyncGenerator<StreamResponse> {
    const msg: Message =
      typeof message === "string"
        ? {
            messageId: crypto.randomUUID(),
            role: "ROLE_USER",
            parts: [{ text: message } as Part],
            ...(options.contextId && { contextId: options.contextId }),
            ...(options.taskId && { taskId: options.taskId }),
          }
        : message;

    const body: SendMessageRequest = {
      message: msg,
      ...(options.acceptedOutputModes
        ? { configuration: { acceptedOutputModes: options.acceptedOutputModes } }
        : {}),
      ...(this.tenant && { tenant: this.tenant }),
    };

    const res = await fetch(this.url("/stream"), {
      method: "POST",
      headers: { ...this.headers, Accept: "text/event-stream" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${res.statusText}\n${errBody}`);
    }

    if (!res.body) throw new Error("No response body for streaming");

    const decoder = new TextDecoder();
    const reader = res.body.getReader();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      let currentData = "";
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          currentData += line.slice(6);
        } else if (line === "" && currentData) {
          try {
            yield JSON.parse(currentData) as StreamResponse;
          } catch {
            // skip non-JSON lines
          }
          currentData = "";
        }
      }
    }
  }

  async getTask(taskId: string, historyLength?: number): Promise<Task> {
    const params = new URLSearchParams();
    if (historyLength !== undefined) params.set("historyLength", String(historyLength));
    const query = params.toString();
    return this.request<Task>(`/tasks/${taskId}${query ? `?${query}` : ""}`);
  }

  async cancelTask(taskId: string): Promise<Task> {
    return this.request<Task>(`/tasks/${taskId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ id: taskId, ...(this.tenant && { tenant: this.tenant }) }),
    });
  }

  async listTasks(options: Omit<ListTasksRequest, "tenant"> = {}): Promise<ListTasksResponse> {
    const params = new URLSearchParams();
    if (options.contextId) params.set("contextId", options.contextId);
    if (options.status) params.set("status", options.status);
    if (options.historyLength !== undefined) params.set("historyLength", String(options.historyLength));
    if (options.includeArtifacts) params.set("includeArtifacts", "true");
    if (options.pageSize) params.set("pageSize", String(options.pageSize));
    if (options.pageToken) params.set("pageToken", options.pageToken);
    const query = params.toString();
    return this.request<ListTasksResponse>(`/tasks${query ? `?${query}` : ""}`);
  }
}
