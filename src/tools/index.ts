/**
 * Tools Index
 * 
 * Export all tools for use in agents
 */

export { userTools, getUserPreferencesTool, getUserItineraryTool, saveItineraryTool } from './user-tools.js';
export { eventTools, getNearbyEventsTool, getAvailableEventsTool, checkEventAvailabilityTool, estimateTravelTimeTool } from './event-tools.js';
export { contentTools, searchGuideContentTool, getGuideContentByIdTool, getGuideContentByLocationTool, getGuideProfileTool, trackSearchAnalyticsTool } from './content-tools.js';
export { navigationTools, getCrowdDensityTool, recalculateRouteTool, getGuideAudioByLocationTool, sendPushNotificationTool, trackUserMovementTool, getWeatherTool, getTrafficTool } from './navigation-tools.js';
export { monetizationTools, getGuideEarningsTool, processPaymentTool, getUserWalletTool, sendDonationNotificationTool, getContentAnalyticsTool } from './monetization-tools.js';

// All tools combined
import { userTools } from './user-tools.js';
import { eventTools } from './event-tools.js';
import { contentTools } from './content-tools.js';
import { navigationTools } from './navigation-tools.js';
import { monetizationTools } from './monetization-tools.js';

export const allTools = [
    ...userTools,
    ...eventTools,
    ...contentTools,
    ...navigationTools,
    ...monetizationTools,
];
