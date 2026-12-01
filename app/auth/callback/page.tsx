"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseConfigurado } from "@/lib/env";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

const TIPOS = new Set<EmailOtpType>(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

export default function CallbackPage() {
  const router = useRouter();
  const [mensaje, setMensaje] = useState("Abriendo el archivo…");

  useEffect(() => {
    if (!supabaseConfigurado()) {
      router.replace("/entrar");
      return;
    }

    let cancelado = false;
    const supabase = crearClienteNavegador();

    async function confirmar() {
      const url = new URL(window.location.href);
      const codigo = url.searchParams.get("code");
      const tokenHash = url.searchParams.get("token_hash");
      const tipo = url.searchParams.get("type");

      if (url.searchParams.get("error")) {
        router.replace("/entrar?aviso=enlace");
        return;
      }

      if (codigo) {
        const { error } = await supabase.auth.exchangeCodeForSession(codigo);
        if (!error) {
          router.replace("/");
          return;
        }
      }

      if (tokenHash && tipo && TIPOS.has(tipo as EmailOtpType)) {
        const { error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: tipo as EmailOtpType,
        });
        if (!error) {
          router.replace("/");
          return;
        }
      }

      const { data } = await supabase.auth.getSession();
      if (data.session) {
        router.replace("/");
        return;
      }

      if (!cancelado) {
        setMensaje("Ese enlace ya no sirve.");
        router.replace("/entrar?aviso=enlace");
      }
    }

    const espera = window.setTimeout(() => {
      void confirmar();
    }, 80);

    return () => {
      cancelado = true;
      window.clearTimeout(espera);
    };
  }, [router]);

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-6">
      <p className="text-lg text-ink-soft">{mensaje}</p>
    </main>
  );
}
