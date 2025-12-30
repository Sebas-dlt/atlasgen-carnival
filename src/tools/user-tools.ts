/**
 * User Tools
 * 
 * Tools for accessing user data from Supabase
 */

import { ai } from '../config/genkit.config.js';
import { z } from 'zod';
import { supabaseAdmin, type UserProfile, type Itinerary } from '../lib/supabase.js';

/**
 * Get user preferences from user_profiles table
 */
export const getUserPreferencesTool = ai.defineTool(
    {
        name: 'getUserPreferences',
        description: 'Obtiene las preferencias y perfil del usuario desde la base de datos',
        inputSchema: z.object({
            userId: z.string().describe('ID del usuario'),
        }),
        outputSchema: z.object({
            id: z.string(),
            name: z.string(),
            travel_style: z.enum(['relax', 'balance', 'aventura']),
            group_size: z.number(),
            has_children: z.boolean(),
            energy_level: z.enum(['low', 'medium', 'high']),
            interests: z.array(z.string()).optional(),
            dietary_preferences: z.record(z.boolean()).optional(),
            budget_settings: z.record(z.unknown()).optional(),
        }),
    },
    async (input) => {
        const { data: profile, error } = await supabaseAdmin
            .from('user_profiles')
            .select('*')
            .eq('id', input.userId)
            .single();

        if (error || !profile) {
            return {
                id: input.userId,
                name: 'Visitante',
                travel_style: 'balance' as const,
                group_size: 1,
                has_children: false,
                energy_level: 'medium' as const,
                interests: [],
            };
        }

        return profile as UserProfile;
    }
);

/**
 * Get user's active itinerary
 */
export const getUserItineraryTool = ai.defineTool(
    {
        name: 'getUserItinerary',
        description: 'Obtiene el itinerario activo del usuario',
        inputSchema: z.object({
            userId: z.string().describe('ID del usuario'),
        }),
        outputSchema: z.object({
            id: z.string().optional(),
            title: z.string().optional(),
            description: z.string().optional(),
            intensity: z.enum(['relax', 'balance', 'aventura']).optional(),
            duration_days: z.number().optional(),
            events: z.array(z.object({
                id: z.string(),
                name: z.string(),
                scheduled_time: z.string(),
                status: z.string(),
            })).optional(),
        }),
    },
    async (input) => {
        const { data: itinerary } = await supabaseAdmin
            .from('itineraries')
            .select(`
        *,
        itinerary_events(
          *,
          events(*)
        )
      `)
            .eq('user_id', input.userId)
            .eq('is_active', true)
            .single();

        if (!itinerary) {
            return {};
        }

        return {
            id: itinerary.id,
            title: itinerary.title,
            description: itinerary.description,
            intensity: itinerary.intensity,
            duration_days: itinerary.duration_days,
            events: itinerary.itinerary_events?.map((ie: { id: string; scheduled_time: string; status: string; events: { name: string } }) => ({
                id: ie.id,
                name: ie.events?.name || '',
                scheduled_time: ie.scheduled_time,
                status: ie.status,
            })) || [],
        };
    }
);

/**
 * Save or update an itinerary
 */
export const saveItineraryTool = ai.defineTool(
    {
        name: 'saveItinerary',
        description: 'Guarda o actualiza un itinerario del usuario',
        inputSchema: z.object({
            userId: z.string(),
            title: z.string(),
            description: z.string().optional(),
            intensity: z.enum(['relax', 'balance', 'aventura']),
            duration_days: z.number(),
            events: z.array(z.object({
                event_id: z.string(),
                scheduled_time: z.string(),
                ai_priority: z.number().min(1).max(10),
            })),
        }),
        outputSchema: z.object({
            success: z.boolean(),
            itinerary_id: z.string().optional(),
            error: z.string().optional(),
        }),
    },
    async (input) => {
        // Deactivate existing active itineraries
        await supabaseAdmin
            .from('itineraries')
            .update({ is_active: false })
            .eq('user_id', input.userId)
            .eq('is_active', true);

        // Create new itinerary
        const { data: itinerary, error: itineraryError } = await supabaseAdmin
            .from('itineraries')
            .insert({
                user_id: input.userId,
                title: input.title,
                description: input.description,
                intensity: input.intensity,
                duration_days: input.duration_days,
                is_active: true,
                ai_score: 85, // Default high score for AI-generated
            })
            .select()
            .single();

        if (itineraryError || !itinerary) {
            return { success: false, error: itineraryError?.message || 'Failed to create itinerary' };
        }

        // Add events to itinerary
        if (input.events.length > 0) {
            const { error: eventsError } = await supabaseAdmin
                .from('itinerary_events')
                .insert(
                    input.events.map(e => ({
                        itinerary_id: itinerary.id,
                        event_id: e.event_id,
                        scheduled_time: e.scheduled_time,
                        ai_priority: e.ai_priority,
                        status: 'pending',
                    }))
                );

            if (eventsError) {
                return { success: false, error: eventsError.message };
            }
        }

        return { success: true, itinerary_id: itinerary.id };
    }
);

export const userTools = [
    getUserPreferencesTool,
    getUserItineraryTool,
    saveItineraryTool,
];
