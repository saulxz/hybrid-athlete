# Hybrid Athlete

PWA mobile-first (con dashboard ampliado en escritorio) para gestionar un plan de entrenamiento híbrido **ciclismo + fuerza**, la biometría de Apple Health/Watch y el mantenimiento de la **Guerciotti Greto**. Incluye análisis automático con **DeepSeek Flash** (`reasoning_effort: low`) y fallback a **Gemini 2.5 Flash**, con salida JSON estructurada.

**Producción:** https://hybrid.labsxz.com

## Vistas

| Ruta | Vista | Contenido |
| --- | --- | --- |
| `/` | Hoy | Semáforo de readiness, consejo del coach, RHR/HRV/Sueño con tendencia de 7 días, pesadez de cuádriceps, copia de contexto en Markdown |
| `/gym` | Gimnasio | Plantilla Full Body (2 series efectivas), RIR sugerido, registro kg/reps/RIR, temporizador 90/120 s |
| `/cycling` | Ciclismo | Volumen semanal, histórico, eficiencia aeróbica en Z2 y calculadora de hidratación/combustible |
| `/garage` | Garaje | Barras de mantenimiento de cadena/engrase, registro de limpieza y presiones de referencia |

## Stack

- **Next.js 16.5** (App Router, TypeScript, Turbopack) + React 19
- **Tailwind CSS v4** (tema oscuro) + **lucide-react**
- **Supabase** (PostgreSQL + Auth + RLS de usuario único)
- **DeepSeek API** con `deepseek-flash`, `reasoning_effort=low` y JSON mode
- **Gemini 2.5 Flash** (`@google/genai`) como fallback con `responseSchema`
- **PWA**: `manifest.json`, iconos y service worker básico
- **Cloudflare Workers** con `@opennextjs/cloudflare` y Wrangler

## Puesta en marcha

### 1. Requisitos

- Node.js 20.9 o superior (probado con Node 24)
- Un proyecto de Supabase
- Una API key de DeepSeek (recomendado) o de Google AI Studio (Gemini, fallback)

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com).
2. Abre **SQL Editor**, pega el contenido de [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) y ejecútalo. Crea las 4 tablas, activa RLS, los índices, la función de suma de km y la fila inicial de la Guerciotti Greto.
3. En **Authentication → Users**, crea tu usuario (email + contraseña, con email confirmado). RLS permite el acceso completo a cualquier usuario autenticado: esta app es de usuario único.
4. En **Project Settings → API** copia la URL, la `anon key` y la `service_role key`.

### 4. Variables de entorno

```powershell
Copy-Item .env.example .env.local
```

Rellena `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DEEPSEEK_API_KEY=
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_REASONING_EFFORT=low
GEMINI_API_KEY=
WEBHOOK_SECRET=
```

Genera un `WEBHOOK_SECRET` largo (por ejemplo, en PowerShell):

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object {[char]$_})
```

> `SUPABASE_SERVICE_ROLE_KEY`, `DEEPSEEK_API_KEY` y `GEMINI_API_KEY` son secretos de servidor. Nunca los expongas en el cliente ni los subas al repositorio.

### 5. Arrancar en local

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000), inicia sesión con el usuario de Supabase y entra en **Hoy**.

### 6. Conectar Apple Health / Watch

Sigue [`SHORTCUTS_SETUP.md`](SHORTCUTS_SETUP.md) para crear los dos atajos de iOS:

- **Hybrid · Salud** → envía RHR, HRV y sueño cada mañana y dispara el análisis IA.
- **Hybrid · Entreno** → se ejecuta al terminar un entrenamiento en el Apple Watch y suma los km a la bici.

Para que los Atajos puedan llamar a la API necesitas una URL **HTTPS** accesible desde el iPhone (Vercel, otro hosting o un túnel). `localhost` no es accesible desde el móvil.

## API

### `POST /api/webhooks/ingest`

Protegido con `Authorization: Bearer <WEBHOOK_SECRET>`. Dos eventos:

```bash
# Salud matinal: upsert en daily_health + análisis IA
curl -X POST https://hybrid.labsxz.com/api/webhooks/ingest \
  -H "Authorization: Bearer $WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"event":"morning_health","date":"2026-12-08","resting_hr":52,"hrv_ms":68,"sleep_hours":7.8}'

# Entreno: inserta el workout y suma km a la bici si es ciclismo
curl -X POST https://hybrid.labsxz.com/api/webhooks/ingest \
  -H "Authorization: Bearer $WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"event":"workout","type":"cycling","date":"2026-12-08T09:30:00+01:00","duration_min":105,"distance_km":42.5,"avg_hr":146,"max_hr":162,"active_kcal":620,"terrain":"road"}'
```

### `POST /api/ai/analyze`

Usa la sesión de Supabase (cookie). Consulta los últimos 14 días, llama al proveedor configurado (DeepSeek Flash por defecto; Gemini si no hay DeepSeek) y guarda el resultado en `daily_health.ai_analysis`. Devuelve el veredicto:

```json
{
  "status": "green",
  "headline": "Listo para una Z2 larga",
  "cycling_advice": "…",
  "gym_advice": "…",
  "nutrition_note": "…"
}
```

### Otras rutas (sesión de Supabase)

- `POST /api/health/quad` → `{ "quad_soreness": 3 }`
- `POST /api/strength/logs` → `{ "exercise_name": "Leg Press", "set_number": 1, "weight_kg": 80, "reps": 10, "rir": 2 }`
- `POST /api/bike/clean` → resetea `km_since_lube` y actualiza `last_cleaned_at`

## Reglas de negocio implementadas

- **Readiness:** `green` / `yellow` / `red` según el análisis de IA y la pesadez manual.
- **Zona 2 real:** menos de 155 lpm y cadencia 85–95 rpm (contexto del system prompt).
- **Interferencia fuerza/bici:** con cuádriceps ≥ 3/5 o consejo de la IA con RIR 2, Leg Press y SLDL se sugieren a RIR 2 y se recuerda eliminar el cardio post-pesas.
- **Engrase:** aviso amarillo desde 120 km; rojo a 150 km si hubo gravel o 250 km solo asfalto. `km_since_lube` se resetea al registrar limpieza.
- **Cadena:** aviso desde 1.500 km y revisión vencida a 2.000 km. El engrase no reinicia `chain_km_total`.
- **Eficiencia aeróbica:** velocidad media ÷ pulso medio en salidas con `avg_hr < 155`.
- **Hidratación:** líquidos 400–1.000 ml/h según temperatura; carbohidratos 60–80 g/h; sodio 400–900 mg/h.

## PWA

- `public/manifest.json` con iconos 192/512 y atajos a Gimnasio/Ciclismo.
- `public/sw.js` cachea solo estáticos (nunca HTML autenticado ni `/api`).
- El service worker se registra únicamente en producción.
- En iOS: Safari → Compartir → **Añadir a pantalla de inicio**. Requiere HTTPS.

## Verificación

```bash
npx tsc --noEmit
npm run build
npx opennextjs-cloudflare build
```

## Despliegue en Cloudflare Workers

La app usa `@opennextjs/cloudflare` (compatible con Next.js 16.5) y Wrangler. El Worker se llama `hybrid-athlete`.

1. Autentica Wrangler:

```bash
npx wrangler login
```

2. Configura los secretos del Worker (producción). Repite para cada variable de `.env.local`:

```bash
npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put DEEPSEEK_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put WEBHOOK_SECRET
```

`DEEPSEEK_MODEL`, `DEEPSEEK_REASONING_EFFORT` y el resto de variables no secretas también deben existir en el entorno del Worker o en el build.

3. Prueba en el runtime de Workers o despliega:

```bash
npm run preview   # workerd local
npm run deploy    # build OpenNext + wrangler deploy
```

4. Dominio: añade tus hostnames en `wrangler.jsonc` con `routes` y `custom_domain: true`, o desde **Cloudflare → Workers & Pages → hybrid-athlete → Settings → Domains & Routes**. La zona debe estar en tu cuenta de Cloudflare.

5. La app está desplegada en `https://hybrid.labsxz.com`; actualiza la URL de los Atajos de iOS a ese dominio y ejecuta la migración SQL en el Supabase de producción.

> Si usas **Workers Builds** conectado al repo privado, define las variables de build (incluidas las `NEXT_PUBLIC_*`) en Cloudflare. Comando de build: `npx opennextjs-cloudflare build`; comando de deploy: `npx wrangler deploy`.
>
> OpenNext avisa de que Windows no es su plataforma óptima (recomienda WSL), aunque este proyecto compila y despliega correctamente desde Windows.

## Estructura

```text
src/
  app/
    (app)/            # Rutas protegidas: Hoy, Gimnasio, Ciclismo, Garaje
    api/              # webhooks, IA y mutaciones
    login/            # Acceso con Supabase Auth
  components/         # UI compartida y componentes de cada vista
  lib/                # tipos, Supabase, IA, consultas, utilidades
  proxy.ts            # Refresh de sesión + protección de rutas (Next 16)
public/               # manifest, service worker e iconos PWA
supabase/migrations/  # Esquema SQL + RLS
```

## Notas de diseño

- Las métricas de `daily_health` aceptan `null` para permitir sincronizaciones parciales (por ejemplo, solo HRV).
- Las fechas "de hoy" se calculan en `Europe/Madrid`; el webhook respeta la fecha enviada por el Atajo.
- La app asume **una sola bici** y **un solo usuario**; el `service_role` solo se usa en el webhook.
- **Proveedor de IA:** si `DEEPSEEK_API_KEY` está definida se usa `deepseek-flash` con `reasoning_effort=low`; si no, Gemini 2.5 Flash. El webhook devuelve además el campo `provider` con el motor usado.
- `getTodayData()`, `getGymData()`, `getCyclingData()` y `getGarageData()` centralizan las consultas para que las vistas no dupliquen lógica.
