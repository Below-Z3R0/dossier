export type RawReadResult =
  | { ok: true; raw: string }
  | { ok: false; error: "not_found" }
  | { ok: false; error: "read_error"; detail: string };

export type DocumentRepository = {
  listSlugs(): Promise<string[]>;
  readRaw(slug: string): Promise<RawReadResult>;
  exists(slug: string): boolean;
};
