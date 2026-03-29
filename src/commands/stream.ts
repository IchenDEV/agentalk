import { A2AClient } from "../client.js";
import { formatStreamEvent } from "../format.js";
import type { ClientOptions } from "../client.js";

export async function streamCommand(
  url: string,
  options: {
    message: string;
    context?: string;
    task?: string;
    outputModes?: string;
    json?: boolean;
  } & ClientOptions,
) {
  const client = new A2AClient(url, options);
  const stream = client.sendMessageStream(options.message, {
    contextId: options.context,
    taskId: options.task,
    acceptedOutputModes: options.outputModes?.split(","),
  });

  for await (const event of stream) {
    if (options.json) {
      console.log(JSON.stringify(event));
    } else {
      console.log(formatStreamEvent(event));
    }
  }
}
