export type ExtensionReadResult =
  | { ok: true; html: string }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "read_error"; detail: string };

export type ExtensionRepository = {
  readHtml(src: string): Promise<ExtensionReadResult>;
  exists(src: string): boolean;
};
