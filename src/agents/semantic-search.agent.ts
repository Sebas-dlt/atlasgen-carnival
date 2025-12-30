/**
 * Semantic Search Agent (RAG)
 * 
 * Processes natural language queries and searches:
 * - Guide content using embeddings
 * - Events and places
 * - Contextual recommendations
 */

import { ai, DEFAULT_MODEL } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    searchGuideContentTool,
    getGuideContentByIdTool,
    getGuideProfileTool,
    trackSearchAnalyticsTool,
} from '../tools/index.js';

// Input schema
export const SemanticSearchInputSchema = z.object({
    query: z.string().describe('Natural language search query'),
    userId: z.string().optional(),
    filters: z.object({
        category: z.enum(['history', 'music', 'culture', 'gastronomy', 'dance', 'theater']).optional(),
        hasAudio: z.boolean().optional(),
        maxResults: z.number().default(5),
    }).optional(),
});

// Output schema  
export const SemanticSearchOutputSchema = z.object({
    answer: z.string().describe('Natural language answer to the query'),
    results: z.array(z.object({
        id: z.string(),
        title: z.string(),
        description: z.string().nullable(),
        category: z.string(),
        relevance_score: z.number(),
        guide: z.object({
            id: z.string(),
            name: z.string(),
        }).optional(),
        audio_url: z.string().nullable(),
        location: z.object({
            lat: z.number().nullable(),
            lng: z.number().nullable(),
            name: z.string().nullable(),
        }).optional(),
    })),
    suggested_followups: z.array(z.string()),
});

// Define the semantic search prompt
export const semanticSearchPrompt = ai.definePrompt(
    {
        name: 'semanticSearchPrompt',
        description: 'RAG-powered semantic search for carnival content',
        model: DEFAULT_MODEL,
        input: {
            schema: z.object({
                query: z.string(),
                searchResults: z.array(z.object({
                    id: z.string(),
                    title: z.string(),
                    description: z.string().nullable(),
                    category: z.string(),
                    guide_name: z.string(),
                    guide_id: z.string(),
                    audio_url: z.string().nullable(),
                    similarity: z.number(),
                })),
                filters: z.object({
                    category: z.string().optional(),
                    hasAudio: z.boolean().optional(),
                }).optional(),
            }),
        },
        output: {
            schema: SemanticSearchOutputSchema,
        },
        tools: [
            searchGuideContentTool,
            getGuideContentByIdTool,
            getGuideProfileTool,
            trackSearchAnalyticsTool,
        ],
    },
    async (input) => {
        return {
            messages: [
                {
                    role: 'system',
                    content: [{
                        text: `Eres un experto en el Carnaval de Barranquilla con acceso a contenido de guías locales.

TU OBJETIVO:
1. Responder preguntas en lenguaje natural sobre el carnaval
2. Usar el contenido de los guías para dar respuestas precisas
3. Recomendar audio-guías relevantes cuando existan
4. Sugerir preguntas de seguimiento útiles

REGLAS:
- Cita SOLO hechos del contexto proporcionado
- Si no sabes algo, admite que no está en la guía
- Sé entusiasta y culturalmente relevante` }],
                },
                {
                    role: 'user',
                    content: [{
                        text: `Pregunta del usuario: "${input.query}"

${input.filters?.hasAudio ? 'Solo contenido con audio' : ''}

Resultados de búsqueda semántica:
${input.searchResults.length > 0
                                ? JSON.stringify(input.searchResults, null, 2)
                                : 'No se encontraron resultados directos.'
                            }

Genera una respuesta útil basada en estos resultados.` }],
                },
            ],
        };
    }
);

export type SemanticSearchInput = z.infer<typeof SemanticSearchInputSchema>;
export type SemanticSearchOutput = z.infer<typeof SemanticSearchOutputSchema>;
