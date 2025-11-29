/**
 * TRIPLE V:RusT3 - Gemini Service (Secure Version)
 * 
 * This service calls the Cloudflare Worker proxy instead of Gemini directly.
 * The API key is never exposed to the client.
 * 
 * SETUP:
 * 1. Deploy the Cloudflare Worker (see cloudflare-worker/worker.ts)
 * 2. Set VITE_WORKER_URL in .env.local to your Worker URL
 */

import { SynthPatch, DEFAULT_PATCH } from '../types';

// Worker URL - set in environment or fallback to local dev
const WORKER_URL = import.meta.env.VITE_WORKER_URL || 'http://localhost:8787';

export interface GeneratePatchOptions {
  timeout?: number;
  signal?: AbortSignal;
}

export class GenerationError extends Error {
  constructor(
    message: string,
    public readonly code: 'NETWORK' | 'TIMEOUT' | 'RATE_LIMIT' | 'INVALID_RESPONSE' | 'UNKNOWN'
  ) {
    super(message);
    this.name = 'GenerationError';
  }
}

/**
 * Generate a synth patch from a text description using AI
 * 
 * @param description - Text description of the desired sound
 * @param options - Optional configuration
 * @returns Promise resolving to a SynthPatch
 */
export async function generatePatch(
  description: string, 
  options: GeneratePatchOptions = {}
): Promise<SynthPatch> {
  const { timeout = 30000 } = options;

  // Create abort controller for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(`${WORKER_URL}/generate-patch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt: description }),
      signal: options.signal || controller.signal,
    });

    clearTimeout(timeoutId);

    // Handle specific error codes
    if (response.status === 429) {
      throw new GenerationError(
        'Rate limit exceeded. Please wait a moment and try again.',
        'RATE_LIMIT'
      );
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new GenerationError(
        (errorData as any).error || `Server error: ${response.status}`,
        'UNKNOWN'
      );
    }

    const data = await response.json() as { success: boolean; patch: SynthPatch; error?: string };

    if (!data.success || !data.patch) {
      throw new GenerationError(
        data.error || 'Invalid response from server',
        'INVALID_RESPONSE'
      );
    }

    // Validate and sanitize the patch
    return validateAndSanitizePatch(data.patch);

  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof GenerationError) {
      throw error;
    }

    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new GenerationError('Request timed out', 'TIMEOUT');
      }
      throw new GenerationError(error.message, 'NETWORK');
    }

    throw new GenerationError('Unknown error occurred', 'UNKNOWN');
  }
}

/**
 * Validate and sanitize a patch to ensure all values are within expected ranges
 */
function validateAndSanitizePatch(patch: any): SynthPatch {
  // Helper to clamp values
  const clamp = (val: number, min: number, max: number) => 
    Math.max(min, Math.min(max, val ?? (min + max) / 2));

  // Helper to ensure enum value
  const ensureEnum = <T>(val: any, allowed: T[], defaultVal: T): T =>
    allowed.includes(val) ? val : defaultVal;

  const waveforms = ['sawtooth', 'square', 'sine', 'triangle'] as const;
  const filterTypes = ['lowpass', 'highpass', 'bandpass'] as const;
  const arpModes = ['off', 'up', 'down', 'updown', 'random', 'chord'] as const;

  return {
    name: typeof patch.name === 'string' ? patch.name.substring(0, 50) : 'AI Patch',
    
    osc1: {
      waveform: ensureEnum(patch.osc1?.waveform, [...waveforms], 'sawtooth'),
      detune: clamp(patch.osc1?.detune, -100, 100),
      octave: Math.round(clamp(patch.osc1?.octave, -2, 2)),
      mix: clamp(patch.osc1?.mix, 0, 1),
    },
    
    osc2: {
      waveform: ensureEnum(patch.osc2?.waveform, [...waveforms], 'square'),
      detune: clamp(patch.osc2?.detune, -100, 100),
      octave: Math.round(clamp(patch.osc2?.octave, -2, 2)),
      mix: clamp(patch.osc2?.mix, 0, 1),
    },
    
    filter: {
      cutoff: clamp(patch.filter?.cutoff, 20, 10000),
      resonance: clamp(patch.filter?.resonance, 0.1, 15),
      type: ensureEnum(patch.filter?.type, [...filterTypes], 'lowpass'),
      envAmount: clamp(patch.filter?.envAmount, 0, 5000),
    },
    
    ampEnv: {
      attack: clamp(patch.ampEnv?.attack, 0.01, 5),
      decay: clamp(patch.ampEnv?.decay, 0.01, 5),
      sustain: clamp(patch.ampEnv?.sustain, 0, 1),
      release: clamp(patch.ampEnv?.release, 0.01, 5),
    },
    
    filterEnv: {
      attack: clamp(patch.filterEnv?.attack, 0.01, 5),
      decay: clamp(patch.filterEnv?.decay, 0.01, 5),
      sustain: clamp(patch.filterEnv?.sustain, 0, 1),
      release: clamp(patch.filterEnv?.release, 0.01, 5),
    },
    
    arp: {
      mode: ensureEnum(patch.arp?.mode, [...arpModes], 'off'),
      speed: clamp(patch.arp?.speed, 1, 16),
      octaveRange: Math.round(clamp(patch.arp?.octaveRange, 0, 2)),
      gate: clamp(patch.arp?.gate ?? 0.7, 0.1, 1.2),
      swing: clamp(patch.arp?.swing ?? 0, 0, 0.5),
    },
    
    effects: {
      distortion: clamp(patch.effects?.distortion, 0, 1),
      chorus: clamp(patch.effects?.chorus, 0, 1),
      delayTime: clamp(patch.effects?.delayTime, 0, 1),
      delayFeedback: clamp(patch.effects?.delayFeedback, 0, 0.9),
      reverbMix: clamp(patch.effects?.reverbMix, 0, 1),
    },
  };
}

/**
 * Check if the AI generation service is available
 */
export async function checkServiceHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${WORKER_URL}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
