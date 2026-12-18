# lib

## Qué es y por qué existe

Módulo de acceso a los documentos de `data/` y de validación por lotes: `documents.ts` lee un
archivo o lista el directorio con `fs` y devuelve uniones discriminadas (`readDocument`,
`listDocuments`), y `check.ts` recorre todos los `.json` con esa misma lógica y arma un reporte
(`checkDataDir`). Existe para que el acceso a disco y el contrato de errores vivan en un solo lugar:
lo consumen las páginas de `src/app/`, el CLI `scripts/check.ts` y los tests, sin duplicar la
validación de Zod de `src/dossier/schema.ts`.

## Qué NO hace

- No define el esquema `dossier.v1` ni sus reglas: eso es de `src/dossier/schema.ts`, que este
  módulo invoca con `documentSchema.safeParse`.
- No renderiza ni formatea salida: `checkDataDir` no imprime, no colorea y no llama a
  `process.exit`; eso hace `scripts/check.ts`.
- No importa nada de Next ni de React; no usa base de datos, red ni estado global.
- No escribe ni borra archivos; solo lee `data/` (o el `dataDir` que se le pase).
- No limpia el BOM UTF-8: un archivo con BOM devuelve `invalid_json`.

## Features

### `readDocument(slug, dataDir?)`

- **Entrada:** slug (`string`) y `dataDir` opcional (por defecto `path.join(process.cwd(), "data")`).
- **Salida:** `{ ok: true, document }` o `{ ok: false, error, message?, issues? }` con
  `error: "invalid_slug" | "not_found" | "invalid_json" | "invalid_document" | "read_error"`.
- **Errores:** `invalid_slug` si no cumple `/^[a-z0-9-]+$/` (se chequea antes de tocar disco),
  `not_found` para `ENOENT`/`EISDIR`/`ENOTDIR`, `read_error` para otro fallo de lectura,
  `invalid_json` si `JSON.parse` falla, `invalid_document` con `issues` (`path` + `message`) si Zod
  rechaza el documento.

### `listDocuments(dataDir?)`

- **Entrada:** `dataDir` opcional.
- **Salida:** `ListedDocument[]` ordenado por slug (`localeCompare`), con una entrada por cada
  `.json` regular del directorio; los nombres que no cumplen el patrón salen como
  `{ ok: false, error: "invalid_slug", message }` en vez de desaparecer, y las entradas que fallan
  propagan `message` e `issues`.
- **Errores:** un directorio inexistente devuelve `[]`; cualquier otro error de `readdir` se
  re-lanza.

### `checkDataDir(dataDir?)`

- **Entrada:** `dataDir` opcional.
- **Salida:** `CheckReport` con `total`, `valid`, `documents` (`{ file, title, items }` de cada
  válido) y `failures` (`{ file, error, message?, issues? }` con `file` como `<slug>.json`).
- **Errores:** no lanza por documentos inválidos: cada falla queda en `failures` y no corta el
  resto. Un directorio inexistente o vacío da `total: 0`, `valid: 0`, `failures: []`.

### `scripts/check.ts` (consumidor CLI)

- Imprime `OK <archivo> — <título> (N fichas)` por válido, `ERROR <archivo> — <error>: <mensaje>` y
  una línea `  - <path || "(raíz)">: <mensaje>` por issue, más el resumen
  `N válido(s), M con error`; si no hay documentos imprime «No hay documentos en data/».
- Sale con `process.exit(1)` si hay fallas y `0` si no; sin colores ni dependencias.

## Cómo lo consume otro módulo

```ts
import { readDocument, listDocuments } from "@/lib/documents";
import { checkDataDir } from "@/lib/check";

const result = await readDocument("dossier-demo");
if (!result.ok && result.error === "invalid_document") {
  console.log(result.issues);
}

const listed = await listDocuments();
const report = await checkDataDir();
```

- `src/app/page.tsx` y `src/app/d/[slug]/page.tsx` usan `listDocuments()` y `readDocument(slug)`
  con el `dataDir` por defecto.
- `scripts/check.ts` usa `checkDataDir()` y traduce el reporte a líneas y código de salida.
- Los tests inyectan un directorio temporal (`mkdtemp`) como `dataDir`; nada del módulo depende del
  directorio real del proyecto.
- `check.ts` depende de `documents.ts` (y de su tipo `DocumentIssue`), no al revés.

## Archivos

| Archivo | Líneas | Qué hace | Expone | Depende de |
|---|---|---|---|---|
| `documents.ts` | 140 | Lee un documento y lista `data/` con fs y slugs seguros | `SLUG_PATTERN`, `DocumentIssue`, `ReadDocumentResult`, `ListedDocument`, `readDocument`, `listDocuments` | `node:fs/promises`, `node:path`, `@/dossier/schema` |
| `check.ts` | 50 | Recorre `data/*.json` y arma el reporte de válidos y fallas | `CheckFailure`, `CheckedDocument`, `CheckReport`, `checkDataDir` | `node:path`, `./documents` |
| `documents.test.ts` | 100 | Casos base de lectura y listado | tests | `./documents` |
| `documents.edge.test.ts` | 241 | Slugs hostiles, JSON hostil y listado con nombres inválidos | tests | `./documents` |
| `check.test.ts` | 205 | Válido, JSON roto, documento inválido con issues, slug inválido, directorio vacío y fallas parciales | tests | `./check` |

## Decisiones

### Uniones discriminadas en vez de excepciones

- **Por qué:** los errores esperables (slug inválido, archivo ausente, JSON roto, documento que no
  valida) son parte del flujo de las páginas y del CLI; devolverlos como datos evita `try/catch` en
  cada consumidor y hace exhaustivo el manejo con `error`.
- **Alternativa descartada:** lanzar errores tipados y atrapar por código.
- **Costo:** cada consumidor chequea `ok` antes de usar `document`.

### `issues` propagados hasta `ListedDocument`

- **Por qué:** así el índice `/` y `checkDataDir` pueden mostrar el campo exacto que falla sin
  volver a llamar a `readDocument` ni parsear el archivo dos veces.
- **Alternativa descartada:** que `checkDataDir` releyera cada archivo por su cuenta.
- **Costo:** `ListedDocument` tiene un campo opcional más en la variante de error.

### `checkDataDir` puro y CLI delgado

- **Por qué:** la lógica de qué cuenta como falla y cómo se resume se testea con `bun test` sin
  capturar stdout; `scripts/check.ts` queda en 23 líneas de impresión y `process.exit`.
- **Alternativa descartada:** poner el `console.log` y el `process.exit` dentro de `lib/check.ts`.
- **Costo:** el reporte incluye `documents` (título y cantidad de fichas) además de `total`,
  `valid` y `failures` para que el CLI no tenga que releer nada.
