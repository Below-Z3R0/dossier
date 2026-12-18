import path from "node:path";
import { FileDocumentRepository } from "@/infrastructure/fs/FileDocumentRepository";
import { createDocumentsService } from "./services/documents-service";

export const documentsService = createDocumentsService(
  new FileDocumentRepository(path.join(process.cwd(), "data")),
);

export { createDocumentsService };
