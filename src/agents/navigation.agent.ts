/**
 * Navigation Agent
 * 
 * Provides real-time navigation assistance:
 * - Route guidance during events
 * - Deviation detection and rerouting
 * - Proactive alerts (crowd, weather, timing)
 * - Location-based audio guide activation
 */

import { ai, DEFAULT_MODEL } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    getUserItineraryTool,
    getCrowdDensityTool,
    recalculateRouteTool,
    getGuideAudioByLocationTool,
    sendPushNotificationTool,
    trackUserMovementTool,
    getWeatherTool,
    getTrafficTool,
} from '../tools/index.js';

// Input schema
export const NavigationInputSchema = z.object({
    userId: z.string(),
    currentLocation: z.object({
        lat: z.number(),
        lng: z.number(),
    }),
    destination: z.object({
        lat: z.number(),
        lng: z.number(),
        name: z.string().optional(),
    }).optional(),
    checkAlerts: z.boolean().default(true),
});

// Output schema
export const NavigationOutputSchema = z.object({
    status: z.enum(['on_route', 'deviated', 'arrived', 'idle']),
    route: z.object({
        distance_km: z.number(),
        estimated_time_minutes: z.number(),
        instructions: z.array(z.string()),
    }).optional(),
    alerts: z.array(z.object({
        id: z.string(),
        type: z.enum(['timing', 'weather', 'traffic', 'crowd', 'audio_guide']),
        priority: z.enum(['critical', 'urgent', 'normal', 'info']),
        title: z.string(),
        message: z.string(),
        action: z.string().optional(),
        data: z.record(z.unknown()).optional(),
    })),
    nearbyAudioGuides: z.array(z.object({
        id: z.string(),
        title: z.string(),
        distance_meters: z.number(),
    })).optional(),
});

// Define the navigation prompt
export const navigationPrompt = ai.definePrompt(
    {
        name: 'navigationPrompt',
        description: 'Real-time navigation assistance and alerts',
        model: DEFAULT_MODEL,
        input: {
            schema: z.object({
                userId: z.string(),
                location: z.object({
                    lat: z.number(),
                    lng: z.number(),
                }),
                itinerary: z.object({
                    title: z.string().optional(),
                    current_event: z.string().optional(),
                    next_event: z.string().optional(),
                }).optional(),
                crowdInfo: z.object({
                    density: z.string(),
                    recommendation: z.string(),
                }),
                route: z.object({
                    distance_km: z.number(),
                    estimated_time_minutes: z.number(),
                    warnings: z.array(z.string()),
                }).optional(),
                nearbyAudio: z.array(z.object({
                    id: z.string(),
                    title: z.string(),
                    distance_meters: z.number(),
                })),
                currentTime: z.string(),
            }),
        },
        output: {
            schema: NavigationOutputSchema,
        },
        tools: [
            getUserItineraryTool,
            getCrowdDensityTool,
            recalculateRouteTool,
            getGuideAudioByLocationTool,
            sendPushNotificationTool,
            trackUserMovementTool,
            getWeatherTool,
            getTrafficTool,
        ],
    },
    async (input) => {
        return {
            messages: [
                {
                    role: 'system',
                    content: [{
                        text: `Eres un asistente de navegación experto para el Carnaval de Barranquilla.

TU OBJETIVO:
1. Proporcionar rutas seguras y eficientes
2. Monitorear densidades de multitudes en tiempo real
3. Sugerir desvíos inteligentes
4. Estimar tiempos realistas considerando el carnaval
5. Proporcionar actualizaciones de seguridad proactivas

REGLAS:
- Seguridad primero: evita zonas con densidad 'crítica'
- Claridad: da instrucciones paso a paso
- Contexto: explica POR QUÉ sugieres una ruta (ej: "Evitando desfile en Vía 40")` }],
                },
                {
                    role: 'user',
                    content: [{
                        text: `Analiza el estado de navegación:

Usuario: ${input.userId}
Ubicación: ${input.location.lat}, ${input.location.lng}
Hora: ${input.currentTime}

${input.itinerary ? `Itinerario activo: ${input.itinerary.title}
Evento actual: ${input.itinerary.current_event || 'Ninguno'}
Próximo evento: ${input.itinerary.next_event || 'Ninguno'}` : 'Sin itinerario activo'}

Estado de multitudes: ${input.crowdInfo.density}
${input.crowdInfo.recommendation}

${input.route ? `Ruta actual:
- Distancia: ${input.route.distance_km} km
- Tiempo estimado: ${input.route.estimated_time_minutes} min
- Advertencias: ${input.route.warnings.join(', ') || 'Ninguna'}` : ''}

Audio-guías cercanas: ${input.nearbyAudio.length > 0
                                ? input.nearbyAudio.map(a => `${a.title} (${a.distance_meters}m)`).join(', ')
                                : 'Ninguna en rango'}

Genera el estado de navegación y alertas relevantes.` }],
                },
            ],
        };
    }
);

export type NavigationInput = z.infer<typeof NavigationInputSchema>;
export type NavigationOutput = z.infer<typeof NavigationOutputSchema>;
