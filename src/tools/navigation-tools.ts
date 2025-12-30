/**
 * Navigation Tools
 * 
 * Tools for real-time navigation and location-based features
 */

import { ai } from '../config/genkit.config.js';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';

/**
 * Get crowd density at a location (simulated for now)
 */
export const getCrowdDensityTool = ai.defineTool(
    {
        name: 'getCrowdDensity',
        description: 'Obtiene la densidad de multitudes en una ubicación específica',
        inputSchema: z.object({
            lat: z.number().describe('Latitud'),
            lng: z.number().describe('Longitud'),
        }),
        outputSchema: z.object({
            density: z.enum(['low', 'medium', 'high', 'very_high']),
            estimated_people: z.number(),
            recommendation: z.string(),
        }),
    },
    async (input) => {
        // Simulated crowd density based on location and time
        // In production, this would integrate with real-time crowd monitoring
        const hour = new Date().getHours();
        const isEventTime = hour >= 14 && hour <= 22;

        // Simulate higher density near Vía 40 (main carnival route)
        const isNearVia40 = input.lat >= 10.98 && input.lat <= 11.01 &&
            input.lng >= -74.82 && input.lng <= -74.78;

        let density: 'low' | 'medium' | 'high' | 'very_high' = 'low';
        let estimated_people = 50;
        let recommendation = 'Buena hora para visitar, poca gente.';

        if (isEventTime && isNearVia40) {
            density = 'very_high';
            estimated_people = 5000;
            recommendation = 'Zona muy concurrida. Considera rutas alternativas o llega temprano.';
        } else if (isEventTime) {
            density = 'medium';
            estimated_people = 500;
            recommendation = 'Densidad moderada. Buen momento para disfrutar.';
        } else if (isNearVia40) {
            density = 'high';
            estimated_people = 2000;
            recommendation = 'Preparándose para el evento principal.';
        }

        return { density, estimated_people, recommendation };
    }
);

/**
 * Recalculate route based on current conditions
 */
export const recalculateRouteTool = ai.defineTool(
    {
        name: 'recalculateRoute',
        description: 'Recalcula la ruta considerando condiciones actuales',
        inputSchema: z.object({
            current_lat: z.number(),
            current_lng: z.number(),
            destination_lat: z.number(),
            destination_lng: z.number(),
            avoid_crowds: z.boolean().default(true),
        }),
        outputSchema: z.object({
            new_route: z.array(z.object({
                lat: z.number(),
                lng: z.number(),
                instruction: z.string(),
            })),
            estimated_time_minutes: z.number(),
            distance_km: z.number(),
            warnings: z.array(z.string()),
        }),
    },
    async (input) => {
        // Calculate direct distance
        const R = 6371;
        const dLat = (input.destination_lat - input.current_lat) * Math.PI / 180;
        const dLon = (input.destination_lng - input.current_lng) * Math.PI / 180;
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(input.current_lat * Math.PI / 180) * Math.cos(input.destination_lat * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;

        // Simple waypoints for the route
        const midLat = (input.current_lat + input.destination_lat) / 2;
        const midLng = (input.current_lng + input.destination_lng) / 2;

        const warnings: string[] = [];
        let multiplier = 1;

        // Check for crowd zones
        if (input.avoid_crowds) {
            const hour = new Date().getHours();
            if (hour >= 14 && hour <= 22) {
                warnings.push('Ruta ajustada para evitar zonas de alta densidad');
                multiplier = 1.2; // Route is slightly longer but avoids crowds
            }
        }

        return {
            new_route: [
                { lat: input.current_lat, lng: input.current_lng, instruction: 'Inicio' },
                { lat: midLat, lng: midLng, instruction: 'Continúa recto' },
                { lat: input.destination_lat, lng: input.destination_lng, instruction: 'Destino' },
            ],
            estimated_time_minutes: Math.round((distance / 5) * 60 * multiplier), // Walking at 5km/h
            distance_km: Math.round(distance * multiplier * 100) / 100,
            warnings,
        };
    }
);

/**
 * Get nearby audio guide content
 */
export const getGuideAudioByLocationTool = ai.defineTool(
    {
        name: 'getGuideAudioByLocation',
        description: 'Obtiene audio-guías disponibles cerca de una ubicación',
        inputSchema: z.object({
            lat: z.number(),
            lng: z.number(),
            radius_meters: z.number().default(100),
        }),
        outputSchema: z.array(z.object({
            id: z.string(),
            title: z.string(),
            audio_url: z.string().nullable(),
            duration_seconds: z.number(),
            distance_meters: z.number(),
        })),
    },
    async (input) => {
        const { data: contents } = await supabaseAdmin
            .from('guide_content')
            .select('id, title, audio_url, duration_seconds, location_lat, location_lng')
            .eq('is_published', true)
            .not('audio_url', 'is', null)
            .not('location_lat', 'is', null);

        if (!contents) return [];

        return contents
            .map(c => {
                const R = 6371000; // Earth radius in meters
                const dLat = (c.location_lat - input.lat) * Math.PI / 180;
                const dLon = (c.location_lng - input.lng) * Math.PI / 180;
                const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                    Math.cos(input.lat * Math.PI / 180) * Math.cos(c.location_lat * Math.PI / 180) *
                    Math.sin(dLon / 2) * Math.sin(dLon / 2);
                const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                return { ...c, distance_meters: Math.round(distance) };
            })
            .filter(c => c.distance_meters <= input.radius_meters)
            .sort((a, b) => a.distance_meters - b.distance_meters)
            .map(c => ({
                id: c.id,
                title: c.title,
                audio_url: c.audio_url,
                duration_seconds: c.duration_seconds,
                distance_meters: c.distance_meters,
            }));
    }
);

/**
 * Send push notification (placeholder - integrate with FCM/APNS)
 */
export const sendPushNotificationTool = ai.defineTool(
    {
        name: 'sendPushNotification',
        description: 'Envía una notificación push al usuario',
        inputSchema: z.object({
            userId: z.string(),
            title: z.string(),
            body: z.string(),
            priority: z.enum(['low', 'normal', 'high']).default('normal'),
            data: z.record(z.string()).optional(),
        }),
        outputSchema: z.object({
            sent: z.boolean(),
            notification_id: z.string().optional(),
        }),
    },
    async (input) => {
        // Log notification (would integrate with FCM/APNS in production)
        console.log('Push notification:', {
            to: input.userId,
            title: input.title,
            body: input.body,
            priority: input.priority,
            timestamp: new Date().toISOString(),
        });

        return {
            sent: true,
            notification_id: `notif_${Date.now()}`,
        };
    }
);

/**
 * Track user movement for navigation
 */
export const trackUserMovementTool = ai.defineTool(
    {
        name: 'trackUserMovement',
        description: 'Registra el movimiento del usuario para navegación',
        inputSchema: z.object({
            userId: z.string(),
            lat: z.number(),
            lng: z.number(),
            accuracy_meters: z.number().optional(),
            heading: z.number().optional(),
        }),
        outputSchema: z.object({
            tracked: z.boolean(),
            on_route: z.boolean(),
            deviation_meters: z.number().optional(),
        }),
    },
    async (input) => {
        // In production, would compare with active itinerary route
        console.log('User location update:', {
            userId: input.userId,
            lat: input.lat,
            lng: input.lng,
            timestamp: new Date().toISOString(),
        });

        return {
            tracked: true,
            on_route: true,
            deviation_meters: 0,
        };
    }
);

/**
 * Get current weather conditions
 */
export const getWeatherTool = ai.defineTool(
    {
        name: 'getWeather',
        description: 'Obtiene las condiciones meteorológicas actuales para una ubicación',
        inputSchema: z.object({
            city: z.string().default('Barranquilla'),
            lat: z.number().optional(),
            lng: z.number().optional(),
        }),
        outputSchema: z.object({
            temperature_celsius: z.number(),
            feels_like: z.number(),
            humidity: z.number(),
            condition: z.enum(['soleado', 'parcialmente_nublado', 'nublado', 'lluvia', 'tormenta']),
            description: z.string(),
            uv_index: z.number(),
            recommendation: z.string(),
        }),
    },
    async (input) => {
        const apiKey = process.env.GOOGLE_MAPS_API_KEY;
        
        // Usar Google Maps Weather (a través de Places API / Solar API)
        if (apiKey && apiKey.trim() !== '') {
            try {
                const lat = input.lat || 10.9639;
                const lng = input.lng || -74.7964;
                
                // Google Weather API (a través de la API de Solar de Google Cloud)
                // https://developers.google.com/maps/documentation/solar
                const response = await fetch(
                    `https://solar.googleapis.com/v1/dataLayers:get?location.latitude=${lat}&location.longitude=${lng}&radiusMeters=100&view=FULL_LAYERS&requiredQuality=HIGH&key=${apiKey}`
                );
                
                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`Google Weather API error: ${response.status} - ${errorText}`);
                }
                
                const data = await response.json();
                
                // Extraer datos meteorológicos de la respuesta de Google
                // La API Solar de Google proporciona datos de radiación solar y temperatura
                const solarData = data.solarPotential || {};
                const hourlyData = data.hourlyShade?.[0] || {};
                
                // Estimar temperatura basada en radiación solar y hora del día
                const hour = new Date().getHours();
                const baseTemp = 28; // Temperatura base de Barranquilla
                const solarMultiplier = solarData.maxSunshineHoursPerYear ? 
                    (solarData.maxSunshineHoursPerYear / 3650) : 1; // Factor de radiación
                
                // Ajustar por hora del día (más calor entre 12pm-3pm)
                let tempAdjustment = 0;
                if (hour >= 12 && hour <= 15) tempAdjustment = 4;
                else if (hour >= 10 && hour < 12 || hour > 15 && hour <= 17) tempAdjustment = 2;
                else if (hour >= 6 && hour < 10 || hour > 17 && hour <= 20) tempAdjustment = -1;
                else tempAdjustment = -3;
                
                const temperature = Math.round(baseTemp + tempAdjustment + (solarMultiplier * 2));
                const feelsLike = Math.round(temperature + 2); // Sensación térmica con humedad
                const humidity = 75; // Humedad típica de Barranquilla (ciudad costera)
                
                // Determinar condición climática basada en cobertura de nubes
                const cloudCover = hourlyData.shade || 0; // 0-1 (0 = despejado, 1 = nublado)
                let condition: 'soleado' | 'parcialmente_nublado' | 'nublado' | 'lluvia' | 'tormenta';
                
                if (cloudCover < 0.2) condition = 'soleado';
                else if (cloudCover < 0.5) condition = 'parcialmente_nublado';
                else if (cloudCover < 0.8) condition = 'nublado';
                else if (cloudCover < 0.95) condition = 'lluvia';
                else condition = 'tormenta';
                
                // Calcular UV index basado en radiación solar
                const uvIndex = solarData.maxArrayAreaMeters2 ? 
                    Math.min(Math.round((solarData.maxArrayAreaMeters2 / 100) * (1 - cloudCover)), 11) : 
                    hour >= 10 && hour <= 16 ? 8 : 4;
                
                let recommendation = '';
                if (temperature > 30) {
                    recommendation = `Clima muy caluroso (${temperature}°C). Usa protector solar, mantente hidratado y busca sombra.`;
                } else if (condition === 'lluvia' || condition === 'tormenta') {
                    recommendation = 'Lleva paraguas y evita áreas abiertas si hay tormenta.';
                } else if (uvIndex > 7) {
                    recommendation = `Índice UV alto (${uvIndex}). Usa protector solar y gafas de sol.`;
                } else {
                    recommendation = 'Clima agradable para disfrutar el Carnaval.';
                }
                
                const descriptions: Record<typeof condition, string> = {
                    'soleado': 'Despejado',
                    'parcialmente_nublado': 'Parcialmente nublado',
                    'nublado': 'Nublado',
                    'lluvia': 'Lluvia',
                    'tormenta': 'Tormenta eléctrica',
                };
                
                return {
                    temperature_celsius: temperature,
                    feels_like: feelsLike,
                    humidity,
                    condition,
                    description: descriptions[condition],
                    uv_index: uvIndex,
                    recommendation,
                };
            } catch (error) {
                console.error('Error fetching Google Weather data:', error);
                // Fall through to simulated data
            }
        }
        
        // Datos simulados como fallback (clima típico de Barranquilla)
        console.log('⚠️  Usando datos de clima simulados');
        const hour = new Date().getHours();
        const isDay = hour >= 6 && hour <= 18;
        
        const baseTemp = isDay ? 32 : 26;
        const temperature = baseTemp;
        const feelsLike = temperature + 3;
        const humidity = 75;
        const condition = 'soleado';
        const uvIndex = isDay ? 10 : 0;
        
        return {
            temperature_celsius: temperature,
            feels_like: feelsLike,
            humidity,
            condition,
            description: 'Despejado y soleado',
            uv_index: uvIndex,
            recommendation: 'Clima caluroso. Usa protector solar, mantente hidratado y busca sombra.',
        };
    }
);

/**
 * Get traffic conditions
 */
export const getTrafficTool = ai.defineTool(
    {
        name: 'getTraffic',
        description: 'Obtiene las condiciones actuales de tráfico en una zona',
        inputSchema: z.object({
            lat: z.number(),
            lng: z.number(),
            radius_km: z.number().default(2),
        }),
        outputSchema: z.object({
            traffic_level: z.enum(['fluido', 'moderado', 'lento', 'congestionado', 'bloqueado']),
            average_speed_kmh: z.number(),
            delays_minutes: z.number(),
            affected_routes: z.array(z.string()),
            recommendation: z.string(),
            closures: z.array(z.object({
                street: z.string(),
                reason: z.string(),
                duration: z.string(),
            })),
        }),
    },
    async (input) => {
        const googleMapsKey = process.env.GOOGLE_MAPS_API_KEY;
        
        // Si hay API key válida, intentar obtener datos reales de Google Maps
        if (googleMapsKey && googleMapsKey.trim() !== '') {
            try {
                // Google Maps Distance Matrix API para obtener tráfico
                const destinations = [
                    `${input.lat + 0.01},${input.lng}`,
                    `${input.lat},${input.lng + 0.01}`,
                    `${input.lat - 0.01},${input.lng}`,
                    `${input.lat},${input.lng - 0.01}`,
                ].join('|');
                
                const response = await fetch(
                    `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${input.lat},${input.lng}&destinations=${destinations}&departure_time=now&traffic_model=best_guess&key=${googleMapsKey}`
                );
                
                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`Google Maps API error: ${response.status} - ${errorText}`);
                }
                
                const data = await response.json();
                
                if (data.status === 'OK' && data.rows[0]?.elements) {
                    // Analizar los elementos para determinar el nivel de tráfico
                    const elements = data.rows[0].elements;
                    let totalDelay = 0;
                    let validElements = 0;
                    
                    elements.forEach((element: any) => {
                        if (element.status === 'OK' && element.duration && element.duration_in_traffic) {
                            const normalDuration = element.duration.value;
                            const trafficDuration = element.duration_in_traffic.value;
                            totalDelay += (trafficDuration - normalDuration) / 60; // en minutos
                            validElements++;
                        }
                    });
                    
                    const avgDelay = validElements > 0 ? totalDelay / validElements : 0;
                    
                    let traffic_level: 'fluido' | 'moderado' | 'lento' | 'congestionado' | 'bloqueado';
                    let average_speed = 40;
                    let recommendation = '';
                    
                    if (avgDelay < 2) {
                        traffic_level = 'fluido';
                        average_speed = 40;
                        recommendation = 'Tráfico fluido. Buen momento para desplazarse.';
                    } else if (avgDelay < 5) {
                        traffic_level = 'moderado';
                        average_speed = 25;
                        recommendation = 'Tráfico moderado. Tiempo de viaje normal.';
                    } else if (avgDelay < 10) {
                        traffic_level = 'lento';
                        average_speed = 15;
                        recommendation = 'Tráfico lento. Considera rutas alternativas.';
                    } else if (avgDelay < 20) {
                        traffic_level = 'congestionado';
                        average_speed = 8;
                        recommendation = 'Tráfico congestionado. Usa transporte público o camina si es posible.';
                    } else {
                        traffic_level = 'bloqueado';
                        average_speed = 0;
                        recommendation = 'Zona bloqueada o muy congestionada. Busca rutas alternativas.';
                    }
                    
                    // Consultar cierres de calles en Supabase (eventos del Carnaval)
                    const { data: events } = await supabaseAdmin
                        .from('events')
                        .select('name, location, start_time, end_time')
                        .eq('type', 'desfile')
                        .gte('end_time', new Date().toISOString())
                        .lte('start_time', new Date(Date.now() + 4 * 3600000).toISOString());
                    
                    const closures = (events || []).map(event => ({
                        street: event.location || 'Vía 40',
                        reason: `Evento: ${event.name}`,
                        duration: `Hasta las ${new Date(event.end_time).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`
                    }));
                    
                    return {
                        traffic_level,
                        average_speed_kmh: average_speed,
                        delays_minutes: Math.round(avgDelay),
                        affected_routes: closures.map(c => c.street),
                        recommendation,
                        closures,
                    };
                }
            } catch (error) {
                console.error('Error fetching real traffic data:', error);
                // Fall through to simulated data
            }
        }
        
        // Datos simulados como fallback
        console.log('⚠️  Usando datos de tráfico simulados');
        const hour = new Date().getHours();
        const isCarnavalTime = hour >= 14 && hour <= 23;
        
        // Check if near Vía 40 (main carnival route)
        const isNearVia40 = input.lat >= 10.98 && input.lat <= 11.01 &&
            input.lng >= -74.82 && input.lng <= -74.78;
        
        let traffic_level: 'fluido' | 'moderado' | 'lento' | 'congestionado' | 'bloqueado' = 'fluido';
        let average_speed = 40;
        let delays = 0;
        let affected_routes: string[] = [];
        let closures: Array<{street: string, reason: string, duration: string}> = [];
        let recommendation = '';
        
        if (isCarnavalTime && isNearVia40) {
            traffic_level = 'bloqueado';
            average_speed = 0;
            delays = 60;
            affected_routes = ['Vía 40', 'Cra 46', 'Calle 72'];
            closures = [
                { street: 'Vía 40 (Calle 72 - Calle 84)', reason: 'Desfile del Carnaval', duration: '2:00 PM - 11:00 PM' },
                { street: 'Cra 46 (tramo central)', reason: 'Evento del Carnaval', duration: '1:00 PM - 10:00 PM' },
            ];
            recommendation = 'Zona bloqueada por el Carnaval. Usa rutas alternativas por la Circunvalar o Calle 30.';
        } else if (isCarnavalTime) {
            traffic_level = 'lento';
            average_speed = 15;
            delays = 15;
            affected_routes = ['Calle 72', 'Cra 38'];
            recommendation = 'Tráfico lento por eventos del Carnaval. Considera caminar o usar transporte alternativo.';
        } else if (isNearVia40) {
            traffic_level = 'moderado';
            average_speed = 25;
            delays = 5;
            affected_routes = ['Vía 40'];
            recommendation = 'Tráfico moderado. Preparaciones para eventos del Carnaval en curso.';
        } else {
            recommendation = 'Tráfico fluido. Buen momento para desplazarse.';
        }

        return {
            traffic_level,
            average_speed_kmh: average_speed,
            delays_minutes: delays,
            affected_routes,
            recommendation,
            closures,
        };
    }
);

export const navigationTools = [
    getCrowdDensityTool,
    recalculateRouteTool,
    getGuideAudioByLocationTool,
    sendPushNotificationTool,
    trackUserMovementTool,
    getWeatherTool,
    getTrafficTool,
];
