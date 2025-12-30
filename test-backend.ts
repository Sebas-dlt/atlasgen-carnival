
import fetch from 'node-fetch';

async function testBackend() {
    console.log('Testing Backend Endpoints...');
    const baseUrl = 'http://localhost:3400/api';

    try {
        // Test Recommendations
        console.log('\n1. Testing POST /recommendations...');
        const recResponse = await fetch(`${baseUrl}/recommendations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: 'test-user',
                lat: 10.9685,
                lng: -74.7813,
                timeOfDay: 'morning'
            })
        });

        if (recResponse.ok) {
            const data = await recResponse.json();
            console.log('✅ Recommendations Success:', JSON.stringify(data, null, 2).substring(0, 200) + '...');
        } else {
            console.error(`❌ Recommendations Failed: ${recResponse.status} ${recResponse.statusText}`);
            console.error(await recResponse.text());
        }

    } catch (error) {
        console.error('❌ Connection Error:', error);
    }
}

testBackend();
