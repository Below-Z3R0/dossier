import path from "node:path";
import { type DocumentIssue, listDocuments } from "./documents";

export type CheckFailure = {
  file: string;
  error: string;
  message?: string;
  issues?: DocumentIssue[];
};

export type CheckedDocument = {
  file: string;
  title: string;
  items: number;
};

export type CheckReport = {
  total: number;
  valid: number;
  documents: CheckedDocument[];
  failures: CheckFailure[];
};

export async function checkDataDir(
  dataDir: string = path.join(process.cwd(), "data"),
): Promise<CheckReport> {
  const listed = await listDocuments(dataDir);
  const documents: CheckedDocument[] = [];
  const failures: CheckFailure[] = [];

  for (const entry of listed) {
    const file = `${entry.slug}.json`;
    if (entry.ok) {
      documents.push({
        file,
        title: entry.document.meta.title,
        items: entry.document.items.length,
      });
      continue;
    }
    failures.push({
      file,
      error: entry.error,
      message: entry.message,
      issues: entry.issues,
    });
  }

  return { total: listed.length, valid: documents.length, documents, failures };
}
