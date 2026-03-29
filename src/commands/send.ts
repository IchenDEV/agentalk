import { A2AClient } from "../client.js";
import { formatSendResponse } from "../format.js";
import type { ClientOptions } from "../client.js";

export async function sendCommand(
  url: string,
  options: {
    message: string;
    context?: string;
    task?: string;
    outputModes?: string;
    historyLength?: string;
    async?: boolean;
    json?: boolean;
  } & ClientOptions,
) {
  const client = new A2AClient(url, options);
  const response = await client.sendMessage(options.message, {
    contextId: options.context,
    taskId: options.task,
    acceptedOutputModes: options.outputModes?.split(","),
    historyLength: options.historyLength !== undefined ? parseInt(options.historyLength, 10) : undefined,
    returnImmediately: options.async,
  });

  if (options.json) {
    console.log(JSON.stringify(response, null, 2));
  } else {
    console.log(formatSendResponse(response));
  }
}
