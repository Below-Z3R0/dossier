---
type: decision
status: active
created: 2026-12-18
tags: [decision, alcance, supabase, auth]
---

# Decision: sin Supabase, auth, admin, i18n ni servicios externos

## Contexto

El template trae Supabase (clientes, middleware, types), login/OAuth, route group `(admin)`,
emailjs, i18n por query param e imágenes por Storage. Dossier es un visor de documentos locales.

## Decisión

Al aplicar el template se eliminan Supabase, auth, admin, `middleware.ts` de sesión,
`setup-database.sql`, `.env.example`, emailjs, react-hook-form, i18n y dependencias asociadas. La
app no hace red, no lee credenciales, no tiene login ni base de datos.

## Alternativas descartadas

- **Mantener Supabase "por si acaso"**: deuda, dependencias y archivos muertos que confunden el
  mapa de arquitectura.
- **Auth para ver documentos**: el uso es local y controlado por archivos en `data/`.

## Consecuencias

- No hay variables de entorno obligatorias ni build con credenciales.
- Si en el futuro los documentos deben venir de una API o base, se escribe un adapter nuevo en
  `src/infrastructure/` y se cambia `composition.ts`; el dominio no se toca.
