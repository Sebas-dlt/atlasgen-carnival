/**
 * Agents Index
 * 
 * Export all agents for use in flows
 */

export {
    recommendationPrompt,
    RecommendationInputSchema,
    RecommendationOutputSchema,
    type RecommendationInput,
    type RecommendationOutput,
} from './recommendation.agent.js';

export {
    itineraryBuilderPrompt,
    ItineraryInputSchema,
    ItineraryOutputSchema,
    type ItineraryInput,
    type ItineraryOutput,
} from './itinerary-builder.agent.js';

export {
    navigationPrompt,
    NavigationInputSchema,
    NavigationOutputSchema,
    type NavigationInput,
    type NavigationOutput,
} from './navigation.agent.js';

export {
    semanticSearchPrompt,
    SemanticSearchInputSchema,
    SemanticSearchOutputSchema,
    type SemanticSearchInput,
    type SemanticSearchOutput,
} from './semantic-search.agent.js';

export {
    monetizationPrompt,
    MonetizationInputSchema,
    MonetizationOutputSchema,
    type MonetizationInput,
    type MonetizationOutput,
} from './monetization.agent.js';

export {
    guideAnalyticsPrompt,
    GuideAnalyticsInputSchema,
    GuideAnalyticsOutputSchema,
    type GuideAnalyticsInput,
    type GuideAnalyticsOutput,
} from './guide-analytics.agent.js';
