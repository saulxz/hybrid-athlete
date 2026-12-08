"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Droplets, Loader2 } from "lucide-react";

export function CleanButton({ lubeType }: { lubeType: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function registerClean() {
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/bike/clean", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lube_type: lubeType }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        throw new Error(
          payload?.error ?? "No se pudo registrar la limpieza.",
        );
      }

      setMessage("Limpieza y engrase registrados · km a cero.");
      router.refresh();
    } catch (cleanError) {
      setError(
        cleanError instanceof Error
          ? cleanError.message
          : "No se pudo registrar la limpieza.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={registerClean}
        disabled={loading}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : message ? (
          <Check className="size-4" />
        ) : (
          <Droplets className="size-4" />
        )}
        {loading
          ? "Registrando…"
          : message
            ? "Limpieza registrada"
            : "Registrar limpieza y engrase"}
      </button>

      {error ? (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs leading-5 text-rose-300"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="mt-2 text-xs text-lime-300">
          {message}
        </p>
      ) : null}
    </div>
  );
}
