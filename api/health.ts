export default function handler(_req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    status: 'ok',
    apiConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: 'gemini-helium',
    runtime: 'vercel-function',
    hardwareControl: false,
    telemetry: 'simulated-in-browser',
    timestamp: new Date().toISOString(),
  });
}
