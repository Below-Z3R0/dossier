---
type: decision
status: active
created: 2026-12-29
tags: [decision, extensions, html, sandbox, csp, seguridad, nextjs]
---

# Decision: anexos HTML servidos desde `extensions/` con sandbox

## Contexto

El primer workaround para adjuntar una visualización a un dossier fue dejar el HTML en `public/` con
el nombre del documento (`public/<slug>-mapa.html`) y enlazarlo por URL de `localhost`. Servía para
mirarlo en la máquina del autor, pero no como parte del proyecto:

- `public/` se versiona con el build: cada cambio del HTML exigía un rebuild para verlo, y rompe
  la regla del proyecto de que el dato se cambia y se recarga.
- La URL era local (`http://localhost:3000/<slug>-mapa.html`): sin despliegue, el anexo no existe
  para quien lee el dossier.
- El HTML quedaba servido como si fuera de la app: sin aislamiento, cualquier script que tuviera
  podía tocar cookies y storage del origen.

La investigación del proyecto sobre adjuntar HTML (en la capa agente:
`docs/research/visualizacion-datos.md`, §7 las formas de servirlo, §9 el modelo de amenaza y la
superficie de ataque, §10.3 el bloque `extensions`) recomienda: servir el anexo
en su propia URL, con `Content-Security-Policy: sandbox` (sin `allow-same-origin`), `nosniff`,
`frame-ancestors` acotado al propio dominio, path traversal resuelto en el servidor con allowlist
y no con input libre, y siempre un link «abrir en pestaña nueva» como salida.

## Decisión

Los anexos son un artefacto del documento, versionado junto a él, y se sirven desde un route handler
con aislamiento.

- **Directorio**: `extensions/<src>.html`, con `src` en `/^[a-z0-9-]+$/`. El `src` declarado en el
  JSON es una **referencia**, nunca un path ni un URL.
- **Ruta**: `/e/<src>.html`, implementada en `src/app/(dossier)/e/[file]/route.ts`, que acepta sólo
  `/^([a-z0-9-]+)\.html$/`. El HTML se lee del disco en cada request (`force-dynamic`).
- **Cabeceras** en la respuesta 200:

  | Cabecera | Valor |
  |---|---|
  | `Content-Security-Policy` | `sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'` |
  | `X-Content-Type-Options` | `nosniff` |
  | `Cache-Control` | `no-store` |
  | `Referrer-Policy` | `no-referrer` |

- **Origen opaco**: el `sandbox` va sin `allow-same-origin`, así que el anexo no alcanza cookies,
  `localStorage` ni el DOM de la app. El `iframe` del documento repite el sandbox
  (`allow-scripts allow-popups allow-forms`).
- **Sin traversal ni symlinks**: el service valida el `src` con `/^[a-z0-9-]+$/`, el adapter
  (`src/infrastructure/fs/FileExtensionRepository.ts`) resuelve el path con `path.resolve`, verifica
  que el target quede dentro del directorio base y exige que sea un archivo regular con
  `lstatSync(...).isFile()`.
- **Puerto y adapter**: `ports/extension-repository.ts` expone `readHtml(src)` y `exists(src)`;
  `services/extensions-service.ts` valida el `src` antes de delegar; `composition.ts` arma el
  service sobre `path.join(process.cwd(), "extensions")`.
- **El anexo no se inyecta en la app**: vive en su propia URL y se muestra en un `<iframe>` o como
  link externo. El JSON sigue sin llevar HTML.
- **Verificación**: `bun run check` reporta `missing_extension` (una failure por documento, con un
  issue por anexo faltante en `extensions.<id>.src`) cuando el archivo declarado no existe.
- **`embed` vs `link`**: `embed` muestra el anexo dentro de un `<details>` con el `<iframe>`;
  `link` sólo muestra el link «Abrir en pestaña nueva».

## Alternativas descartadas

- **Dejar el HTML en `public/` y enlazarlo por URL.** Exigía un build por cada cambio del anexo y
  la URL no existía fuera de la máquina del autor. Es el workaround que esta decisión reemplaza.
- **Servir el HTML embebido en el JSON o en la página del dossier.** Rompería la regla de que el
  JSON no lleva HTML y dejaría el anexo dentro del origen de la app (con acceso a cookies).
- **Servir el anexo como archivo estático sin cabeceras.** Lo haría parte del origen de la app:
  cualquier script del anexo alcanzaría el storage del sitio.
- **`allow-same-origin` en el sandbox.** Con esa bandera el iframe comparte origen con la app y el
  aislamiento real desaparece. El precio asumido es que un anexo con JS no conserve estado.
- **Aceptar cualquier nombre de archivo y filtrar por allowlist en el service.** La allowlist es
  la misma regex que ya valida el `src`; no hace falta un segundo mecanismo.
- **`X-Frame-Options` aparte.** La CSP con `frame-ancestors 'self'` cubre el encuadre en los
  navegadores actuales y se、京 evita la cabecera redundante.

## Consecuencias

- El anexo cambia y se recarga: se edita el archivo y se recarga la página, sin rebuild.
- La URL pública del anexo es `/e/<src>.html`, la misma en las dos vías de uso.
- Un anexo con JavaScript no puede guardar estado entre recargas (origen opaco). Es el costo
  deliberado del aislamiento.
- La ruta extra, el puerto y su adapter son el precio de servir contenido no confiable sin tocar el
  dominio.
- `bun run check` es el lugar donde se detecta un anexo declarado y ausente, antes de que alguien
  lo abra.
