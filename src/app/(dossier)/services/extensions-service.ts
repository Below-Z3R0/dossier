import type {
  ExtensionReadResult,
  ExtensionRepository,
} from "../ports/extension-repository";

const EXTENSION_SRC_PATTERN = /^[a-z0-9-]+$/;

export function createExtensionsService(repository: ExtensionRepository) {
  async function read(src: string): Promise<ExtensionReadResult> {
    if (!EXTENSION_SRC_PATTERN.test(src)) {
      return { ok: false, error: "not_found" };
    }
    return repository.readHtml(src);
  }

  function exists(src: string): boolean {
    if (!EXTENSION_SRC_PATTERN.test(src)) return false;
    return repository.exists(src);
  }

  return { read, exists };
}
