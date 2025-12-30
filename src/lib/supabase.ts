/**
 * Supabase Client
 * 
 * Shared client for all tools and agents
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
    throw new Error('Missing SUPABASE_URL environment variable');
}

if (!supabaseAnonKey) {
    throw new Error('Missing SUPABASE_ANON_KEY environment variable');
}

// Client for authenticated requests (uses anon key, respects RLS)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin client for server-side operations (bypasses RLS)
export const supabaseAdmin = supabaseServiceKey
    ? createClient(supabaseUrl, supabaseServiceKey)
    : supabase;

// Database types (based on existing schema)
export interface UserProfile {
    id: string;
    name: string;
    travel_style: 'relax' | 'balance' | 'aventura';
    group_size: number;
    has_children: boolean;
    energy_level: 'low' | 'medium' | 'high';
    interests?: string[];
    dietary_preferences?: Record<string, boolean>;
    budget_settings?: Record<string, unknown>;
    mobility_pace?: string;
    created_at: string;
    updated_at: string;
}

export interface Event {
    id: string;
    name: string;
    description: string;
    event_type: 'desfile' | 'concierto' | 'familiar' | 'nocturno' | 'cultural';
    date: string;
    start_time: string;
    end_time: string;
    location: string;
    location_lat?: number;
    location_lng?: number;
    intensity: 'relax' | 'balance' | 'aventura';
    is_active: boolean;
    created_at: string;
}

export interface Itinerary {
    id: string;
    user_id: string;
    title: string;
    description?: string;
    intensity: 'relax' | 'balance' | 'aventura';
    duration_days: number;
    ai_score: number;
    is_active: boolean;
    created_at: string;
}

export interface GuideContent {
    id: string;
    guide_id: string;
    title: string;
    description?: string;
    category: string;
    content_type: string;
    audio_url?: string;
    duration_seconds: number;
    location_lat?: number;
    location_lng?: number;
    location_name?: string;
    is_published: boolean;
    image_urls?: string[];
    created_at: string;
}

export interface TouristGuide {
    id: string;
    user_id: string;
    display_name: string;
    bio?: string;
    specialties?: string[];
    rating: number;
    total_earnings: number;
    created_at: string;
}
