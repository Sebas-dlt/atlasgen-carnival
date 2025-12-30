# Configuración de API Keys para Datos en Tiempo Real

Para que el sistema obtenga datos reales de clima y tráfico, necesitas configurar las siguientes API keys:

## 1. OpenWeatherMap API (Clima en Tiempo Real)

### Obtener API Key GRATIS:
1. Ve a: https://openweathermap.org/api
2. Click en "Sign Up" (crear cuenta)
3. Confirma tu email
4. Ve a: https://home.openweathermap.org/api_keys
5. Copia tu API key (aparece como "Key")

### Agregar al proyecto:
Abre el archivo `.env` y agrega:
```
OPENWEATHER_API_KEY=tu_api_key_aqui
```

**Plan gratuito incluye:**
- 1,000 llamadas por día
- Datos actuales de clima
- Temperatura, humedad, condiciones
- Índice UV

## 2. Google Maps API (Tráfico en Tiempo Real)

### Obtener API Key:
1. Ve a: https://console.cloud.google.com
2. Crea un proyecto nuevo o selecciona uno existente
3. Ve a "APIs & Services" > "Credentials"
4. Click "Create Credentials" > "API Key"
5. Habilita "Distance Matrix API" y "Maps JavaScript API"

### Agregar al proyecto:
Abre el archivo `.env` y agrega:
```
GOOGLE_MAPS_API_KEY=tu_api_key_aqui
```

**Nota:** Google Maps tiene $200 USD de crédito gratis cada mes.

## 3. Verificar Configuración

Una vez agregadas las keys, reinicia el servidor:
```bash
npm run dev
```

El sistema detectará automáticamente las API keys y usará:
- ✅ **Datos reales** si las keys están configuradas
- ⚠️ **Datos simulados** si no hay keys (fallback)

## Arquitectura del Sistema

```
Frontend (atlasgen-carnival-v1)
    ↓
Backend (atlas-genkit-backend)
    ↓
┌─────────────────────────────────────┐
│  Herramientas con Datos Reales:    │
│                                     │
│  1. getWeatherTool                  │
│     → OpenWeatherMap API            │
│     → Temperatura, humedad, UV      │
│                                     │
│  2. getTrafficTool                  │
│     → Google Maps Distance Matrix   │
│     → Tráfico en tiempo real        │
│     → Supabase (cierres de calles)  │
│                                     │
│  3. getNearbyEventsTool             │
│     → Supabase Database             │
│     → Eventos del Carnaval          │
│                                     │
└─────────────────────────────────────┘
    ↓
Gemini 2.5 Flash
    ↓
Recomendaciones Personalizadas
