import { A2AClient } from "../client.js";
import { formatTask } from "../format.js";
import type { ClientOptions } from "../client.js";
import type { TaskState } from "../types.js";

export async function taskGetCommand(
  url: string,
  taskId: string,
  options: { historyLength?: string; json?: boolean } & ClientOptions,
) {
  const client = new A2AClient(url, options);
  const task = await client.getTask(
    taskId,
    options.historyLength !== undefined ? parseInt(options.historyLength, 10) : undefined,
  );

  if (options.json) {
    console.log(JSON.stringify(task, null, 2));
  } else {
    console.log(formatTask(task));
  }
}

export async function taskCancelCommand(
  url: string,
  taskId: string,
  options: { json?: boolean } & ClientOptions,
) {
  const client = new A2AClient(url, options);
  const task = await client.cancelTask(taskId);

  if (options.json) {
    console.log(JSON.stringify(task, null, 2));
  } else {
    console.log(formatTask(task));
  }
}

export async function taskListCommand(
  url: string,
  options: {
    context?: string;
    status?: string;
    historyLength?: string;
    artifacts?: boolean;
    pageSize?: string;
    pageToken?: string;
    json?: boolean;
  } & ClientOptions,
) {
  const client = new A2AClient(url, options);
  const response = await client.listTasks({
    contextId: options.context,
    status: options.status as TaskState | undefined,
    historyLength: options.historyLength !== undefined ? parseInt(options.historyLength, 10) : undefined,
    includeArtifacts: options.artifacts,
    pageSize: options.pageSize ? parseInt(options.pageSize, 10) : undefined,
    pageToken: options.pageToken,
  });

  if (options.json) {
    console.log(JSON.stringify(response, null, 2));
  } else {
    if (!response.tasks?.length) {
      console.log("No tasks found.");
      return;
    }
    if (response.totalSize !== undefined) {
      console.log(`Total: ${response.totalSize} tasks\n`);
    }
    for (const task of response.tasks) {
      console.log(formatTask(task));
      console.log("");
    }
    if (response.nextPageToken) {
      console.log(`Next page token: ${response.nextPageToken}`);
    }
  }
}
