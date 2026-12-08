import { NextResponse } from "next/server";
import { getErrorMessage } from "@/lib/env";
import {
  asRecord,
  jsonError,
  requireApiUser,
  toText,
} from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const payload = await request.json().catch(() => null);
  const body = asRecord(payload);

  try {
    const { data: bikeRow, error: readError } = await auth.supabase
      .from("bike_maintenance")
      .select("id")
      .limit(1)
      .maybeSingle();

    if (readError) {
      return jsonError(readError.message, 500);
    }
    if (!bikeRow) {
      return jsonError("No hay ninguna bici registrada.", 404);
    }

    const update: Record<string, unknown> = {
      km_since_lube: 0,
      last_cleaned_at: new Date().toISOString(),
    };

    const lubeType = toText(body?.lube_type, 120);
    if (lubeType) update.lube_type = lubeType;

    const { data: bike, error } = await auth.supabase
      .from("bike_maintenance")
      .update(update)
      .eq("id", bikeRow.id)
      .select()
      .single();

    if (error) {
      return jsonError(error.message, 500);
    }

    return NextResponse.json({ ok: true, bike });
  } catch (error) {
    return jsonError(getErrorMessage(error), 500);
  }
}
