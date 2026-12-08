import { hasSupabaseEnv } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { LoginForm } from "./login-form";

export const metadata = { title: "Acceso" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const configured = hasSupabaseEnv();

  if (!configured) {
    return <SetupNotice />;
  }

  return <LoginForm />;
}
