import type { IncomingMessage, ServerResponse } from 'node:http';
import { hasConfiguredGeminiKey } from '../src/server/agentChatHandler';

interface VercelApiResponse extends ServerResponse {
  status: (statusCode: number) => VercelApiResponse;
  json: (body: unknown) => void;
}

export default function handler(_req: IncomingMessage, res: VercelApiResponse) {
  res.status(200).json({
    ok: true,
    hasGeminiKey: hasConfiguredGeminiKey(),
  });
}
