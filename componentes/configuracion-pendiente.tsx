export function ConfiguracionPendiente() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 py-16">
      <p className="font-serif text-3xl italic text-clay">Archivo familiar</p>
      <h1 className="mt-6 font-serif text-4xl leading-tight">Falta conectar Supabase</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        La aplicación está lista, pero este entorno todavía no tiene las claves. No se ha
        inventado ninguna.
      </p>
      <p className="mt-4 leading-relaxed">
        Copia <code className="rounded bg-paper-deep px-1.5 py-0.5">.env.example</code> a{" "}
        <code className="rounded bg-paper-deep px-1.5 py-0.5">.env.local</code> y rellena:
      </p>
      <ul className="mt-4 space-y-2 text-base">
        <li>
          <code>NEXT_PUBLIC_SUPABASE_URL</code>
        </li>
        <li>
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
        </li>
        <li>
          <code>SUPABASE_SERVICE_ROLE_KEY</code>
        </li>
      </ul>
      <p className="mt-6 leading-relaxed text-ink-soft">
        En Supabase hay que preparar el proyecto, cerrar el alta pública, el armario privado y
        el SQL de la fase 1. El README lo explica, y el SQL está en{" "}
        <code className="rounded bg-paper-deep px-1.5 py-0.5">
          supabase/migrations/20261201120000_fase_1_album.sql
        </code>
        .
      </p>
      <p className="mt-4 leading-relaxed text-ink-soft">
        Mientras esas claves no estén, no se puede entrar ni ver fotos. Esta pantalla es la
        espera, no un fallo.
      </p>
    </main>
  );
}
