/**
 * Atlas Genkit Backend
 * 
 * Main entry point for the Express server with Genkit flows
 */

import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';

// Import Genkit config (initializes plugins)
import './config/genkit.config.js';

// Import flows
import {
    generateRecommendationsFlow,
    buildItineraryFlow,
    saveItineraryFlow,
    semanticSearchFlow,
    getGuideAnalyticsFlow,
} from './flows/index.js';

// Import navigation and monetization tools for direct use
import {
    getCrowdDensityTool,
    recalculateRouteTool,
    getGuideAudioByLocationTool,
    processPaymentTool,
    getGuideEarningsTool,
} from './tools/index.js';

const app = express();
const PORT = process.env.PORT || 3400;

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req: Request, _res: Response, next: NextFunction) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    if (req.method === 'POST') {
        console.log('Request body:', JSON.stringify(req.body, null, 2));
    }
    next();
});

// Health check
app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Test endpoint without Genkit
app.post('/api/test-recommendations', async (req: Request, res: Response) => {
    console.log('✅ TEST endpoint hit!', req.body);
    res.json({
        recommendations: [
            {
                id: 'test-1',
                type: 'event',
                title: '🎭 Gran Desfile de Carnaval',
                description: 'El desfile principal en la Vía 40',
                reason: 'Evento principal del día',
                priority: 'urgent',
                action: 'Dirígete a la Vía 40',
                location: { lat: 10.9945, lng: -74.8025, name: 'Vía 40' }
            },
            {
                id: 'test-2',
                type: 'content',
                title: '🌡️ Clima: 32°C Soleado',
                description: 'Alta humedad (75%). Usa protector solar',
                reason: 'Información del clima actual',
                priority: 'high',
                action: 'Mantente hidratado'
            },
            {
                id: 'test-3',
                type: 'place',
                title: '🚗 Tráfico: Vía 40 Bloqueada',
                description: 'Usa rutas alternativas',
                reason: 'Cierres por el Carnaval',
                priority: 'medium',
                action: 'Planifica rutas alternas'
            }
        ],
        agentThinking: 'Atlas está funcionando correctamente',
        contextUsed: ['test-mode']
    });
});

/**
 * POST /api/recommendations
 * Generate personalized recommendations
 */
app.post('/api/recommendations', async (req: Request, res: Response) => {
    try {
        const { userId, lat, lng, timeOfDay, maxResults } = req.body;

        if (!userId || lat === undefined || lng === undefined) {
            res.status(400).json({ error: 'Missing required fields: userId, lat, lng' });
            return;
        }

        const result = await generateRecommendationsFlow({
            userId,
            location: { lat, lng },
            timeOfDay,
            maxResults: maxResults || 5,
        });

        res.json(result);
    } catch (error) {
        console.error('Error generating recommendations:', error);
        
        // Fallback con datos simulados si hay error de cuota
        if (error instanceof Error && (error.message.includes('quota') || error.message.includes('429'))) {
            console.log('⚠️  Cuota excedida, usando datos simulados');
            res.json({
                recommendations: [
                    {
                        id: 'fallback-1',
                        type: 'event',
                        title: '🎭 Gran Desfile de Carnaval',
                        description: 'El desfile principal del Carnaval de Barranquilla en la Vía 40',
                        reason: 'Evento principal del día, imperdible para la experiencia completa',
                        priority: 'urgent',
                        action: 'Dirígete a la Vía 40 antes de las 2:00 PM',
                        location: { lat: 10.9945, lng: -74.8025, name: 'Vía 40' }
                    },
                    {
                        id: 'fallback-2',
                        type: 'content',
                        title: '🌡️ Clima en Barranquilla',
                        description: 'Temperatura: 32°C, Sensación térmica: 35°C. Soleado con alta humedad (75%)',
                        reason: 'Mantente hidratado y usa protector solar',
                        priority: 'high',
                        action: 'Lleva agua y busca sombra cada hora'
                    },
                    {
                        id: 'fallback-3',
                        type: 'place',
                        title: '🚗 Estado del Tráfico',
                        description: 'Vía 40 bloqueada por el desfile. Usa rutas alternativas por la Circunvalar',
                        reason: 'Evitar congestión durante eventos del Carnaval',
                        priority: 'medium',
                        action: 'Planifica rutas alternas'
                    }
                ],
                context: {
                    crowdLevel: 'high',
                    timeContext: new Date().toLocaleTimeString('es-CO'),
                    mode: 'fallback'
                }
            });
            return;
        }
        
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

/**
 * POST /api/itinerary
 * Build an optimized itinerary
 */
app.post('/api/itinerary', async (req: Request, res: Response) => {
    try {
        const { userId, startDate, endDate, preferences } = req.body;

        if (!userId || !startDate || !endDate) {
            res.status(400).json({ error: 'Missing required fields: userId, startDate, endDate' });
            return;
        }

        const result = await buildItineraryFlow({
            userId,
            startDate,
            endDate,
            preferences: preferences || {
                intensity: 'balance',
                avoid_crowds: false,
                include_rest_periods: true,
            },
        });

        res.json(result);
    } catch (error) {
        console.error('Error building itinerary:', error);
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

/**
 * POST /api/itinerary/save
 * Save an itinerary
 */
app.post('/api/itinerary/save', async (req: Request, res: Response) => {
    try {
        const { userId, itinerary } = req.body;

        if (!userId || !itinerary) {
            res.status(400).json({ error: 'Missing required fields: userId, itinerary' });
            return;
        }

        const result = await saveItineraryFlow({ userId, itinerary });

        res.json(result);
    } catch (error) {
        console.error('Error saving itinerary:', error);
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

/**
 * POST /api/search
 * Semantic search for carnival content
 */
app.post('/api/search', async (req: Request, res: Response) => {
    try {
        const { query, userId, filters } = req.body;

        if (!query) {
            res.status(400).json({ error: 'Missing required field: query' });
            return;
        }

        const result = await semanticSearchFlow({
            query,
            userId,
            filters,
        });

        res.json(result);
    } catch (error) {
        console.error('Error searching:', error);
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

/**
 * POST /api/navigate
 * Real-time navigation assistance
 */
app.post('/api/navigate', async (req: Request, res: Response) => {
    try {
        const { userId, lat, lng, destinationLat, destinationLng, avoidCrowds } = req.body;

        if (!userId || lat === undefined || lng === undefined) {
            res.status(400).json({ error: 'Missing required fields: userId, lat, lng' });
            return;
        }

        // Get crowd info
        const crowdInfo = await getCrowdDensityTool({ lat, lng });

        // Get nearby audio guides
        const nearbyAudio = await getGuideAudioByLocationTool({
            lat,
            lng,
            radius_meters: 100,
        });

        // Calculate route if destination provided
        let route = null;
        if (destinationLat !== undefined && destinationLng !== undefined) {
            route = await recalculateRouteTool({
                current_lat: lat,
                current_lng: lng,
                destination_lat: destinationLat,
                destination_lng: destinationLng,
                avoid_crowds: avoidCrowds ?? true,
            });
        }

        res.json({
            status: route ? 'navigating' : 'idle',
            crowdInfo,
            nearbyAudioGuides: nearbyAudio,
            route,
        });
    } catch (error) {
        console.error('Error navigating:', error);
        
        // Fallback con datos simulados de navegación
        if (error instanceof Error && (error.message.includes('quota') || error.message.includes('429'))) {
            console.log('⚠️  Cuota excedida en navegación, usando datos simulados');
            const { lat, lng } = req.body;
            res.json({
                status: 'idle',
                crowdInfo: {
                    density: 'medium',
                    estimated_people: 500,
                    recommendation: 'Densidad moderada en la zona. Buen momento para visitar.'
                },
                nearbyAudioGuides: [],
                route: null,
                mode: 'fallback'
            });
            return;
        }
        
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

/**
 * POST /api/analytics
 * Get guide analytics
 */
app.post('/api/analytics', async (req: Request, res: Response) => {
    try {
        const { guideId, period, includeInsights } = req.body;

        if (!guideId) {
            res.status(400).json({ error: 'Missing required field: guideId' });
            return;
        }

        const result = await getGuideAnalyticsFlow({
            guideId,
            period: period || 'month',
            includeInsights: includeInsights ?? true,
        });

        res.json(result);
    } catch (error) {
        console.error('Error getting analytics:', error);
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

/**
 * POST /api/monetization/donate
 * Process a donation
 */
app.post('/api/monetization/donate', async (req: Request, res: Response) => {
    try {
        const { userId, guideId, amount, contentId, message } = req.body;

        if (!userId || !guideId || !amount) {
            res.status(400).json({ error: 'Missing required fields: userId, guideId, amount' });
            return;
        }

        const result = await processPaymentTool({
            userId,
            guideId,
            amount,
            contentId,
            message,
        });

        res.json(result);
    } catch (error) {
        console.error('Error processing donation:', error);
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

/**
 * GET /api/monetization/earnings/:guideId
 * Get guide earnings
 */
app.get('/api/monetization/earnings/:guideId', async (req: Request, res: Response) => {
    try {
        const { guideId } = req.params;
        const period = (req.query.period as 'day' | 'week' | 'month' | 'all') || 'month';

        const result = await getGuideEarningsTool({ guideId, period });

        res.json(result);
    } catch (error) {
        console.error('Error getting earnings:', error);
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════╗
║           Atlas Genkit Backend                           ║
╠══════════════════════════════════════════════════════════╣
║  Server running on http://localhost:${PORT}                  ║
║  Genkit UI: Run 'npm run genkit:dev' for developer UI    ║
╠══════════════════════════════════════════════════════════╣
║  Endpoints:                                              ║
║    POST /api/recommendations - Generate recommendations  ║
║    POST /api/itinerary       - Build itinerary           ║
║    POST /api/search          - Semantic search           ║
║    POST /api/navigate        - Navigation assistance     ║
║    POST /api/analytics       - Guide analytics           ║
║    POST /api/monetization/*  - Donation handling         ║
╚══════════════════════════════════════════════════════════╝
  `);
}).on('error', (err) => {
    console.error('❌ Server error:', err);
    process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

export default app;
