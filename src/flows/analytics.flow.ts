/**
 * Analytics Flow
 * 
 * Orchestrates the guide analytics agent
 */

import { ai } from '../config/genkit.config.js';
import {
    guideAnalyticsPrompt,
    GuideAnalyticsInputSchema,
    GuideAnalyticsOutputSchema,
} from '../agents/index.js';
import {
    getGuideProfileTool,
    getContentAnalyticsTool,
    getGuideEarningsTool,
} from '../tools/index.js';

/**
 * Get guide analytics with insights
 */
export const getGuideAnalyticsFlow = ai.defineFlow(
    {
        name: 'getGuideAnalytics',
        inputSchema: GuideAnalyticsInputSchema,
        outputSchema: GuideAnalyticsOutputSchema,
    },
    async (input) => {
        // 1. Get guide profile
        const profile = await getGuideProfileTool({ guideId: input.guideId });

        if (!profile) {
            throw new Error('Guide not found');
        }

        // 2. Get content analytics
        const analytics = await getContentAnalyticsTool({ guideId: input.guideId });

        // 3. Get earnings
        const earnings = await getGuideEarningsTool({
            guideId: input.guideId,
            period: input.period,
        });

        // 4. Generate insights if requested
        if (input.includeInsights) {
            const response = await guideAnalyticsPrompt({
                guide: {
                    id: profile.id,
                    name: profile.display_name,
                    specialties: profile.specialties,
                    rating: profile.rating,
                },
                analytics: {
                    total_views: analytics.total_views,
                    total_plays: analytics.total_plays,
                    completion_rate: analytics.completion_rate,
                    engagement_score: analytics.engagement_score,
                    top_content: analytics.top_performing,
                },
                earnings: {
                    total: earnings.total_earnings,
                    period: earnings.period_earnings,
                    donation_count: earnings.donation_count,
                    average_donation: earnings.average_donation,
                },
                period: input.period,
            });

            return response.output || getDefaultAnalytics(profile, analytics, earnings);
        }

        return getDefaultAnalytics(profile, analytics, earnings);
    }
);

function getDefaultAnalytics(
    profile: { content_count: number },
    analytics: { total_views: number; total_plays: number; completion_rate: number },
    earnings: { total_earnings: number; period_earnings: number }
) {
    return {
        overview: {
            total_content: profile.content_count,
            total_views: analytics.total_views,
            total_plays: analytics.total_plays,
            total_earnings: earnings.total_earnings,
            period_earnings: earnings.period_earnings,
            avg_completion_rate: analytics.completion_rate,
        },
        topContent: [],
        trends: {
            views_trend: 'stable' as const,
            earnings_trend: 'stable' as const,
            best_performing_category: 'music',
        },
        insights: [],
    };
}
