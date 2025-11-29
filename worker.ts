/**
 * TRIPLE V:RusT3 - Cloudflare Worker (API Proxy)
 * 
 * This Worker acts as a secure proxy between the frontend and Gemini API.
 * The API key is stored in Cloudflare environment variables, never exposed to the client.
 * 
 * DEPLOYMENT:
 * 1. Create a new Worker in Cloudflare Dashboard
 * 2. Add environment variable: GEMINI_API_KEY
 * 3. Deploy this code
 * 4. Update frontend to call this Worker instead of Gemini directly
 */

interface Env {
  GEMINI_API_KEY: string;
}

// Rate limiting storage (in production, use KV or Durable Objects)
const requestCounts = new Map<string, { count: number; resetTime: number }>();

// Configuration
const RATE_LIMIT_REQUESTS = 20;  // Max requests per window
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute window
const ALLOWED_ORIGINS = [
  'https://your-app.pages.dev',
  'https://triplevrust3.com',
  'http://localhost:3000',
  'http://localhost:5173',
];

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // CORS preflight
    if (request.method === 'OPTIONS') {
      return handleCors(request);
    }

    // Only allow POST
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    // Check origin
    const origin = request.headers.get('Origin');
    if (!origin || !ALLOWED_ORIGINS.some(o => origin.startsWith(o) || o === '*')) {
      return new Response('Forbidden', { status: 403 });
    }

    // Rate limiting by IP
    const clientIP = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(clientIP)) {
      return corsResponse(
        new Response(JSON.stringify({ error: 'Rate limit exceeded. Try again later.' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        }),
        origin
      );
    }

    try {
      // Parse request body
      const body = await request.json() as { prompt?: string };
      
      if (!body.prompt || typeof body.prompt !== 'string') {
        return corsResponse(
          new Response(JSON.stringify({ error: 'Missing or invalid prompt' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }),
          origin
        );
      }

      // Sanitize prompt (basic validation)
      const prompt = body.prompt.trim().substring(0, 500);
      if (prompt.length < 3) {
        return corsResponse(
          new Response(JSON.stringify({ error: 'Prompt too short' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }),
          origin
        );
      }

      // Call Gemini API
      const geminiResponse = await callGeminiAPI(prompt, env.GEMINI_API_KEY);
      
      return corsResponse(
        new Response(JSON.stringify(geminiResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
        origin
      );

    } catch (error) {
      console.error('Worker error:', error);
      return corsResponse(
        new Response(JSON.stringify({ error: 'Internal server error' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
        origin || '*'
      );
    }
  },
};

// ============================================================================
// GEMINI API CALL
// ============================================================================

async function callGeminiAPI(prompt: string, apiKey: string) {
  const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
  
  // Synth patch schema for structured output
  const patchSchema = {
    type: 'OBJECT',
    properties: {
      name: { type: 'STRING' },
      osc1: {
        type: 'OBJECT',
        properties: {
          waveform: { type: 'STRING', enum: ['sawtooth', 'square', 'sine', 'triangle'] },
          detune: { type: 'NUMBER' },
          octave: { type: 'NUMBER' },
          mix: { type: 'NUMBER' },
        },
      },
      osc2: {
        type: 'OBJECT',
        properties: {
          waveform: { type: 'STRING', enum: ['sawtooth', 'square', 'sine', 'triangle'] },
          detune: { type: 'NUMBER' },
          octave: { type: 'NUMBER' },
          mix: { type: 'NUMBER' },
        },
      },
      filter: {
        type: 'OBJECT',
        properties: {
          cutoff: { type: 'NUMBER' },
          resonance: { type: 'NUMBER' },
          type: { type: 'STRING', enum: ['lowpass', 'highpass', 'bandpass'] },
          envAmount: { type: 'NUMBER' },
        },
      },
      ampEnv: {
        type: 'OBJECT',
        properties: {
          attack: { type: 'NUMBER' },
          decay: { type: 'NUMBER' },
          sustain: { type: 'NUMBER' },
          release: { type: 'NUMBER' },
        },
      },
      filterEnv: {
        type: 'OBJECT',
        properties: {
          attack: { type: 'NUMBER' },
          decay: { type: 'NUMBER' },
          sustain: { type: 'NUMBER' },
          release: { type: 'NUMBER' },
        },
      },
      arp: {
        type: 'OBJECT',
        properties: {
          mode: { type: 'STRING', enum: ['off', 'up', 'down', 'updown', 'random', 'chord'] },
          speed: { type: 'NUMBER' },
          octaveRange: { type: 'NUMBER' },
        },
      },
      effects: {
        type: 'OBJECT',
        properties: {
          distortion: { type: 'NUMBER' },
          chorus: { type: 'NUMBER' },
          delayTime: { type: 'NUMBER' },
          delayFeedback: { type: 'NUMBER' },
          reverbMix: { type: 'NUMBER' },
        },
      },
    },
    required: ['name', 'osc1', 'osc2', 'filter', 'ampEnv', 'filterEnv', 'arp', 'effects'],
  };

  const systemPrompt = `You are a synthesizer patch designer. Create patches based on descriptions.
  
Constraints:
- osc1/osc2 detune: -100 to 100 (cents, for subtle detuning)
- osc1/osc2 octave: -2 to 2
- filter cutoff: 20 to 10000 (Hz)
- filter resonance: 0.1 to 15
- filter envAmount: 0 to 5000
- envelopes (attack, decay, release): 0.01 to 5.0 (seconds)
- envelopes (sustain): 0 to 1.0
- arp speed: 1 to 16 (Hz)
- arp octaveRange: 0 to 2
- effects parameters: 0 to 1.0 (except delayFeedback max 0.9)

Generate creative, usable synth patches that match the description.`;

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${apiKey}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{
        parts: [{
          text: `${systemPrompt}\n\nCreate a synthesizer patch based on: "${prompt}"`,
        }],
      }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: patchSchema,
        temperature: 0.8,
        maxOutputTokens: 1000,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Gemini API error:', response.status, errorText);
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json() as any;
  
  // Extract the generated patch from the response
  if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
    try {
      const patchJson = JSON.parse(data.candidates[0].content.parts[0].text);
      return { success: true, patch: patchJson };
    } catch (e) {
      console.error('Failed to parse patch JSON:', e);
      throw new Error('Invalid patch format from API');
    }
  }

  throw new Error('No valid response from Gemini');
}

// ============================================================================
// RATE LIMITING
// ============================================================================

function checkRateLimit(clientIP: string): boolean {
  const now = Date.now();
  const record = requestCounts.get(clientIP);

  if (!record || now > record.resetTime) {
    requestCounts.set(clientIP, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW_MS,
    });
    return true;
  }

  if (record.count >= RATE_LIMIT_REQUESTS) {
    return false;
  }

  record.count++;
  return true;
}

// ============================================================================
// CORS HELPERS
// ============================================================================

function handleCors(request: Request): Response {
  const origin = request.headers.get('Origin');
  
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
}

function corsResponse(response: Response, origin: string): Response {
  const newHeaders = new Headers(response.headers);
  newHeaders.set('Access-Control-Allow-Origin', origin);
  newHeaders.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  newHeaders.set('Access-Control-Allow-Headers', 'Content-Type');
  
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders,
  });
}
