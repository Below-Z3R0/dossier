# Tests — lib

## Cómo correrlos

```bash
bun test                 # toda la suite (7 archivos)
bun test src/lib         # solo este módulo (3 archivos)
bun test src/lib/check.test.ts
```

Los tests usan `bun:test` y crean directorios temporales con `mkdtemp` + `os.tmpdir()`, limpiados
en `afterAll`/`finally`; no dependen de `data/` salvo `documents.test.ts`, que lee
`data/dossier-demo.json`.

## Casos base

### `src/lib/documents.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `readDocument` · lee el documento demo de `data/` | Lectura real del demo | slug `dossier-demo` | `ok: true`, 8 items |
| `readDocument` · rechaza slug inválido y path traversal | Regex y traversal | `../secreto`, `a/b`, mayúsculas | `invalid_slug` |
| `readDocument` · archivo inexistente | Archivo ausente | slug `no-existe` | `not_found` |
| `readDocument` · JSON roto | Parseo fallido | `{ no es json` | `invalid_json` |
| `readDocument` · documento que no valida | Zod fallido | meta sin `lang` | `invalid_document` con issues |
| `readDocument` · directorio temporal | `dataDir` inyectado | JSON válido en tmp | `ok: true` |
| `listDocuments` · ordena por slug | Orden y estado por archivo | 3 JSON en tmp | alfabético, 1 ok y 2 con error |
| `listDocuments` · directorio inexistente | `ENOENT` en `readdir` | ruta ausente | `[]` |

### `src/lib/check.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| JSON válido reporta total, valid y documento | Reporte feliz | `ok.json` válido | `total: 1`, `valid: 1`, `failures: []`, `documents: [{ file, title, items: 2 }]` |
| JSON roto da `invalid_json` con el archivo | Error de parseo en reporte | `roto.json` con `{ no es json` | failure con `file: "roto.json"`, `error: "invalid_json"`, `message` no vacío |
| Documento que no valida da `invalid_document` con issues | Path y mensaje de Zod | `schema: "dossier.v2"` + meta sin `lang` | failure `invalid_document` con issues no vacíos; incluye `schema` y `meta.lang` |
| Nombre de archivo inválido da `invalid_slug` | Nombre con mayúscula | `Roto.json` válido por contenido | failure `file: "Roto.json"`, `error: "invalid_slug"`, mensaje con «minúsculas» |
| Directorio inexistente o vacío | Sin documentos ni fallas | ruta ausente y dir vacío | `{ total: 0, valid: 0, documents: [], failures: [] }` |
| Un fallo no impide reportar los demás | Mezcla y no-JSON | `a-ok.json`, `b-roto.json`, `Malo.json`, `notas.txt` | `total: 3`, `valid: 1`, fallas `b-roto.json` (`invalid_json`) y `Malo.json` (`invalid_slug`) |
| Directorio compartido | Válidos y fallas del mismo dir | `valido.json`, `roto.json`, `invalido.json`, `Roto.json` | `total: 4`, `valid: 1`, 3 fallas |

## Casos de borde

### `src/lib/documents.edge.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| slugs hostiles | Regex y traversal | `..`, `../x`, `..%2fx`, `%2e%2e`, `A`, `a_b`, `a/b`, `a\b`, `.json`, `a.json`, `a..b`, `""`, `" dossier-demo"`, `"dossier-demo "`, `"dossier demo"`, `__proto__`, `a\u0000b`, `a?b` | `invalid_slug` |
| slug `constructor` y `__proto__` | Prototipo y listado | `constructor.json` válido | `ok: true`, listado incluye `constructor` y no `__proto__`, sin contaminación |
| `readDocument` con dataDir inexistente | `ENOENT` de `readFile` | ruta ausente | `not_found` |
| JSON con BOM | BOM UTF-8 | `\uFEFF{...válido}` | `invalid_json` (limitación: no se limpia el BOM) |
| archivo vacío y basura | Parseo | `""`, `{ no es json` | `invalid_json` |
| `null`, array raíz y doc inválido | Zod | `null`, `[]`, meta sin `lang` | `invalid_document` con issues |
| path del issue | Mapeo `issue.path` | meta sin `lang` | incluye `meta.lang` |
| JSON con espacios/tabs iniciales | Parseo permitido | `\n\t {…}` | `ok: true` |
| directorio con nombre `.json` | `EISDIR` | dir `profundo.json` | `ok: false` con `not_found`, sin lanzar |
| `listDocuments` incluye slugs inválidos | Nombres con `.`/oculto | `a.b.json`, `.oculto.json`, dirs, `.JSON`, `notas.txt` | entradas con `error: "invalid_slug"` y mensaje; ignora dirs, `.JSON` y `.txt` |
| `listDocuments` mezcla válidos e inválidos | Estado y mensaje por entrada | mismos archivos | ok y fallas con mensaje `dossier.v1` / `invalid_json` |
| `listDocuments` documento completo | Datos parseados | `valido.json` | `meta.title` y 1 item |
| `listDocuments` directorio inexistente | `ENOENT` en `readdir` | ruta ausente | `[]` |

## Qué NO está cubierto

- La salida por consola y el código de salida de `scripts/check.ts`: se verifica a mano con
  `bun run check` sobre `data/` y con temporales inválidos (ver `README.md` raíz).
- `read_error` (permisos `EACCES` en `readFile`): la rama existe en `documents.ts`, pero ningún test
  la dispara; `EISDIR` cubre el caso de error de `readFile` en el edge test.
- `listDocuments` cuando `readdir` falla con algo distinto de `ENOENT` (se re-lanza): sin test.
- Directorios con miles de archivos o JSON muy grandes: sin prueba de rendimiento.
- BOM UTF-8: se documenta la limitación (da `invalid_json`), no se corrige.
- Edición concurrente de un archivo mientras el server o `bun run check` lo leen.
