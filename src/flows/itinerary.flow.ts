/**
 * Itinerary Flow
 * 
 * Orchestrates the itinerary builder agent
 */

import { ai } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    itineraryBuilderPrompt,
    ItineraryInputSchema,
    ItineraryOutputSchema,
} from '../agents/index.js';
import {
    getUserPreferencesTool,
    getAvailableEventsTool,
    searchGuideContentTool,
    saveItineraryTool,
} from '../tools/index.js';

/**
 * Build an optimized itinerary
 */
export const buildItineraryFlow = ai.defineFlow(
    {
        name: 'buildItinerary',
        inputSchema: ItineraryInputSchema,
        outputSchema: ItineraryOutputSchema,
    },
    async (input) => {
        // 1. Get user preferences
        const userPrefs = await getUserPreferencesTool({ userId: input.userId });

        // 2. Calculate date range
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        const durationDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

        // 3. Get events for all dates
        const allEvents: unknown[] = [];
        const currentDate = new Date(startDate);

        while (currentDate <= endDate) {
            const dateStr = currentDate.toISOString().split('T')[0];
            const events = await getAvailableEventsTool({
                date: dateStr,
                intensity: input.preferences.intensity,
            });
            allEvents.push(...events.map(e => ({ ...e, queryDate: dateStr })));
            currentDate.setDate(currentDate.getDate() + 1);
        }

        // 4. Get relevant guide content
        const guideContent = await searchGuideContentTool({
            query: input.preferences.interests?.join(' ') || 'carnaval barranquilla',
            limit: 10,
        });

        // 5. Generate itinerary using the agent
        const response = await itineraryBuilderPrompt({
            userName: userPrefs.name || 'Visitante',
            preferences: {
                intensity: input.preferences.intensity,
                interests: input.preferences.interests,
                avoid_crowds: input.preferences.avoid_crowds,
                include_rest_periods: input.preferences.include_rest_periods,
                travel_style: userPrefs.travel_style,
                has_children: userPrefs.has_children,
            },
            dates: {
                start: input.startDate,
                end: input.endDate,
                duration: durationDays,
            },
            availableEvents: allEvents,
            guideContent,
        });

        return response.output || {
            itinerary: {
                title: 'Mi Itinerario del Carnaval',
                description: 'Itinerario personalizado',
                duration_days: durationDays,
                intensity: input.preferences.intensity,
                days: [],
            },
            optimization_notes: [],
            total_travel_time_minutes: 0,
        };
    }
);

/**
 * Save itinerary flow
 */
export const saveItineraryFlow = ai.defineFlow(
    {
        name: 'saveItinerary',
        inputSchema: z.object({
            userId: z.string(),
            itinerary: ItineraryOutputSchema.shape.itinerary,
        }),
        outputSchema: z.object({
            success: z.boolean(),
            itinerary_id: z.string().optional(),
            error: z.string().optional(),
        }),
    },
    async (input) => {
        // Extract events from the itinerary days
        const events = input.itinerary.days.flatMap((day, dayIndex) =>
            day.events.map((event, eventIndex) => ({
                event_id: event.event_id,
                scheduled_time: `${day.date}T${event.start_time}`,
                ai_priority: 10 - eventIndex, // Higher priority for earlier events
            }))
        );

        const result = await saveItineraryTool({
            userId: input.userId,
            title: input.itinerary.title,
            description: input.itinerary.description,
            intensity: input.itinerary.intensity,
            duration_days: input.itinerary.duration_days,
            events,
        });

        return result;
    }
);
