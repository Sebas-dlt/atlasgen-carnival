# Atlas Genkit Backend

Backend de Agentes Autónomos para Atlas Carnaval usando Firebase Genkit.

## Requisitos

- Node.js >= 20.0.0
- npm >= 10.0.0

## Instalación

```bash
npm install
```

## Configuración

1. Copiar `.env.example` a `.env`
2. Configurar las variables de entorno:
   - `SUPABASE_URL`: URL de tu proyecto Supabase
   - `SUPABASE_ANON_KEY`: Clave anónima de Supabase
   - `GOOGLE_GENAI_API_KEY`: API Key de Google AI (Gemini)

## Desarrollo

```bash
# Iniciar con Genkit Developer UI (recomendado para desarrollo)
npm run dev
```

Esto abrirá la UI de Genkit en `http://localhost:4000` y el servidor en `http://localhost:3400`.

## Agentes Disponibles

1. **RecommendationAgent**: Genera recomendaciones personalizadas
2. **ItineraryBuilderAgent**: Crea itinerarios optimizados
3. **NavigationAgent**: Guía en tiempo real
4. **SemanticSearchAgent**: Búsqueda RAG con embeddings
5. **MonetizationAgent**: Gestión de donaciones
6. **GuideAnalyticsAgent**: Analytics para guías

## API Endpoints

- `POST /api/recommendations` - Genera recomendaciones
- `POST /api/itinerary` - Construye itinerario
- `POST /api/search` - Búsqueda semántica
- `POST /api/navigate` - Navegación en tiempo real
- `POST /api/analytics` - Analytics para guías
- `POST /api/monetization` - Procesar donaciones

## Cambiar Modelo LLM

Para usar OpenAI en lugar de Gemini, modifica `.env`:

```env
# Comentar Gemini
# GOOGLE_GENAI_API_KEY=...

# Descomentar OpenAI
OPENAI_API_KEY=sk-...
```

Y actualiza `src/config/genkit.config.ts` para usar el modelo deseado.
