/**
 * Search Flow
 * 
 * Orchestrates the semantic search agent
 */

import { ai, EMBEDDING_MODEL } from '../config/genkit.config.js';
import {
    semanticSearchPrompt,
    SemanticSearchInputSchema,
    SemanticSearchOutputSchema,
} from '../agents/index.js';
import {
    searchGuideContentTool,
    trackSearchAnalyticsTool,
} from '../tools/index.js';

/**
 * Semantic search flow
 */
export const semanticSearchFlow = ai.defineFlow(
    {
        name: 'semanticSearch',
        inputSchema: SemanticSearchInputSchema,
        outputSchema: SemanticSearchOutputSchema,
    },
    async (input) => {
        // 1. Search guide content using RAG
        const searchResults = await searchGuideContentTool({
            query: input.query,
            category: input.filters?.category,
            limit: input.filters?.maxResults || 5,
        });

        // 2. Filter by audio if requested
        let filteredResults = searchResults;
        if (input.filters?.hasAudio) {
            filteredResults = searchResults.filter(r => r.audio_url);
        }

        // 3. Generate response using the agent
        const response = await semanticSearchPrompt({
            query: input.query,
            searchResults: filteredResults,
            filters: input.filters,
        });

        // 4. Track analytics
        if (input.userId) {
            await trackSearchAnalyticsTool({
                userId: input.userId,
                query: input.query,
                results_count: filteredResults.length,
            });
        }

        return response.output || {
            answer: 'Lo siento, no encontré información relevante para tu búsqueda.',
            results: [],
            suggested_followups: [
                '¿Qué eventos hay hoy?',
                '¿Dónde puedo comer arepas de huevo?',
                '¿Cuál es la historia del Carnaval?',
            ],
        };
    }
);
