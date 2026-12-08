import { NextResponse } from "next/server";
import { todayISO } from "@/lib/dates";
import { getErrorMessage } from "@/lib/env";
import {
  asRecord,
  isIsoDate,
  jsonError,
  requireApiUser,
  toInteger,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("JSON inválido.", 400);
  }

  const body = asRecord(payload);
  const quadSoreness = toInteger(body?.quad_soreness ?? body?.value);

  if (
    quadSoreness === null ||
    quadSoreness < 1 ||
    quadSoreness > 5
  ) {
    return jsonError(
      "quad_soreness debe ser un entero entre 1 y 5.",
      400,
    );
  }

  const date = isIsoDate(body?.date) ? body.date : todayISO();

  try {
    const { data, error } = await auth.supabase
      .from("daily_health")
      .upsert(
        { date, quad_soreness: quadSoreness },
        { onConflict: "date" },
      )
      .select()
      .single();

    if (error) {
      return jsonError(error.message, 500);
    }

    return NextResponse.json({ ok: true, health: data });
  } catch (error) {
    return jsonError(getErrorMessage(error), 500);
  }
}
