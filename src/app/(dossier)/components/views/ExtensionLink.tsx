import type { ExtensionLinkProps } from "../../types";

export function ExtensionLink({ extension, label }: ExtensionLinkProps) {
  return (
    <a
      href={`/e/${extension.src}.html`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sm text-primary underline underline-offset-2"
    >
      {label ?? `Anexo: ${extension.title}`}
    </a>
  );
}
