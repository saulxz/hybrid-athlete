# Atajos de iOS → Apple Health/Watch

Guía para conectar **Apple Salud/Fitness** con la API de Hybrid Athlete usando la app **Atajos** (Shortcuts). Se crean dos atajos:

1. **Hybrid · Salud** (cada mañana / al despertar) → RHR, HRV y sueño → dispara el análisis IA.
2. **Hybrid · Entreno** (al terminar un entrenamiento en el Apple Watch) → guarda el entreno y suma km a la Greto.

> La API debe estar desplegada en **HTTPS**. Un iPhone no puede llamar a `localhost`. Vale cualquier dominio de Vercel/hosting o un túnel HTTPS.

**Producción actual:** `https://hybrid.labsxz.com`

**URL del webhook:** `https://hybrid.labsxz.com/api/webhooks/ingest`

El `WEBHOOK_SECRET` está en tu `.env.local`; cópialo de ahí al Atajo sin compartirlo.

---

## 0. Preparación

### 0.1. Secreto del webhook

En el servidor (`.env.local` o variables del hosting) define un `WEBHOOK_SECRET` largo. Puedes generarlo en PowerShell:

```powershell
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object {[char]$_})
```

En los atajos se envía como cabecera:

```text
Authorization: Bearer TU_WEBHOOK_SECRET
Content-Type: application/json
```

### 0.2. Permisos de Salud para Atajos

En el iPhone:

1. **Salud** → foto de perfil → **Privacidad y seguridad** → **Apps y servicios** → **Atajos**.
2. Activa la lectura de:
   - Frecuencia cardíaca en reposo
   - Variabilidad de la frecuencia cardíaca (HRV)
   - Análisis del sueño
   - Frecuencia cardíaca
   - Entrenamientos
   - Energía activa
   - Distancia

La primera ejecución del atajo pedirá permisos. Acepta todos los tipos necesarios.

### 0.3. Prueba rápida del endpoint (opcional)

Desde el ordenador:

```bash
curl -X POST https://hybrid.labsxz.com/api/webhooks/ingest \
  -H "Authorization: Bearer TU_WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"event":"morning_health","date":"2026-12-08","resting_hr":52,"hrv_ms":68,"sleep_hours":7.8}'
```

Respuesta esperada: `{"ok":true,"event":"morning_health","health":{...},"analysis":{...},"provider":"DeepSeek Flash · low"}`. Si el análisis falla (por ejemplo, falta `DEEPSEEK_API_KEY` o `GEMINI_API_KEY`), la salud se guarda igualmente y se devuelve `warning`.

---

## 1. Atajo «Hybrid · Salud»

Crea un atajo nuevo llamado **Hybrid · Salud** (Shortcuts → `+` → Renombrar).

### Bloque de acciones (en orden)

| # | Acción | Configuración exacta |
| --- | --- | --- |
| 1 | **Fecha actual** (Current Date) | Sin configuración. |
| 2 | **Formatear fecha** (Format Date) | Entrada: resultado del paso 1. Formato: **Personalizado** → `yyyy-MM-dd`. Guarda el resultado en la variable **Fecha**. |
| 3 | **Buscar muestras de salud** (Find Health Samples) | Tipo: **Frecuencia cardíaca en reposo**. Ordenar por: **Fecha de inicio**, más reciente primero. Límite: **1**. |
| 4 | **Obtener detalles de muestras de salud** (Get Details of Health Samples) | Entrada: resultado del paso 3. Detalle: **Valor**. |
| 5 | **Obtener números de entrada** (Get Numbers from Input) | Entrada: resultado del paso 4. Toma el **primer** número. Guarda en la variable **RHR**. |
| 6 | **Buscar muestras de salud** | Tipo: **Variabilidad de la frecuencia cardíaca**. Ordenar por **Fecha de inicio**, más reciente primero. Límite: **1**. |
| 7 | **Obtener detalles de muestras de salud** | Entrada: paso 6. Detalle: **Valor**. |
| 8 | **Obtener números de entrada** | Toma el primer número. Guarda en **HRV**. |
| 9 | **Buscar muestras de salud** | Tipo: **Análisis del sueño** (en algunas versiones aparece como **Sleep**). Condiciones: **Fecha de fin** *está en el último* **1 día**; **Valor** *no es* `Awake`; **Valor** *no es* `In Bed`. Sin límite. Si tienes varios dispositivos, añade **Origen** *es* `Apple Watch` para evitar duplicados. |
| 10 | **Obtener detalles de muestras de salud** (Get Details of Health Samples) | Entrada: resultado del paso 9. Detalle: **Duración** (Duration). |
| 11 | **Calcular estadísticas** (Calculate Statistics) | Entrada: resultado del paso 10 (lista de duraciones). Operación: **Suma**. Al hacer aritmética con una duración, Shortcuts la trata como **segundos**; el resultado son los segundos totales de sueño. |
| 12 | **Calcular** (Calculate) | `Resultado del paso 11 ÷ 3600`. |
| 13 | **Redondear número** (Round Number) | Modo: **Redondeo normal**, decimales: **1**. Guarda en **Sueño**. |
| 14 | **Obtener contenido de la URL** (Get Contents of URL) | Ver tabla de configuración de abajo. |

> **Nota sobre el sueño:** en iOS recientes las fases aparecen como `Asleep Core`, `Asleep Deep`, `Asleep REM`, etc. Al excluir `Awake` e `In Bed`, se suman todas las fases de sueño. Si tu iOS muestra únicamente el valor `Asleep`, cambia los dos filtros del paso 9 por **Valor es `Asleep`**. Si ves el doble de horas, estás sumando fuentes duplicadas: añade el filtro de origen o elimina una fuente en Salud.
>
> **Importante:** no uses **Obtener números de entrada** sobre una duración de sueño (puede devolver la hora `8` de `8:03:00`). Suma primero las duraciones con **Calcular estadísticas** y divide el total entre 3600; Shortcuts convierte la duración a segundos al operar con ella.

### Configuración de «Obtener contenido de la URL»

| Campo | Valor |
| --- | --- |
| URL | `https://hybrid.labsxz.com/api/webhooks/ingest` |
| Método | `POST` |
| Encabezado 1 | `Authorization` = `Bearer TU_WEBHOOK_SECRET` |
| Encabezado 2 | `Content-Type` = `application/json` |
| Cuerpo de la solicitud | **JSON** |

Añade estos campos al cuerpo JSON (las claves deben ser exactas):

| Clave | Valor (variable) | Tipo |
| --- | --- | --- |
| `event` | texto `morning_health` | Texto |
| `date` | variable **Fecha** (formato `yyyy-MM-dd`) | Texto |
| `resting_hr` | variable **RHR** | Número |
| `hrv_ms` | variable **HRV** | Número |
| `sleep_hours` | variable **Sueño** | Número |

> El servidor acepta números como texto (`"65"`), pero **no** acepta unidades (`"65 lpm"`) ni coma decimal (`"7,8"`). Por eso extraemos números puros con **Obtener números de entrada** y usamos el cuerpo JSON (serializa los números correctamente).

### Automatización (cada mañana)

1. App **Atajos** → pestaña **Automatización** → `+`.
2. Elige **Hora del día** → `07:30`, repetición **Diaria** (o usa **Sueño** → **Al despertar**).
3. Marca **Ejecutar inmediatamente** (Run Immediately).
4. Selecciona el atajo **Hybrid · Salud**.
5. En los ajustes de la automatización activa **Permitir ejecución con el dispositivo bloqueado**.

### Resultado esperado

- Nueva fila (o actualización) en `daily_health` para la fecha.
- `ai_analysis` relleno con el veredicto de la IA.
- En la app, la vista **Hoy** muestra el semáforo y el consejo.

Opcional: añade al final del atajo **Obtener valor del diccionario** (`analysis` → `headline`) y **Mostrar notificación** para ver el titular del coach al despertar.

---

## 2. Atajo «Hybrid · Entreno»

Crea un atajo llamado **Hybrid · Entreno**. Se ejecutará **al terminar un entrenamiento** en el Apple Watch (o manualmente desde el iPhone).

### Bloque de acciones (en orden)

| # | Acción | Configuración exacta |
| --- | --- | --- |
| 1 | **Esperar** (Wait) | `15` segundos. Da tiempo a que Health sincronice el entreno recién terminado. |
| 2 | **Buscar entrenamientos** (Find Workouts) | Tipo: **Ciclismo** (o **Cualquiera** si quieres registrar también fuerza). **Fecha de inicio** *está en el último* **1 día**. Ordenar por **Fecha de inicio**, más reciente primero. Límite: **1**. Guarda en **Entreno**. |
| 3 | **Obtener detalles de entrenamientos** (Get Details of Workouts) | Entrada: **Entreno**. Detalle: **Duración** → **Calcular ÷ 60** → **Redondear** a 0 decimales. Guarda en **DuracionMin**. La duración de HealthKit se trata como segundos al operar. |
| 4 | **Obtener detalles de entrenamientos** | Detalle: **Energía activa** (puede aparecer como *Active Calories* / *Calorías activas*) → **Obtener números de entrada** → primer número. Guarda en **Kcal**. |
| 5 | **Obtener detalles de entrenamientos** | Detalle: **Distancia** → **Convertir unidades** a **kilómetros** → **Obtener números de entrada** → primer número. Guarda en **DistanciaKm**. Si tu distancia ya está en km, omite la conversión. Si viene en metros, divide entre 1000. |
| 6 | **Obtener detalles de entrenamientos** | Detalle: **Fecha de inicio**. Guarda en **Inicio**. |
| 7 | **Obtener detalles de entrenamientos** | Detalle: **Fecha de fin**. Guarda en **Fin**. |
| 8 | **Buscar muestras de salud** | Tipo: **Frecuencia cardíaca**. Condición 1: **Fecha de inicio** *es posterior a* **Inicio**. Condición 2: **Fecha de inicio** *es anterior a* **Fin**. Sin límite. |
| 9 | **Calcular estadísticas** | Entrada: paso 8. Operación: **Promedio** → **Obtener números de entrada** → primer número. Guarda en **FCMedia**. |
| 10 | **Calcular estadísticas** | Entrada: paso 8. Operación: **Máximo** → **Obtener números de entrada** → primer número. Guarda en **FCMax**. |
| 11 | **Fecha actual** → **Formatear fecha** | Formato: **ISO 8601** (si no está, personalizado `yyyy-MM-dd'T'HH:mm:ssZZZZZ`). Guarda en **FechaISO**. |
| 12 | **Menú** (Choose from Menu) | Opciones: `Asfalto`, `Gravel`, `Rodillo`. En cada rama, un **Texto** con `road`, `gravel` o `indoor` respectivamente, guardado en **Terreno**. Si quieres cero preguntas, sustituye el menú por un **Texto** `road`. |
| 13 | **Obtener contenido de la URL** | Ver configuración de abajo. |

> La duración del workout en HealthKit está en **segundos**. La acción **Calcular** sobre una duración la trata como segundos, así que `÷ 60` da minutos. Comprueba con un entreno de 1 h (3600 s ≈ 60 min). Los nombres exactos de los detalles pueden variar ligeramente entre versiones de iOS.

### Zona 2 / Fuerza cardíaca

El atajo solo toma muestras de FC entre **Inicio** y **Fin** del entrenamiento, así que no contamina con el pulso del resto del día. Si el entreno no tiene muestras de FC (por ejemplo, rodillo sin banda), los pasos 9–10 pueden fallar. En ese caso envuelve esos pasos en **Si hay elementos** (sobre el paso 8) y deja `avg_hr`/`max_hr` vacíos o en `0`.

### Configuración de «Obtener contenido de la URL»

| Campo | Valor |
| --- | --- |
| URL | `https://hybrid.labsxz.com/api/webhooks/ingest` |
| Método | `POST` |
| Encabezado 1 | `Authorization` = `Bearer TU_WEBHOOK_SECRET` |
| Encabezado 2 | `Content-Type` = `application/json` |
| Cuerpo de la solicitud | **JSON** |

Campos del cuerpo JSON:

| Clave | Valor (variable) | Tipo |
| --- | --- | --- |
| `event` | texto `workout` | Texto |
| `type` | texto `cycling` (o `strength`) | Texto |
| `date` | variable **FechaISO** | Texto |
| `duration_min` | variable **DuracionMin** | Número |
| `active_kcal` | variable **Kcal** | Número |
| `distance_km` | variable **DistanciaKm** | Número |
| `elevation_m` | omitir o `null` | — |
| `avg_hr` | variable **FCMedia** | Número |
| `max_hr` | variable **FCMax** | Número |
| `terrain` | variable **Terreno** (`road`/`gravel`/`indoor`) | Texto |

> El desnivel no viene directamente en el entreno de HealthKit. Puedes omitir `elevation_m`; se guardará como `NULL`. La app no lo necesita para el mantenimiento.

### Automatización (al terminar el entreno)

1. **Atajos** → **Automatización** → `+`.
2. Elige **Apple Watch Workout**.
3. Marca **Finaliza** (Ends). Elige **Ciclismo** (o **Cualquier entrenamiento** si quieres registrar también fuerza; en ese caso ajusta `type` con un menú).
4. Marca **Ejecutar inmediatamente**.
5. Selecciona el atajo **Hybrid · Entreno**.
6. Activa **Permitir ejecución con el dispositivo bloqueado**.

> Requiere un Apple Watch emparejado. El iPhone debe estar cerca/conectado. Si el menú de terreno está presente, la automatización pedirá elegir terreno aunque uses *Ejecutar inmediatamente*; para evitarlo, usa el **Texto** `road` fijo.

### Resultado esperado

- Nueva fila en `workouts`.
- Si `type = cycling` y `distance_km > 0`: se suman los km a `total_km`, `km_since_lube` y `chain_km_total` en `bike_maintenance`.
- La vista **Ciclismo** muestra la salida, el volumen y la eficiencia; **Garaje** actualiza las barras.

---

## 3. Alternativa: cuerpo JSON como texto

Si tu versión de Shortcuts no envía bien los tipos con el cuerpo **JSON**, usa un **Texto** con el JSON y selecciónalo en **Cuerpo de la solicitud → Archivo**.

Plantilla de salud (las marcas `⟨…⟩` son variables insertadas como chips, no texto escrito):

```json
{
  "event": "morning_health",
  "date": "⟨Fecha⟩",
  "resting_hr": ⟨RHR⟩,
  "hrv_ms": ⟨HRV⟩,
  "sleep_hours": ⟨Sueño⟩
}
```

Plantilla de entreno:

```json
{
  "event": "workout",
  "type": "cycling",
  "date": "⟨FechaISO⟩",
  "duration_min": ⟨DuracionMin⟩,
  "active_kcal": ⟨Kcal⟩,
  "distance_km": ⟨DistanciaKm⟩,
  "elevation_m": null,
  "avg_hr": ⟨FCMedia⟩,
  "max_hr": ⟨FCMax⟩,
  "terrain": "⟨Terreno⟩"
}
```

Comprueba el texto generado con **Vista rápida** antes de enviarlo: los números deben usar **punto** decimal, no coma, y no deben incluir unidades.

---

## 4. Verificación en Supabase

```sql
-- Salud
select date, resting_hr, hrv_ms, sleep_hours, quad_soreness,
       readiness_status, ai_analysis
from public.daily_health
order by date desc
limit 5;

-- Entrenos
select date, type, source, duration_min, distance_km, avg_hr, max_hr, terrain
from public.workouts
order by date desc
limit 5;

-- Bici
select bike_name, total_km, km_since_lube, chain_km_total, last_cleaned_at
from public.bike_maintenance;
```

Desde la app: **Hoy** debe mostrar el semáforo y las métricas; **Ciclismo** la salida; **Garaje** los km acumulados.

---

## 5. Problemas frecuentes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `401 No autorizado` | Cabecera `Authorization` ausente/incorrecta o secreto distinto | Revisa `Bearer TU_WEBHOOK_SECRET` y que coincida exactamente con `WEBHOOK_SECRET` del servidor. |
| `JSON inválido` (400) | Unidades (`65 lpm`), coma decimal (`7,8`) o texto sin comillas | Extrae números puros con **Obtener números de entrada**; usa el cuerpo JSON. |
| `sleep_hours` sale el doble | Se suman fuentes duplicadas (iPhone + Watch + app externa) | Filtra por **Origen = Apple Watch** o elimina la fuente duplicada en Salud. |
| `sleep_hours` sale ~0,002 | Dividiste una cantidad en segundos como si fueran minutos | La duración al operar está en segundos: usa `÷ 3600`, no `÷ 60`. |
| `sleep_hours` sale ~400 | El total estaba en minutos, no en horas | Vuelve a dividir entre 60 (idealmente revisa que el paso 12 sea `÷ 3600` sobre segundos). |
| `sleep_hours` incluye tiempo despierto | Se están sumando muestras `Awake` o `In Bed` | Filtra `Valor no es Awake` y `Valor no es In Bed`. |
| La automatización registra el entreno anterior | Health aún no había sincronizado | Aumenta el **Esperar** a 20–30 s y verifica que el filtro Tipo sea Ciclismo. |
| `distance_km` incorrecta (×1000) | La distancia venía en metros | Usa **Convertir unidades** a km o divide entre 1000. |
| No se suma a la bici | `type` no es `cycling` o `distance_km` es 0/nulo | Revisa el JSON y que `distance_km > 0`. El rodillo con distancia 0 no suma. |
| Error de IA en la respuesta | Falta la clave (`DEEPSEEK_API_KEY` o `GEMINI_API_KEY`) o cuota agotada | La salud se guarda igualmente; corrige la clave/cuota y pulsa **Recalcular análisis IA**. |
| El atajo no conecta | URL HTTP/localhost o dominio caído | Usa la URL HTTPS pública del despliegue. |
| Quiero cambiar el secreto | Rotación | Cambia `WEBHOOK_SECRET` en el hosting y en los dos atajos. |

## 6. Seguridad

- No compartas los atajos: contienen el `WEBHOOK_SECRET` en la cabecera.
- Usa HTTPS y guarda los secretos solo en variables de entorno del servidor.
- Si el secreto se filtra, rótalo en el hosting y actualiza ambos atajos.
- El webhook usa `SUPABASE_SERVICE_ROLE_KEY`, por lo que nunca debe exponerse al cliente.
