"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { createBrowserSupabase } from "@/lib/supabase/client";

export function SignOutButton({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      await createBrowserSupabase().auth.signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      aria-label="Cerrar sesión"
      className={cn(
        "inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-200 disabled:opacity-50",
        compact ? "justify-center" : "",
        className,
      )}
    >
      <LogOut className="size-4" />
      {compact ? null : <span>{loading ? "Saliendo…" : "Cerrar sesión"}</span>}
    </button>
  );
}
