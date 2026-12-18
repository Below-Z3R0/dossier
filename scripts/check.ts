import { documentsService } from "../src/app/(dossier)/composition";

const report = await documentsService.checkData();

if (report.total === 0) {
  console.log("No hay documentos en data/");
  process.exit(0);
}

for (const entry of report.documents) {
  console.log(`OK ${entry.file} — ${entry.title} (${entry.items} fichas)`);
}

for (const failure of report.failures) {
  const detail = failure.message ? `: ${failure.message}` : "";
  console.log(`ERROR ${failure.file} — ${failure.error}${detail}`);
  for (const issue of failure.issues ?? []) {
    console.log(`  - ${issue.path || "(raíz)"}: ${issue.message}`);
  }
}

console.log(`${report.valid} válido(s), ${report.failures.length} con error`);
process.exit(report.failures.length > 0 ? 1 : 0);
