/**
 * Genkit Configuration
 * 
 * Default: Google AI (Gemini)
 * Alternative: OpenAI (GPT-4o) or Anthropic (Claude)
 * 
 * To switch models, set the appropriate environment variable:
 * - GOOGLE_GENAI_API_KEY for Gemini
 * - OPENAI_API_KEY for OpenAI
 */

import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

// Default model configuration - using Gemini
export const ai = genkit({
    plugins: [
        googleAI(),
    ],
});

// Available models for reference
export const MODELS = {
    GEMINI_FLASH: 'googleai/gemini-2.5-flash', // Fast model with better quota
    GEMINI_FLASH_2: 'googleai/gemini-2.0-flash', // Alternative
    GEMINI_PRO: 'googleai/gemini-2.5-pro', // Most capable
    // Uncomment when using OpenAI plugin
    // GPT4O: 'openai/gpt-4o',
    // GPT4O_MINI: 'openai/gpt-4o-mini',
} as const;

// Default model to use - using gemini-2.5-flash for better quota management
export const DEFAULT_MODEL = MODELS.GEMINI_FLASH;

// Development mode flag
export const DEV_MODE = process.env.NODE_ENV !== 'production';

// Embedding model
export const EMBEDDING_MODEL = 'googleai/text-embedding-004';
