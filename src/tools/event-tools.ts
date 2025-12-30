/**
 * Event Tools
 * 
 * Tools for accessing event data from Supabase
 */

import { ai } from '../config/genkit.config.js';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';

/**
 * Get nearby events using Haversine formula (RPC function)
 */
export const getNearbyEventsTool = ai.defineTool(
    {
        name: 'getNearbyEvents',
        description: 'Obtiene eventos cercanos a una ubicación usando la fórmula de Haversine',
        inputSchema: z.object({
            lat: z.number().describe('Latitud del usuario'),
            lng: z.number().describe('Longitud del usuario'),
            radius_km: z.number().default(5).describe('Radio de búsqueda en kilómetros'),
        }),
        outputSchema: z.array(z.object({
            id: z.string(),
            name: z.string(),
            description: z.string().nullable(),
            start_time: z.string().nullable(),
            location_lat: z.number().nullable(),
            location_lng: z.number().nullable(),
            distance_km: z.number(),
        })),
    },
    async (input) => {
        // Fetch all active future events to filter in memory (bypass broken RPC)
        const today = new Date().toISOString().split('T')[0];

        const { data: events, error } = await supabaseAdmin
            .from('events')
            .select('*')
            .eq('is_active', true)
            .gte('date', today);

        if (error) {
            console.error('Error fetching events for nearby search:', error);
            return [];
        }

        if (!events || events.length === 0) return [];

        const R = 6371; // Earth's radius in km

        // Filter and map events with distance
        const nearbyEvents = events
            .map(event => {
                if (!event.location_lat || !event.location_lng) return null;

                const dLat = (event.location_lat - input.lat) * Math.PI / 180;
                const dLon = (event.location_lng - input.lng) * Math.PI / 180;
                const a =
                    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                    Math.cos(input.lat * Math.PI / 180) * Math.cos(event.location_lat * Math.PI / 180) *
                    Math.sin(dLon / 2) * Math.sin(dLon / 2);
                const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                const distance = R * c;

                return {
                    ...event,
                    distance_km: Math.round(distance * 100) / 100
                };
            })
            .filter((e): e is NonNullable<typeof e> => e !== null && e.distance_km <= input.radius_km)
            .sort((a, b) => a.distance_km - b.distance_km)
            .slice(0, 10); // Limit to closest 10

        return nearbyEvents.map(e => ({
            id: e.id,
            name: e.name,
            description: e.description,
            start_time: e.start_time,
            location_lat: e.location_lat,
            location_lng: e.location_lng,
            distance_km: e.distance_km
        }));
    }
);

/**
 * Get available events by date
 */
export const getAvailableEventsTool = ai.defineTool(
    {
        name: 'getAvailableEvents',
        description: 'Obtiene eventos disponibles para una fecha específica',
        inputSchema: z.object({
            date: z.string().describe('Fecha en formato YYYY-MM-DD'),
            event_type: z.enum(['desfile', 'concierto', 'familiar', 'nocturno', 'cultural']).optional(),
            intensity: z.enum(['relax', 'balance', 'aventura']).optional(),
        }),
        outputSchema: z.array(z.object({
            id: z.string(),
            name: z.string(),
            description: z.string().nullable(),
            event_type: z.string(),
            date: z.string(),
            start_time: z.string().nullable(),
            end_time: z.string().nullable(),
            location: z.string().nullable(),
            intensity: z.string(),
        })),
    },
    async (input) => {
        let query = supabaseAdmin
            .from('events')
            .select('*')
            .eq('date', input.date)
            .eq('is_active', true);

        if (input.event_type) {
            query = query.eq('event_type', input.event_type);
        }

        if (input.intensity) {
            query = query.eq('intensity', input.intensity);
        }

        const { data: events, error } = await query.order('start_time');

        if (error) {
            console.error('Error fetching events:', error);
            return [];
        }

        return events || [];
    }
);

/**
 * Check event availability and capacity
 */
export const checkEventAvailabilityTool = ai.defineTool(
    {
        name: 'checkEventAvailability',
        description: 'Verifica la disponibilidad de un evento específico',
        inputSchema: z.object({
            eventId: z.string().describe('ID del evento'),
        }),
        outputSchema: z.object({
            available: z.boolean(),
            event: z.object({
                id: z.string(),
                name: z.string(),
                date: z.string(),
                start_time: z.string().nullable(),
                location: z.string().nullable(),
            }).optional(),
            message: z.string().optional(),
        }),
    },
    async (input) => {
        const { data: event, error } = await supabaseAdmin
            .from('events')
            .select('*')
            .eq('id', input.eventId)
            .single();

        if (error || !event) {
            return { available: false, message: 'Evento no encontrado' };
        }

        // Check if event is still active and in the future
        const eventDate = new Date(`${event.date}T${event.start_time || '00:00'}`);
        const now = new Date();

        if (!event.is_active) {
            return { available: false, event, message: 'El evento no está activo' };
        }

        if (eventDate < now) {
            return { available: false, event, message: 'El evento ya pasó' };
        }

        return { available: true, event };
    }
);

/**
 * Estimate travel time between two locations (simplified)
 */
export const estimateTravelTimeTool = ai.defineTool(
    {
        name: 'estimateTravelTime',
        description: 'Estima el tiempo de viaje entre dos ubicaciones',
        inputSchema: z.object({
            from_lat: z.number(),
            from_lng: z.number(),
            to_lat: z.number(),
            to_lng: z.number(),
            mode: z.enum(['walking', 'driving', 'transit']).default('walking'),
        }),
        outputSchema: z.object({
            distance_km: z.number(),
            duration_minutes: z.number(),
            mode: z.string(),
        }),
    },
    async (input) => {
        // Haversine formula for distance
        const R = 6371; // Earth's radius in km
        const dLat = (input.to_lat - input.from_lat) * Math.PI / 180;
        const dLon = (input.to_lng - input.from_lng) * Math.PI / 180;
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(input.from_lat * Math.PI / 180) * Math.cos(input.to_lat * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;

        // Estimated speeds (km/h)
        const speeds = {
            walking: 5,
            driving: 30, // Urban speed with traffic
            transit: 20,
        };

        const speed = speeds[input.mode];
        const duration = (distance / speed) * 60; // Convert to minutes

        return {
            distance_km: Math.round(distance * 100) / 100,
            duration_minutes: Math.round(duration),
            mode: input.mode,
        };
    }
);

export const eventTools = [
    getNearbyEventsTool,
    getAvailableEventsTool,
    checkEventAvailabilityTool,
    estimateTravelTimeTool,
];
