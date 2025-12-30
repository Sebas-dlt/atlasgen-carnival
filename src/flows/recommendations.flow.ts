/**
 * Recommendations Flow
 * 
 * Orchestrates the recommendation agent
 */

import { ai } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    recommendationPrompt,
    RecommendationInputSchema,
    RecommendationOutputSchema,
} from '../agents/index.js';
import {
    getUserPreferencesTool,
    getNearbyEventsTool,
    searchGuideContentTool,
    getCrowdDensityTool,
    getWeatherTool,
    getTrafficTool,
} from '../tools/index.js';

/**
 * Generate personalized recommendations
 */
export const generateRecommendationsFlow = ai.defineFlow(
    {
        name: 'generateRecommendations',
        inputSchema: RecommendationInputSchema,
        outputSchema: RecommendationOutputSchema,
    },
    async (input) => {
        // 1. Get user preferences
        const preferences = await getUserPreferencesTool({ userId: input.userId });

        // 2. Get nearby events (DATOS REALES de Supabase)
        const nearbyEvents = await getNearbyEventsTool({
            lat: input.location.lat,
            lng: input.location.lng,
            radius_km: 10,
        });

        // 3. Search relevant guide content
        const guideContent = await searchGuideContentTool({
            query: preferences.interests?.join(', ') || 'carnaval barranquilla experiencias',
            limit: 5,
        });

        // 4. Get crowd info
        const crowdInfo = await getCrowdDensityTool({
            lat: input.location.lat,
            lng: input.location.lng,
        });

        // 5. Get WEATHER in REAL TIME
        const weatherInfo = await getWeatherTool({
            lat: input.location.lat,
            lng: input.location.lng,
            city: 'Barranquilla',
        });

        // 6. Get TRAFFIC in REAL TIME
        const trafficInfo = await getTrafficTool({
            lat: input.location.lat,
            lng: input.location.lng,
            radius_km: 2,
        });

        // 7. Generate recommendations using the agent with ALL REAL DATA
        const timeOfDay = input.timeOfDay || getTimeOfDay();

        const response = await recommendationPrompt({
            userName: preferences.name || 'Visitante',
            preferences: {
                travel_style: preferences.travel_style,
                interests: preferences.interests,
                has_children: preferences.has_children,
                energy_level: preferences.energy_level,
            },
            nearbyEvents,
            guideContent,
            crowdInfo,
            weatherInfo,
            trafficInfo,
            timeOfDay,
        });

        // Asegurar que los datos de clima, tráfico y eventos estén en las recomendaciones
        const recommendations = response.output?.recommendations || [];
        
        // Agregar clima como primera recomendación si no existe
        const hasWeather = recommendations.some((r: any) => 
            r.title?.toLowerCase().includes('clima') || 
            r.title?.includes('°C') || 
            r.title?.includes('🌡️')
        );
        
        if (!hasWeather && weatherInfo) {
            recommendations.unshift({
                id: 'weather-realtime',
                type: 'content',
                title: `🌡️ Clima: ${weatherInfo.temperature_celsius}°C ${weatherInfo.condition}`,
                description: `${weatherInfo.description}. Humedad: ${weatherInfo.humidity}%. Índice UV: ${weatherInfo.uv_index}`,
                reason: weatherInfo.recommendation,
                priority: weatherInfo.temperature_celsius > 32 ? 'high' : 'medium',
                action: 'Toma precauciones con el clima',
            });
        }
        
        // Agregar tráfico como segunda recomendación si no existe
        const hasTraffic = recommendations.some((r: any) => 
            r.title?.toLowerCase().includes('tráfico') || 
            r.title?.toLowerCase().includes('trafico') ||
            r.title?.includes('🚗')
        );
        
        if (!hasTraffic && trafficInfo) {
            const trafficPos = hasWeather ? 1 : 0;
            recommendations.splice(trafficPos, 0, {
                id: 'traffic-realtime',
                type: 'place',
                title: `🚗 Tráfico: ${trafficInfo.traffic_level}`,
                description: `${trafficInfo.recommendation}. Velocidad promedio: ${trafficInfo.average_speed_kmh} km/h`,
                reason: trafficInfo.closures.length > 0 
                    ? `Cierres: ${trafficInfo.closures.map((c: any) => c.street).join(', ')}`
                    : 'Condiciones de tráfico actuales',
                priority: trafficInfo.traffic_level === 'bloqueado' ? 'high' : 'medium',
                action: 'Ver rutas alternativas',
            });
        }

        return {
            recommendations,
            context: {
                crowdLevel: crowdInfo.density,
                timeContext: timeOfDay,
                weatherData: weatherInfo,
                trafficData: trafficInfo,
            },
        };
    }
);

function getTimeOfDay(): string {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'mañana';
    if (hour >= 12 && hour < 18) return 'tarde';
    if (hour >= 18 && hour < 22) return 'noche';
    return 'madrugada';
}
