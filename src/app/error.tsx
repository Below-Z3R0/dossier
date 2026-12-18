"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[error] fallo crítico en la página:", error);
  }, [error]);

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-full max-w-2xl flex-col gap-4 px-6 py-16"
    >
      <h1 className="text-2xl font-semibold text-foreground">Algo salió mal</h1>
      <p className="text-muted-foreground">
        No se pudo cargar el documento. Probá de nuevo en unos segundos.
      </p>
      <button
        type="button"
        onClick={reset}
        className="w-fit rounded-md border border-border bg-card px-4 py-2 text-sm text-card-foreground hover:bg-hover"
      >
        Reintentar
      </button>
    </main>
  );
}
