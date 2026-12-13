import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelApiResponse extends ServerResponse {
  status: (statusCode: number) => VercelApiResponse;
  json: (body: unknown) => void;
}

export default function handler(_req: IncomingMessage, res: VercelApiResponse) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const hasGeminiKey = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  res.status(200).json({
    ok: true,
    runtime: 'vercel-serverless',
    hasGeminiKey,
  });
}
