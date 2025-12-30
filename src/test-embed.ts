import 'dotenv/config';
import { ai, EMBEDDING_MODEL } from './config/genkit.config.js';

async function test() {
    const result = await ai.embed({
        embedder: EMBEDDING_MODEL,
        content: 'test',
    });
    console.log('Result type:', typeof result);
    console.log('Is Array:', Array.isArray(result));
    console.log('Keys:', Object.keys(result));
}

test().catch(console.error);
