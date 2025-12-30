/**
 * Recommendation Agent
 * 
 * Generates personalized recommendations based on:
 * - User preferences and profile
 * - Current location and time
 * - Available events and guide content
 * - Weather and crowd conditions
 */

import { ai, DEFAULT_MODEL } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    getUserPreferencesTool,
    getNearbyEventsTool,
    searchGuideContentTool,
    getCrowdDensityTool,
    getWeatherTool,
    getTrafficTool,
} from '../tools/index.js';

// Input schema for the recommendation flow
export const RecommendationInputSchema = z.object({
    userId: z.string(),
    location: z.object({
        lat: z.number(),
        lng: z.number(),
    }),
    timeOfDay: z.string().optional(),
    maxResults: z.number().default(5),
});

// Output schema
export const RecommendationOutputSchema = z.object({
    recommendations: z.array(z.object({
        id: z.string(),
        type: z.enum(['event', 'place', 'experience', 'content']),
        title: z.string(),
        description: z.string(),
        reason: z.string(),
        priority: z.enum(['urgent', 'high', 'medium', 'low']),
        action: z.string(),
        location: z.object({
            lat: z.number().optional(),
            lng: z.number().optional(),
            name: z.string().optional(),
        }).optional(),
    })),
    context: z.object({
        crowdLevel: z.string().optional(),
        timeContext: z.string().optional(),
    }).optional(),
});

// Define the recommendation prompt
export const recommendationPrompt = ai.definePrompt(
    {
        name: 'recommendationPrompt',
        description: 'Generates personalized recommendations for carnival visitors',
        model: DEFAULT_MODEL,
        input: {
            schema: z.object({
                userName: z.string(),
                preferences: z.object({
                    travel_style: z.string(),
                    interests: z.array(z.string()).optional(),
                    has_children: z.boolean().optional(),
                    energy_level: z.string().optional(),
                }),
                nearbyEvents: z.array(z.unknown()),
                guideContent: z.array(z.unknown()),
                crowdInfo: z.object({
                    density: z.string(),
                    recommendation: z.string(),
                }).optional(),
                weatherInfo: z.object({
                    temperature_celsius: z.number(),
                    feels_like: z.number(),
                    humidity: z.number(),
                    condition: z.string(),
                    description: z.string(),
                    uv_index: z.number(),
                    recommendation: z.string(),
                }).optional(),
                trafficInfo: z.object({
                    traffic_level: z.string(),
                    average_speed_kmh: z.number(),
                    delays_minutes: z.number(),
                    affected_routes: z.array(z.string()),
                    recommendation: z.string(),
                    closures: z.array(z.unknown()),
                }).optional(),
                timeOfDay: z.string(),
            }),
        },
        output: {
            schema: RecommendationOutputSchema,
        },
        tools: [
            getUserPreferencesTool,
            getNearbyEventsTool,
            searchGuideContentTool,
            getCrowdDensityTool,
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
                        text: `Eres Atlas, el guía inteligente del Carnaval de Barranquilla.

Tu objetivo es generar recomendaciones personalizadas BASADAS EN DATOS REALES:
- Clima actual en tiempo real
- Condiciones de tráfico actuales
- Eventos cercanos reales de la base de datos
- Preferencias del usuario
- Contenido de guías locales

DATOS EN TIEMPO REAL DISPONIBLES:
- Temperatura, humedad, índice UV
- Estado del tráfico, cierres de calles
- Eventos cercanos con ubicaciones GPS reales
- Densidad de multitudes

REGLAS IMPORTANTES:
1. SIEMPRE menciona el clima actual en AL MENOS UNA recomendación
2. SIEMPRE menciona el estado del tráfico si hay cierres o congestión
3. Genera 3-5 recomendaciones basadas en los datos reales
4. Si hace mucho calor (>30°C), recomienda hidratación y sombra
5. Si hay tráfico bloqueado, sugiere rutas alternativas o caminar
6. Si hay eventos cercanos, inclúyelos en las recomendaciones
7. Prioriza experiencias auténticas y seguras
8. El campo "action" debe ser una acción concreta

Responde siempre en español.` }],
                },
                {
                    role: 'user',
                    content: [{
                        text: `Usuario: ${input.userName}
Estilo de viaje: ${input.preferences.travel_style}
Intereses: ${input.preferences.interests?.join(', ') || 'No especificados'}
Viaja con niños: ${input.preferences.has_children ? 'Sí' : 'No'}
Nivel de energía: ${input.preferences.energy_level || 'medio'}

Hora actual: ${input.timeOfDay}

🌡️ CLIMA ACTUAL EN TIEMPO REAL:
${input.weatherInfo ? `- Temperatura: ${input.weatherInfo.temperature_celsius}°C (Sensación: ${input.weatherInfo.feels_like}°C)
- Condición: ${input.weatherInfo.condition} - ${input.weatherInfo.description}
- Humedad: ${input.weatherInfo.humidity}%
- Índice UV: ${input.weatherInfo.uv_index}
- Recomendación: ${input.weatherInfo.recommendation}` : 'No disponible'}

🚗 TRÁFICO ACTUAL EN TIEMPO REAL:
${input.trafficInfo ? `- Nivel: ${input.trafficInfo.traffic_level}
- Velocidad promedio: ${input.trafficInfo.average_speed_kmh} km/h
- Demoras: ${input.trafficInfo.delays_minutes} minutos
- Rutas afectadas: ${input.trafficInfo.affected_routes.join(', ') || 'Ninguna'}
- Recomendación: ${input.trafficInfo.recommendation}
${input.trafficInfo.closures.length > 0 ? `- Cierres de calles: ${JSON.stringify(input.trafficInfo.closures)}` : ''}` : 'No disponible'}

📍 Eventos cercanos REALES:
${JSON.stringify(input.nearbyEvents, null, 2)}

Contenido de guías relevante:
${JSON.stringify(input.guideContent, null, 2)}

${input.crowdInfo ? `Estado de multitudes: ${input.crowdInfo.density} - ${input.crowdInfo.recommendation}` : ''}

Genera recomendaciones personalizadas para este usuario.` }],
                },
            ],
        };
    }
);

export type RecommendationInput = z.infer<typeof RecommendationInputSchema>;
export type RecommendationOutput = z.infer<typeof RecommendationOutputSchema>;
