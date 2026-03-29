import { A2AClient } from "../client.js";
import { formatAgentCard } from "../format.js";
import type { ClientOptions } from "../client.js";

export async function agentCommand(
  url: string,
  options: { json?: boolean } & ClientOptions,
) {
  const client = new A2AClient(url, options);
  const card = await client.getAgentCard();

  if (options.json) {
    console.log(JSON.stringify(card, null, 2));
  } else {
    console.log(formatAgentCard(card));
  }
}
