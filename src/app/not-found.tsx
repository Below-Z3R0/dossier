import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-full max-w-2xl flex-col gap-4 px-6 py-16"
    >
      <h1 className="text-3xl font-semibold text-foreground">404</h1>
      <p className="text-muted-foreground">
        El documento que buscás no existe.
      </p>
      <Link href="/" className="text-primary underline underline-offset-2">
        Volver al índice
      </Link>
    </main>
  );
}
