import path from "node:path";
import { FileDocumentRepository } from "@/infrastructure/fs/FileDocumentRepository";
import { FileExtensionRepository } from "@/infrastructure/fs/FileExtensionRepository";
import { createDocumentsService } from "./services/documents-service";
import { createExtensionsService } from "./services/extensions-service";

const extensionsService = createExtensionsService(
  new FileExtensionRepository(path.join(process.cwd(), "extensions")),
);

export const documentsService = createDocumentsService(
  new FileDocumentRepository(path.join(process.cwd(), "data")),
  { extensionExists: (src) => extensionsService.exists(src) },
);

export { createDocumentsService, extensionsService };
