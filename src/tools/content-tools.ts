/**
 * Content Tools
 * 
 * Tools for RAG (Retrieval Augmented Generation) with guide content
 */

import { ai, EMBEDDING_MODEL } from '../config/genkit.config.js';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';


/**
 * Search guide content using semantic search (RAG)
 */
export const searchGuideContentTool = ai.defineTool(
    {
        name: 'searchGuideContent',
        description: 'Busca contenido de guías turísticos usando búsqueda semántica con embeddings',
        inputSchema: z.object({
            query: z.string().describe('Query de búsqueda en lenguaje natural'),
            category: z.enum(['history', 'music', 'culture', 'gastronomy', 'dance', 'theater']).optional(),
            limit: z.number().default(5).describe('Número máximo de resultados'),
        }),
        outputSchema: z.array(z.object({
            id: z.string(),
            title: z.string(),
            description: z.string().nullable(),
            category: z.string(),
            guide_name: z.string(),
            guide_id: z.string(),
            audio_url: z.string().nullable(),
            location_lat: z.number().nullable(),
            location_lng: z.number().nullable(),
            location_name: z.string().nullable(),
            similarity: z.number(),
        })),
    },
    async (input) => {
        try {
            // Generate embedding for the query using Genkit
            const embeddingResult = await ai.embed({
                embedder: EMBEDDING_MODEL,
                content: input.query,
            });

            // Call Supabase RPC for vector search
            const { data: results, error } = await supabaseAdmin.rpc('search_guide_content', {
                query_embedding: embeddingResult[0].embedding,
                match_count: input.limit,
                filter_category: input.category || null,
                similarity_threshold: 0.5,
            });

            if (error) {
                console.error('Error searching guide content:', error);
                return [];
            }

            return results || [];
        } catch (error) {
            console.error('Error generating embedding:', error);
            return [];
        }
    }
);

/**
 * Get guide content by ID
 */
export const getGuideContentByIdTool = ai.defineTool(
    {
        name: 'getGuideContentById',
        description: 'Obtiene contenido de guía por su ID',
        inputSchema: z.object({
            contentId: z.string().describe('ID del contenido'),
        }),
        outputSchema: z.object({
            id: z.string(),
            title: z.string(),
            description: z.string().nullable(),
            category: z.string(),
            content_type: z.string(),
            audio_url: z.string().nullable(),
            duration_seconds: z.number(),
            location_lat: z.number().nullable(),
            location_lng: z.number().nullable(),
            location_name: z.string().nullable(),
            guide: z.object({
                id: z.string(),
                display_name: z.string(),
                rating: z.number(),
            }).optional(),
        }).nullable(),
    },
    async (input) => {
        const { data: content, error } = await supabaseAdmin
            .from('guide_content')
            .select(`
        *,
        tourist_guides(id, display_name, rating)
      `)
            .eq('id', input.contentId)
            .single();

        if (error || !content) {
            return null;
        }

        return {
            ...content,
            guide: content.tourist_guides,
        };
    }
);

/**
 * Get guide content by location
 */
export const getGuideContentByLocationTool = ai.defineTool(
    {
        name: 'getGuideContentByLocation',
        description: 'Obtiene contenido de guías cercano a una ubicación',
        inputSchema: z.object({
            lat: z.number().describe('Latitud'),
            lng: z.number().describe('Longitud'),
            radius_km: z.number().default(0.5).describe('Radio en kilómetros'),
        }),
        outputSchema: z.array(z.object({
            id: z.string(),
            title: z.string(),
            description: z.string().nullable(),
            category: z.string(),
            audio_url: z.string().nullable(),
            location_name: z.string().nullable(),
            distance_km: z.number(),
        })),
    },
    async (input) => {
        // Get all published content with locations
        const { data: contents, error } = await supabaseAdmin
            .from('guide_content')
            .select('*')
            .eq('is_published', true)
            .not('location_lat', 'is', null)
            .not('location_lng', 'is', null);

        if (error || !contents) {
            return [];
        }

        // Calculate distances and filter
        const R = 6371; // Earth's radius in km
        const nearbyContent = contents
            .map(content => {
                const dLat = (content.location_lat - input.lat) * Math.PI / 180;
                const dLon = (content.location_lng - input.lng) * Math.PI / 180;
                const a =
                    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                    Math.cos(input.lat * Math.PI / 180) * Math.cos(content.location_lat * Math.PI / 180) *
                    Math.sin(dLon / 2) * Math.sin(dLon / 2);
                const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                const distance = R * c;
                return { ...content, distance_km: Math.round(distance * 1000) / 1000 };
            })
            .filter(c => c.distance_km <= input.radius_km)
            .sort((a, b) => a.distance_km - b.distance_km);

        return nearbyContent.map(c => ({
            id: c.id,
            title: c.title,
            description: c.description,
            category: c.category,
            audio_url: c.audio_url,
            location_name: c.location_name,
            distance_km: c.distance_km,
        }));
    }
);

/**
 * Get guide profile
 */
export const getGuideProfileTool = ai.defineTool(
    {
        name: 'getGuideProfile',
        description: 'Obtiene el perfil de un guía turístico',
        inputSchema: z.object({
            guideId: z.string().describe('ID del guía'),
        }),
        outputSchema: z.object({
            id: z.string(),
            display_name: z.string(),
            bio: z.string().nullable(),
            specialties: z.array(z.string()).nullable(),
            rating: z.number(),
            content_count: z.number(),
        }).nullable(),
    },
    async (input) => {
        const { data: guide, error } = await supabaseAdmin
            .from('tourist_guides')
            .select('*')
            .eq('id', input.guideId)
            .single();

        if (error || !guide) {
            return null;
        }

        // Get content count
        const { count } = await supabaseAdmin
            .from('guide_content')
            .select('*', { count: 'exact', head: true })
            .eq('guide_id', input.guideId)
            .eq('is_published', true);

        return {
            id: guide.id,
            display_name: guide.display_name,
            bio: guide.bio,
            specialties: guide.specialties,
            rating: guide.rating,
            content_count: count || 0,
        };
    }
);

/**
 * Track search analytics
 */
export const trackSearchAnalyticsTool = ai.defineTool(
    {
        name: 'trackSearchAnalytics',
        description: 'Registra analytics de búsqueda para mejorar recomendaciones',
        inputSchema: z.object({
            userId: z.string().optional(),
            query: z.string(),
            results_count: z.number(),
            selected_result_id: z.string().optional(),
        }),
        outputSchema: z.object({
            tracked: z.boolean(),
        }),
    },
    async (input) => {
        // For now, just log - could be extended to store in analytics table
        console.log('Search analytics:', {
            userId: input.userId,
            query: input.query,
            results_count: input.results_count,
            selected_result_id: input.selected_result_id,
            timestamp: new Date().toISOString(),
        });

        return { tracked: true };
    }
);

export const contentTools = [
    searchGuideContentTool,
    getGuideContentByIdTool,
    getGuideContentByLocationTool,
    getGuideProfileTool,
    trackSearchAnalyticsTool,
];
