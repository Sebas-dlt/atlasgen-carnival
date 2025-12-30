/**
 * Monetization Tools
 * 
 * Tools for handling donations, payments, and guide earnings
 */

import { ai } from '../config/genkit.config.js';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';

/**
 * Get guide earnings and statistics
 */
export const getGuideEarningsTool = ai.defineTool(
    {
        name: 'getGuideEarnings',
        description: 'Obtiene las ganancias y estadísticas de un guía',
        inputSchema: z.object({
            guideId: z.string().describe('ID del guía'),
            period: z.enum(['day', 'week', 'month', 'all']).default('month'),
        }),
        outputSchema: z.object({
            total_earnings: z.number(),
            period_earnings: z.number(),
            donation_count: z.number(),
            average_donation: z.number(),
            top_content: z.array(z.object({
                content_id: z.string(),
                title: z.string(),
                earnings: z.number(),
            })),
        }),
    },
    async (input) => {
        // Get guide info
        const { data: guide } = await supabaseAdmin
            .from('tourist_guides')
            .select('total_earnings')
            .eq('id', input.guideId)
            .single();

        // Get donations for period
        let query = supabaseAdmin
            .from('donations')
            .select('*')
            .eq('guide_id', input.guideId);

        const now = new Date();
        let startDate: Date;

        switch (input.period) {
            case 'day':
                startDate = new Date(now.setHours(0, 0, 0, 0));
                break;
            case 'week':
                startDate = new Date(now.setDate(now.getDate() - 7));
                break;
            case 'month':
                startDate = new Date(now.setMonth(now.getMonth() - 1));
                break;
            default:
                startDate = new Date(0);
        }

        query = query.gte('created_at', startDate.toISOString());

        const { data: donations } = await query;

        const period_earnings = donations?.reduce((sum, d) => sum + (d.amount || 0), 0) || 0;
        const donation_count = donations?.length || 0;

        return {
            total_earnings: guide?.total_earnings || 0,
            period_earnings,
            donation_count,
            average_donation: donation_count > 0 ? period_earnings / donation_count : 0,
            top_content: [], // Would aggregate by content in production
        };
    }
);

/**
 * Process a donation/payment
 */
export const processPaymentTool = ai.defineTool(
    {
        name: 'processPayment',
        description: 'Procesa un pago o donación a un guía',
        inputSchema: z.object({
            userId: z.string(),
            guideId: z.string(),
            amount: z.number().min(1),
            contentId: z.string().optional(),
            message: z.string().optional(),
        }),
        outputSchema: z.object({
            success: z.boolean(),
            transaction_id: z.string().optional(),
            error: z.string().optional(),
        }),
    },
    async (input) => {
        try {
            // Create donation record
            const { data: donation, error } = await supabaseAdmin
                .from('donations')
                .insert({
                    donor_id: input.userId,
                    guide_id: input.guideId,
                    content_id: input.contentId,
                    amount: input.amount,
                    message: input.message,
                    status: 'completed',
                })
                .select()
                .single();

            if (error) {
                return { success: false, error: error.message };
            }

            // Update guide total earnings
            await supabaseAdmin.rpc('increment_guide_earnings', {
                guide_id: input.guideId,
                amount: input.amount,
            });

            return {
                success: true,
                transaction_id: donation.id,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }
);

/**
 * Get user wallet/balance (placeholder)
 */
export const getUserWalletTool = ai.defineTool(
    {
        name: 'getUserWallet',
        description: 'Obtiene el balance de la billetera del usuario',
        inputSchema: z.object({
            userId: z.string(),
        }),
        outputSchema: z.object({
            balance: z.number(),
            currency: z.string(),
            pending_transactions: z.number(),
        }),
    },
    async (input) => {
        // Placeholder - would integrate with payment provider
        return {
            balance: 50000, // COP
            currency: 'COP',
            pending_transactions: 0,
        };
    }
);

/**
 * Send donation notification to guide
 */
export const sendDonationNotificationTool = ai.defineTool(
    {
        name: 'sendDonationNotification',
        description: 'Envía notificación de donación al guía',
        inputSchema: z.object({
            guideId: z.string(),
            donorName: z.string(),
            amount: z.number(),
            contentTitle: z.string().optional(),
        }),
        outputSchema: z.object({
            sent: z.boolean(),
        }),
    },
    async (input) => {
        const message = input.contentTitle
            ? `${input.donorName} te ha enviado $${input.amount.toLocaleString()} por "${input.contentTitle}"`
            : `${input.donorName} te ha enviado $${input.amount.toLocaleString()}`;

        console.log('Donation notification:', {
            guideId: input.guideId,
            message,
            timestamp: new Date().toISOString(),
        });

        return { sent: true };
    }
);

/**
 * Get content analytics for monetization insights
 */
export const getContentAnalyticsTool = ai.defineTool(
    {
        name: 'getContentAnalytics',
        description: 'Obtiene analytics de contenido para un guía',
        inputSchema: z.object({
            guideId: z.string(),
            contentId: z.string().optional(),
        }),
        outputSchema: z.object({
            total_views: z.number(),
            total_plays: z.number(),
            completion_rate: z.number(),
            engagement_score: z.number(),
            top_performing: z.array(z.object({
                content_id: z.string(),
                title: z.string(),
                plays: z.number(),
                completion_rate: z.number(),
            })),
        }),
    },
    async (input) => {
        // Get content stats
        let query = supabaseAdmin
            .from('content_stats')
            .select(`
        *,
        guide_content(id, title, guide_id)
      `);

        if (input.contentId) {
            query = query.eq('content_id', input.contentId);
        }

        const { data: stats } = await query;

        const guideStats = stats?.filter(s =>
            s.guide_content?.guide_id === input.guideId
        ) || [];

        const totals = guideStats.reduce((acc, s) => ({
            views: acc.views + (s.total_views || 0),
            plays: acc.plays + (s.total_plays || 0),
            completed: acc.completed + (s.total_completed || 0),
        }), { views: 0, plays: 0, completed: 0 });

        return {
            total_views: totals.views,
            total_plays: totals.plays,
            completion_rate: totals.plays > 0 ? (totals.completed / totals.plays) * 100 : 0,
            engagement_score: Math.min(100, (totals.plays / Math.max(1, totals.views)) * 100),
            top_performing: guideStats
                .sort((a, b) => (b.total_plays || 0) - (a.total_plays || 0))
                .slice(0, 5)
                .map(s => ({
                    content_id: s.content_id,
                    title: s.guide_content?.title || 'Unknown',
                    plays: s.total_plays || 0,
                    completion_rate: s.total_plays > 0
                        ? ((s.total_completed || 0) / s.total_plays) * 100
                        : 0,
                })),
        };
    }
);

export const monetizationTools = [
    getGuideEarningsTool,
    processPaymentTool,
    getUserWalletTool,
    sendDonationNotificationTool,
    getContentAnalyticsTool,
];
