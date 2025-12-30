/**
 * Itinerary Builder Agent
 * 
 * Creates optimized day-by-day itineraries based on:
 * - User preferences
 * - Event availability
 * - Geographic clustering
 * - Energy level management
 */

import { ai, DEFAULT_MODEL } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    getUserPreferencesTool,
    getAvailableEventsTool,
    estimateTravelTimeTool,
    saveItineraryTool,
    searchGuideContentTool,
} from '../tools/index.js';

// Input schema
export const ItineraryInputSchema = z.object({
    userId: z.string(),
    startDate: z.string().describe('Start date in YYYY-MM-DD format'),
    endDate: z.string().describe('End date in YYYY-MM-DD format'),
    preferences: z.object({
        intensity: z.enum(['relax', 'balance', 'aventura']),
        interests: z.array(z.string()).optional(),
        avoid_crowds: z.boolean().default(false),
        include_rest_periods: z.boolean().default(true),
    }),
});

// Output schema
export const ItineraryOutputSchema = z.object({
    itinerary: z.object({
        title: z.string(),
        description: z.string(),
        duration_days: z.number(),
        intensity: z.enum(['relax', 'balance', 'aventura']),
        days: z.array(z.object({
            date: z.string(),
            theme: z.string(),
            events: z.array(z.object({
                event_id: z.string(),
                name: z.string(),
                start_time: z.string(),
                end_time: z.string().optional(),
                location: z.string().optional(),
                type: z.string(),
                notes: z.string().optional(),
            })),
            travel_summary: z.string().optional(),
        })),
    }),
    optimization_notes: z.array(z.string()),
    total_travel_time_minutes: z.number(),
});

// Define the itinerary builder prompt
export const itineraryBuilderPrompt = ai.definePrompt(
    {
        name: 'itineraryBuilderPrompt',
        description: 'Creates optimized carnival itineraries',
        model: DEFAULT_MODEL,
        input: {
            schema: z.object({
                userName: z.string(),
                preferences: z.object({
                    intensity: z.string(),
                    interests: z.array(z.string()).optional(),
                    avoid_crowds: z.boolean(),
                    include_rest_periods: z.boolean(),
                    travel_style: z.string().optional(),
                    has_children: z.boolean().optional(),
                }),
                dates: z.object({
                    start: z.string(),
                    end: z.string(),
                    duration: z.number(),
                }),
                availableEvents: z.array(z.unknown()),
                guideContent: z.array(z.unknown()),
            }),
        },
        output: {
            schema: ItineraryOutputSchema,
        },
        tools: [
            getUserPreferencesTool,
            getAvailableEventsTool,
            estimateTravelTimeTool,
            saveItineraryTool,
            searchGuideContentTool,
        ],
    },
    async (input) => {
        return {
            messages: [
                {
                    role: 'system',
                    content: [{
                        text: `Eres un experto planificador de itinerarios del Carnaval de Barranquilla.

REGLAS DE PLANIFICACIÓN:
1. Agrupa eventos por zona geográfica para minimizar desplazamientos
2. Alterna intensidades: después de un evento intenso, programa uno más relajado
3. Incluye tiempos de descanso y comida (almuerzo 12:00-14:00, cena 19:00-20:00)
4. Los desfiles principales (Batalla de Flores, Gran Parada) son imperdibles
5. Para familias con niños: prioriza eventos familiares en horario diurno
6. Para "relax": máximo 3 eventos por día, con descansos largos
7. Para "aventura": hasta 5-6 eventos, incluyendo nocturnos
8. Para "balance": 4 eventos con buen equilibrio

ESTRUCTURA DEL DÍA:
- Mañana (8:00-12:00): Eventos culturales, visitas
- Tarde (14:00-18:00): Desfiles, espectáculos principales
- Noche (19:00-23:00): Conciertos, eventos nocturnos

Genera un itinerario optimizado con título creativo relacionado al carnaval.` }],
                },
                {
                    role: 'user',
                    content: [{
                        text: `Crea un itinerario para ${input.userName}:

Fechas: ${input.dates.start} a ${input.dates.end} (${input.dates.duration} días)
Intensidad: ${input.preferences.intensity}
Intereses: ${input.preferences.interests?.join(', ') || 'Variados'}
Evitar multitudes: ${input.preferences.avoid_crowds ? 'Sí' : 'No'}
Incluir descansos: ${input.preferences.include_rest_periods ? 'Sí' : 'No'}
${input.preferences.has_children ? 'IMPORTANTE: Viaja con niños - priorizar eventos familiares' : ''}

Eventos disponibles:
${JSON.stringify(input.availableEvents, null, 2)}

Contenido de guías sugerido:
${JSON.stringify(input.guideContent, null, 2)}

Crea el itinerario optimizado.` }],
                },
            ],
        };
    }
);

export type ItineraryInput = z.infer<typeof ItineraryInputSchema>;
export type ItineraryOutput = z.infer<typeof ItineraryOutputSchema>;
