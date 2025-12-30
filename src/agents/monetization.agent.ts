/**
 * Monetization Agent
 * 
 * Handles donation flows and payment suggestions:
 * - Suggest tips after audio guide completion
 * - Process payments
 * - Track earnings for guides
 */

import { ai, DEFAULT_MODEL } from '../config/genkit.config.js';
import { z } from 'zod';
import {
    processPaymentTool,
    getGuideEarningsTool,
    getUserWalletTool,
    sendDonationNotificationTool,
    getGuideProfileTool,
} from '../tools/index.js';

// Input schema
export const MonetizationInputSchema = z.object({
    action: z.enum(['suggest_tip', 'process_donation', 'get_earnings']),
    userId: z.string(),
    guideId: z.string().optional(),
    contentId: z.string().optional(),
    contentTitle: z.string().optional(),
    amount: z.number().optional(),
    listenDuration: z.number().optional(), // seconds listened
    totalDuration: z.number().optional(), // total content duration
});

// Output schema
export const MonetizationOutputSchema = z.object({
    success: z.boolean(),
    suggestion: z.object({
        show: z.boolean(),
        message: z.string(),
        suggestedAmounts: z.array(z.number()),
        guideName: z.string(),
        guideRating: z.number(),
    }).optional(),
    transaction: z.object({
        id: z.string(),
        amount: z.number(),
        status: z.enum(['completed', 'pending', 'failed']),
    }).optional(),
    earnings: z.object({
        total: z.number(),
        period: z.number(),
        donationCount: z.number(),
    }).optional(),
    error: z.string().optional(),
});

// Define the monetization prompt
export const monetizationPrompt = ai.definePrompt(
    {
        name: 'monetizationPrompt',
        description: 'Handles donation flows and tip suggestions',
        model: DEFAULT_MODEL,
        input: {
            schema: z.object({
                action: z.string(),
                context: z.object({
                    userId: z.string(),
                    guideId: z.string().optional(),
                    guideName: z.string().optional(),
                    guideRating: z.number().optional(),
                    contentTitle: z.string().optional(),
                    listenPercentage: z.number().optional(),
                    userBalance: z.number().optional(),
                }),
            }),
        },
        output: {
            schema: MonetizationOutputSchema,
        },
        tools: [
            processPaymentTool,
            getGuideEarningsTool,
            getUserWalletTool,
            sendDonationNotificationTool,
            getGuideProfileTool,
        ],
    },
    async (input) => {
        return {
            messages: [
                {
                    role: 'system',
                    content: [{
                        text: `Eres un estratega de monetización para creadores de contenido local.

TU OBJETIVO:
1. Identificar oportunidades de monetización premium
2. Sugerir precios dinámicos basados en demanda
3. Recomendar sponsors relevantes
4. Optimizar el portafolio de servicios del guía

REGLAS:
- Maximiza el valor para el guía sin alienar a los turistas
- Sugiere precios justos pero competitivos
- Prioriza oportunidades de alto margen` }],
                },
                {
                    role: 'user',
                    content: [{
                        text: `Acción: ${input.action}

Contexto:
- Usuario: ${input.context.userId}
${input.context.guideId ? `- Guía: ${input.context.guideName || input.context.guideId} (${input.context.guideRating || 'N/A'}⭐)` : ''}
${input.context.contentTitle ? `- Contenido: "${input.context.contentTitle}"` : ''}
${input.context.listenPercentage !== undefined ? `- Porcentaje escuchado: ${input.context.listenPercentage}%` : ''}
${input.context.userBalance !== undefined ? `- Balance disponible: $${input.context.userBalance.toLocaleString()} COP` : ''}

Procesa esta acción de monetización.` }],
                },
            ],
        };
    }
);

export type MonetizationInput = z.infer<typeof MonetizationInputSchema>;
export type MonetizationOutput = z.infer<typeof MonetizationOutputSchema>;
