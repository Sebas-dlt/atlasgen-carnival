import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 3400;

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/recommendations', async (req, res) => {
    console.log('Received recommendation request:', req.body);
    res.json({
        recommendations: [
            {
                id: 'test-1',
                type: 'event',
                title: 'Test Recommendation',
                description: 'This is a test',
                reason: 'Testing',
                priority: 'medium',
                action: 'view'
            }
        ]
    });
});

app.listen(PORT, () => {
    console.log(`✅ Test server running on http://localhost:${PORT}`);
});
