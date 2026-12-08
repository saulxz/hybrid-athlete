import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { requireEnv } from "@/lib/env";
import type { AiAnalysis, ReadinessStatus } from "@/lib/types";

export type AiProvider = "deepseek" | "gemini";

export const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
export const DEEPSEEK_MODEL =
  process.env.DEEPSEEK_MODEL?.trim() || "deepseek-flash";
export const GEMINI_MODEL = "gemini-2.5-flash";

const DEEPSEEK_EFFORTS = ["none", "low", "high", "max"] as const;
type DeepSeekEffort = (typeof DEEPSEEK_EFFORTS)[number];

function resolveDeepSeekEffort(): DeepSeekEffort {
  const value = process.env.DEEPSEEK_REASONING_EFFORT?.trim().toLowerCase();
  return (DEEPSEEK_EFFORTS as readonly string[]).includes(value ?? "")
    ? (value as DeepSeekEffort)
    : "low";
}

export const DEEPSEEK_REASONING_EFFORT = resolveDeepSeekEffort();

export const COACH_SYSTEM_PROMPT = `Eres un fisiólogo del ejercicio y entrenador de rendimiento híbrido. Analizas los datos de un atleta masculino de 18 años, 62 kg, con predominio de fibras Tipo I, FTP inicial ~2.5 W/kg (objetivo a largo plazo 4.2-5.0 W/kg), que combina ciclismo en una Guerciotti Greto (carretera/gravel) con fuerza Full Body de bajo volumen (2 series efectivas por ejercicio).
Reglas fisiológicas obligatorias:
1. Zona 2 real: mantener pulso <155 lpm y cadencia 85-95 rpm.
2. Recuperación: si resting_hr sube >=5 lpm sobre su media de 7 días o HRV cae de forma brusca, marcar 'red' o 'yellow' y recomendar descanso o rodaje regenerativo muy suave.
3. Interferencia fuerza/bici: si hay una sesión de gimnasio <48h antes de una ruta de ciclismo o pesadez de cuádriceps >=3/5, indicar explícitamente dejar RIR 2 en tren inferior (Leg Press y SLDL) y eliminar cardio post-pesas.
4. Nutrición: no está en déficit calórico; priorizar recarga de glucógeno y sodio tras rutas >600 kcal activas.
Responde de forma directa, concreta y sin relleno.`;

export const ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    status: {
      type: Type.STRING,
      enum: ["green", "yellow", "red"],
      description:
        "Semáforo de readiness para hoy: green (entrenar normal), yellow (ajustar carga), red (descanso o regenerativo).",
    },
    headline: {
      type: Type.STRING,
      description:
        "Titular de una frase, máximo 90 caracteres, en español y sin relleno.",
    },
    cycling_advice: {
      type: Type.STRING,
      description:
        "Consejo concreto para la bici hoy (duración, zona, cadencia, intensidad). En español.",
    },
    gym_advice: {
      type: Type.STRING,
      description:
        "Consejo concreto para la sesión Full Body hoy, incluyendo RIR y qué eliminar si hay interferencia. En español.",
    },
    nutrition_note: {
      type: Type.STRING,
      description:
        "Nota breve de nutrición/hidratación para hoy, en español.",
    },
  },
  required: [
    "status",
    "headline",
    "cycling_advice",
    "gym_advice",
    "nutrition_note",
  ],
  propertyOrdering: [
    "status",
    "headline",
    "cycling_advice",
    "gym_advice",
    "nutrition_note",
  ],
};

const DEEPSEEK_OUTPUT_CONTRACT = `Devuelve exclusivamente un objeto JSON válido, sin markdown ni texto adicional, con esta forma exacta:
{
  "status": "green" | "yellow" | "red",
  "headline": "string",
  "cycling_advice": "string",
  "gym_advice": "string",
  "nutrition_note": "string"
}
Todos los textos deben estar en español, ser concretos y no contener relleno.`;

function isReadinessStatus(value: unknown): value is ReadinessStatus {
  return value === "green" || value === "yellow" || value === "red";
}

export function normalizeAnalysis(input: unknown): AiAnalysis {
  if (!input || typeof input !== "object") {
    throw new Error("La respuesta de la IA no es un objeto JSON válido.");
  }

  const record = input as Record<string, unknown>;

  if (!isReadinessStatus(record.status)) {
    throw new Error("La respuesta de la IA no contiene un status válido.");
  }

  const text = (key: string): string =>
    typeof record[key] === "string" ? (record[key] as string).trim() : "";

  return {
    status: record.status,
    headline: text("headline") || "Sin titular generado",
    cycling_advice: text("cycling_advice") || "Sin recomendación de bici.",
    gym_advice: text("gym_advice") || "Sin recomendación de fuerza.",
    nutrition_note: text("nutrition_note") || "Sin nota de nutrición.",
  };
}

export function getConfiguredAiProvider(): AiProvider | null {
  if (process.env.DEEPSEEK_API_KEY) return "deepseek";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return null;
}

export function getAiProviderLabel(): string {
  const provider = getConfiguredAiProvider();

  if (provider === "deepseek") {
    const modelLabel =
      DEEPSEEK_MODEL === "deepseek-v4-pro"
        ? "DeepSeek V4 Pro"
        : "DeepSeek Flash";
    return `${modelLabel} · ${DEEPSEEK_REASONING_EFFORT}`;
  }

  if (provider === "gemini") return "Gemini 2.5 Flash";
  return "IA";
}

interface DeepSeekChatResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

async function analyzeWithDeepSeek(context: string): Promise<AiAnalysis> {
  const apiKey = requireEnv("DEEPSEEK_API_KEY");

  const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        { role: "system", content: COACH_SYSTEM_PROMPT },
        {
          role: "user",
          content: `${context}\n\n${DEEPSEEK_OUTPUT_CONTRACT}`,
        },
      ],
      response_format: { type: "json_object" },
      reasoning_effort: DEEPSEEK_REASONING_EFFORT,
      stream: false,
    }),
    signal: AbortSignal.timeout(55_000),
  });

  const raw = await response.text();

  if (!response.ok) {
    throw new Error(
      `DeepSeek respondió ${response.status}: ${raw.slice(0, 300)}`,
    );
  }

  let payload: DeepSeekChatResponse;
  try {
    payload = JSON.parse(raw) as DeepSeekChatResponse;
  } catch {
    throw new Error("DeepSeek devolvió una respuesta no JSON.");
  }

  const content = payload.choices?.[0]?.message?.content;

  if (!content || !content.trim()) {
    throw new Error(
      "DeepSeek devolvió una respuesta vacía. Vuelve a intentar el análisis.",
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("DeepSeek devolvió un JSON inválido.");
  }

  return normalizeAnalysis(parsed);
}

async function analyzeWithGemini(context: string): Promise<AiAnalysis> {
  const ai = new GoogleGenAI({ apiKey: requireEnv("GEMINI_API_KEY") });

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: context,
    config: {
      systemInstruction: COACH_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: ANALYSIS_RESPONSE_SCHEMA,
      temperature: 0.35,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Gemini devolvió una respuesta vacía.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Gemini devolvió un JSON inválido.");
  }

  return normalizeAnalysis(parsed);
}

/**
 * Analiza el contexto del atleta con el proveedor configurado:
 * DeepSeek Flash (low) si hay DEEPSEEK_API_KEY; si no, Gemini 2.5 Flash.
 */
export async function analyzeTrainingContext(
  context: string,
): Promise<AiAnalysis> {
  const provider = getConfiguredAiProvider();

  if (provider === "deepseek") {
    return analyzeWithDeepSeek(context);
  }

  if (provider === "gemini") {
    return analyzeWithGemini(context);
  }

  throw new Error(
    "No hay proveedor de IA configurado. Define DEEPSEEK_API_KEY o GEMINI_API_KEY.",
  );
}
