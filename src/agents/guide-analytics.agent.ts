/**
 * Guide Analytics Agent
 * 
 * Provides insights and analytics for tour guides:
 * - Content performance analysis
 * - Trend identification
 * - Improvement suggestions
 */

import { ai, DEFAULT_MODEL } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    getContentAnalyticsTool,
    getGuideEarningsTool,
    getGuideProfileTool,
} from '../tools/index.js';

// Input schema
export const GuideAnalyticsInputSchema = z.object({
    guideId: z.string(),
    period: z.enum(['day', 'week', 'month', 'all']).default('month'),
    includeInsights: z.boolean().default(true),
});

// Output schema
export const GuideAnalyticsOutputSchema = z.object({
    overview: z.object({
        total_content: z.number(),
        total_views: z.number(),
        total_plays: z.number(),
        total_earnings: z.number(),
        period_earnings: z.number(),
        avg_completion_rate: z.number(),
    }),
    topContent: z.array(z.object({
        id: z.string(),
        title: z.string(),
        plays: z.number(),
        completion_rate: z.number(),
        earnings: z.number(),
    })),
    trends: z.object({
        views_trend: z.enum(['up', 'down', 'stable']),
        earnings_trend: z.enum(['up', 'down', 'stable']),
        best_performing_category: z.string(),
    }),
    insights: z.array(z.object({
        type: z.enum(['success', 'improvement', 'tip', 'trend']),
        message: z.string(),
        action: z.string().optional(),
    })),
});

// Define the guide analytics prompt
export const guideAnalyticsPrompt = ai.definePrompt(
    {
        name: 'guideAnalyticsPrompt',
        description: 'Generates insights and analytics for tour guides',
        model: DEFAULT_MODEL,
        input: {
            schema: z.object({
                guide: z.object({
                    id: z.string(),
                    name: z.string(),
                    specialties: z.array(z.string()).nullable(),
                    rating: z.number(),
                }),
                earnings: z.object({
                    total: z.number(),
                    period: z.number(),
                    donation_count: z.number(),
                    average_donation: z.number(),
                }),
                analytics: z.object({
                    total_views: z.number(),
                    total_plays: z.number(),
                    completion_rate: z.number(),
                    engagement_score: z.number(),
                    top_content: z.array(z.object({
                        content_id: z.string(),
                        title: z.string(),
                        plays: z.number(),
                        completion_rate: z.number(),
                    })),
                }),
                period: z.string(),
            }),
        },
        output: {
            schema: GuideAnalyticsOutputSchema,
        },
        tools: [
            getContentAnalyticsTool,
            getGuideEarningsTool,
            getGuideProfileTool,
        ],
    },
    async (input) => {
        return {
            messages: [
                {
                    role: 'system',
                    content: [{
                        text: `Eres un analista de contenido para guías turísticos en Atlas.

TU OBJETIVO:
1. Analizar el rendimiento del contenido del guía
2. Identificar tendencias y patrones
3. Generar insights accionables
4. Sugerir mejoras concretas

REGLAS:
- Basa tu análisis SOLO en los datos proporcionados
- Sé alentador pero realista
- Prioriza consejos prácticos para aumentar ingresos y vistas

TIPOS DE INSIGHTS:
- success: Logros y puntos fuertes (ej: "Tu contenido de música tiene 3x más engagement")
- improvement: Áreas de mejora (ej: "Los audios más cortos tienen mejor tasa de completado")
- tip: Consejos prácticos (ej: "Considera añadir más contenido sobre gastronomía")
- trend: Tendencias observadas (ej: "Las visitas aumentan los fines de semana")

Sé constructivo y motivador. Usa datos específicos para respaldar insights.` }],
                },
                {
                    role: 'user',
                    content: [{
                        text: `Analiza este guía:
Nombre: ${input.guide.name}
Rating: ${input.guide.rating}
Periodo: ${input.period}

Ganancias:
Total: $${input.earnings.total}
Promedio: $${input.earnings.average_donation}
Donaciones: ${input.earnings.donation_count}

MÉTRICAS:
- Vistas totales: ${input.analytics.total_views}
- Reproducciones: ${input.analytics.total_plays}
- Tasa de completado: ${input.analytics.completion_rate.toFixed(1)}%
- Score de engagement: ${input.analytics.engagement_score.toFixed(1)}

CONTENIDO TOP:
${input.analytics.top_content.map(c =>
                            `- "${c.title}": ${c.plays} plays, ${c.completion_rate.toFixed(1)}% completado`
                        ).join('\n')}

Genera un análisis completo con insights accionables.` }],
                },
            ],
        };
    }
);

export type GuideAnalyticsInput = z.infer<typeof GuideAnalyticsInputSchema>;
export type GuideAnalyticsOutput = z.infer<typeof GuideAnalyticsOutputSchema>;
