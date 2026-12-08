import { NextResponse } from "next/server";
import { runAnalysis } from "@/lib/analysis";
import { getErrorMessage } from "@/lib/env";
import { jsonError, requireApiUser } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  try {
    const { analysis } = await runAnalysis(auth.supabase);
    return NextResponse.json(analysis);
  } catch (error) {
    return jsonError(getErrorMessage(error), 500);
  }
}
