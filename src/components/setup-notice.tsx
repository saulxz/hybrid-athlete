import { Zap } from "lucide-react";

const ENV_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DEEPSEEK_API_KEY",
  "GEMINI_API_KEY (opcional)",
  "WEBHOOK_SECRET",
];

export function SetupNotice() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-white/[0.08] bg-zinc-900/50 p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-lime-400 text-zinc-950">
            <Zap className="size-5" strokeWidth={2.5} />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-zinc-100">
              Falta configurar Supabase
            </h1>
            <p className="text-sm text-zinc-400">
              La app necesita las variables de entorno para arrancar.
            </p>
          </div>
        </div>

        <ol className="mt-6 space-y-3 text-sm text-zinc-400">
          <li>
            1. Copia <code className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-200">.env.example</code>{" "}
            a <code className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-200">.env.local</code>.
          </li>
          <li>2. Crea el proyecto en Supabase y ejecuta la migración SQL.</li>
          <li>3. Rellena estas variables y reinicia el servidor:</li>
        </ol>

        <pre className="mt-4 overflow-x-auto rounded-xl border border-white/[0.06] bg-zinc-950/80 p-4 text-xs leading-6 text-lime-300/90">
          {ENV_VARS.join("\n")}
        </pre>

        <p className="mt-4 text-xs leading-5 text-zinc-500">
          Consulta README.md para el paso a paso completo (migración, usuario de
          acceso y Atajos de iOS).
        </p>
      </div>
    </main>
  );
}
