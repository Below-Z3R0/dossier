---
type: guide
status: active
created: 2026-12-29
tags: [extensions, anexos, html, sandbox, csp, seguridad]
---

# Extensiones (anexos HTML)

Una extensión es un HTML autocontenido que acompaña a un documento `dossier.v2`: una visualización
puntual (un mapa, un diagrama, un informe) que el autor escribe aparte y el lector abre desde el
dossier. El anexo **no** es el dossier: el dossier sigue siendo el JSON y la app; el anexo es un
documento sandbox que se referencia por `src` y se sirve en su propia URL.

El contrato está en [`../schema.md`](../schema.md) (§8); este documento explica el modelo de
archivos, la ruta y el aislamiento.

## Dónde vive el HTML

```text
extensions/
  demo-mapa.html     -> un archivo por src declarado en extensions[].src
```

- El archivo se llama `<src>.html`, con `src` en `/^[a-z0-9-]+$/` (minúsculas, números y guiones).
- `src` es una **referencia**, no un path: la URL se construye con el `src` declarado, nunca con
  input libre.
- En el repo público hay un solo anexo de ejemplo, `extensions/demo-mapa.html`, y es ficticio. El
  ejemplo del documento (`data/dossier-demo.json` y `examples/dossier-demo.json`) lo declara con
  `kind: "embed"` y `meta.demo: true`.
- Los anexos con datos reales no van al repo público: viven junto al documento, en la copia local de
  la app.

## El contrato `extensions[]`

```json
{
  "extensions": [
    {
      "id": "demo-mapa",
      "title": "Mapa de ejemplo",
      "src": "demo-mapa",
      "kind": "embed",
      "caption": "Anexo HTML ficticio de demostración"
    }
  ]
}
```

| Campo | Regla |
|---|---|
| `id` | Único; mismo patrón que las fichas. Se referencia desde `items[].extension` |
| `title` | Visible; entre 1 y 80 caracteres |
| `src` | Slug del archivo; `/^[a-z0-9-]+$/` y único entre las extensiones del documento |
| `kind` | `"embed"` (se muestra en la vista) o `"link"` (sólo enlace) |
| `caption` | Opcional; epígrafe (≤ 200) |

Una ficha puede apuntar a un anexo con `items[].extension`, que debe referenciar un
`extensions[].id` declarado; si no, el schema rechaza el documento en `items[i].extension`.

## `embed` vs `link`

- **`embed`**: el anexo aparece al pie del documento con título, epígrafe, un link «Abrir en
  pestaña nueva» y un `<details>` con el `<iframe>` del anexo. El `iframe` va con
  `sandbox="allow-scripts allow-popups allow-forms"`, sin `allow-same-origin`.
- **`link`**: sólo aparece el link «Abrir en pestaña nueva»; no se embebe.

En las seis vistas, una ficha con `items[].extension` muestra el link del anexo («Anexo: <título>»).
En la tabla va en una columna fija final «Anexo», que sólo aparece si alguna ficha visible tiene
anexo.

## La ruta `/e/[src].html`

```text
GET /e/<src>.html
  -> src/app/(dossier)/e/[file]/route.ts   (acepta sólo /^[a-z0-9-]+\.html$/)
      -> extensionsService.read(src)        (src/app/(dossier)/services/extensions-service.ts)
          -> ports/extension-repository.ts  (readHtml, exists)
              -> src/infrastructure/fs/FileExtensionRepository.ts (node:fs, contención en el dir)
```

- Si el nombre no matchea el patrón o el archivo no existe: **404**.
- Si hay un error de lectura: **500** con log `[extensions]` en el server.
- Si todo va bien: **200** con el HTML y estas cabeceras:

| Cabecera | Valor |
|---|---|
| `Content-Type` | `text/html; charset=utf-8` |
| `Content-Security-Policy` | `sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'` |
| `X-Content-Type-Options` | `nosniff` |
| `Cache-Control` | `no-store` |
| `Referrer-Policy` | `no-referrer` |

## El modelo de seguridad

- **Origen opaco.** El `sandbox` de la CSP va sin `allow-same-origin`: el anexo corre en un origen
  opaco y no alcanza cookies, `localStorage` ni el DOM de la app. Por eso un anexo con JS no
  conserva estado entre recargas.
- **`frame-ancestors 'self'`.** Sólo el propio dominio puede encuadrar el anexo: se cierra el
  clickjacking sobre su contenido.
- **`nosniff`.** El navegador no reinterpretará el contenido.
- **`no-store`.** El anexo no queda en la caché del navegador ni en un proxy: el HTML cambia seguido
  y no debe quedar una versión vieja.
- **`no-referrer`.** El anexo no ve desde qué página se llegó.
- **Sin symlinks.** `FileExtensionRepository` resuelve el path con `path.resolve`, verifica que el
  target quede dentro del directorio base (`target !== base && !target.startsWith(base + sep)`) y
  exige que sea un archivo regular con `lstatSync(...).isFile()`: un symlink o un directorio
  `.html` devuelven `not_found`.
- **Sin traversal.** El `src` se valida con `/^[a-z0-9-]+$/` en el service, en el adapter y en la
  ruta (`/^([a-z0-9-]+)\.html$/`): `../secreto`, `a/b`, `demo-mapa.txt` y `%2e%2e` no matchean.

El anexo es contenido del documento, no de la app: no se inyecta en el DOM de la app, va en un
`<iframe>` con su propia URL.

## `bun run check` y `missing_extension`

Si el documento declara un anexo cuyo archivo no está en `extensions/`, `bun run check` lo reporta:

```text
ERROR dossier-demo.json — missing_extension: No existe extensions/demo-mapa.html
  - extensions.demo-mapa.src: Falta extensions/demo-mapa.html
```

- El documento **no** se cuenta como válido y no aparece en la lista de los válidos.
- Hay **a lo sumo una failure por documento**: si faltan varios anexos, es una failure con un issue
  por anexo faltante (`extensions.<id>.src`).
- El check sólo comprueba la existencia del archivo cuando el service recibe `options.extensionExists`;
  `composition.ts` lo inyecta con `extensionsService.exists(src)`.

## Cómo crear un anexo

1. Escribí el HTML en `extensions/<src>.html`, con `src` en `/^[a-z0-9-]+$/`.
2. **Autocontenido**: nada de recursos externos (ni CDN, ni fuentes remotas, ni scripts de terceros).
   El anexo se sirve con `no-store` y en origen opaco: cualquier dependencia externa sería una
   fuga y un punto de falla.
3. Declaralo en el documento:

```json
{
  "extensions": [
    { "id": "mi-mapa", "title": "Mapa", "src": "mi-mapa", "kind": "embed" }
  ]
}
```

4. Para enlazarlo desde una ficha, poné `items[].extension: "mi-mapa"`.
5. Corré `bun run check`: si el archivo no está o el `src` no matchea, el issue lo dice con su path.
6. Verificá en runtime: `curl -D - http://localhost:3000/e/mi-mapa.html` tiene que devolver 200 con
   las cuatro cabeceras de aislamiento.

### Datos ficticios

El repo público es un portfolio: los anexos de ejemplo llevan datos inventados y el documento que
los referencia marca `meta.demo: true`. Un anexo con datos reales no se versiona en el repo
público.

## Relación con el resto de la documentación

- El contrato: [`../schema.md`](../schema.md) (§8 `extensions[]`).
- Los datos: [`../data/README.md`](../data/README.md).
- La decisión: [`../decisions/html-extensions-sandbox.md`](../decisions/html-extensions-sandbox.md).
- El módulo de código: [`../../src/app/(dossier)/README.md`](<../../src/app/(dossier)/README.md>)
  (ruta `e/[file]`, service, puerto y adapter).
