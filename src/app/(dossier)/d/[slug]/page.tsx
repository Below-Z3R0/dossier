import { notFound } from "next/navigation";
import { DocumentError } from "../../components/DocumentError";
import { DossierDocument } from "../../components/DossierDocument";
import { documentsService } from "../../composition";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!documentsService.has(slug)) notFound();

  const result = await documentsService.readDocument(slug);

  if (!result.ok) {
    if (result.error === "invalid_slug" || result.error === "not_found") {
      notFound();
    }
    return (
      <DocumentError
        slug={slug}
        error={result.error}
        message={result.message}
        issues={result.issues}
      />
    );
  }

  return <DossierDocument document={result.document} backHref="/" />;
}
