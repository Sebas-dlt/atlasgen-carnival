
import 'dotenv/config';

async function check() {
    const key = process.env.GOOGLE_GENAI_API_KEY || process.env.GEMINI_API_KEY;
    if (!key) {
        console.error('No API Key found in env vars (checked GOOGLE_GENAI_API_KEY and GEMINI_API_KEY)!');
        return;
    }
    console.log('Using Key:', key.slice(0, 4) + '...' + key.slice(-4));

    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;
    try {
        const res = await fetch(url);
        if (res.ok) {
            const data = await res.json();
            const models = (data as any).models || [];
            console.log('\nAvailable Models (v1beta):');
            models.forEach((m: any) => {
                if (m.name.includes('gemini')) console.log(`- ${m.name} (${m.supportedGenerationMethods?.join(',')})`);
            });
        } else {
            console.error('Failed to list models:', res.status, res.statusText);
            console.error(await res.text());
        }
    } catch (e) {
        console.error('Fetch error:', e);
    }
}
check();
