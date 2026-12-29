---
type: guide
status: active
created: 2026-12-18
tags: [graphify, grafo, dependencias]
---

# Graphify

Esta carpeta aloja el output de Graphify, el grafo de dependencias del código. El output se genera
localmente y **sólo se commitea `docs/graphify/graphify-out/graph.html`**: el resto del directorio
está ignorado por `.gitignore`. Visualización actual: [`graphify-out/graph.html`](graphify-out/graph.html).

## Qué se commitea

`.gitignore` lo define así:

```gitignore
docs/graphify/graphify-out/*
!docs/graphify/graphify-out/graph.html
```

| Archivo | Estado |
|---|---|
| `docs/graphify/graphify-out/graph.html` | **Se commitea**: es la visualización interactiva del grafo |
| `docs/graphify/graphify-out/graph.json` | Ignorado: es un artefacto de trabajo grande |
| `docs/graphify/graphify-out/GRAPH_REPORT.md` | Ignorado: se regenera con el grafo |

El `graph.html` es el entregable: es lo que se abre para leer el grafo sin instalar nada. Los otros
dos se regeneran con cada corrida y no se versionan.

## Cómo se genera

```bash
# 1. Instalar graphify en un venv (de scratch, no dentro del repo)
/usr/bin/python3 -m venv <scratch>/graphify-venv
<scratch>/graphify-venv/bin/pip install "graphifyy[sql]"

# 2. Extraer el grafo. Para solo código (sin API key ni LLM):
<scratch>/graphify-venv/bin/graphify extract src/ --code-only --no-cluster --out docs/graphify/ --max-workers 4

# 3. Clusterizar y generar GRAPH_REPORT.md + graph.html (sin nombrar comunidades con LLM):
<scratch>/graphify-venv/bin/graphify cluster-only docs/graphify/ --no-label
```

Sin `--code-only`, `extract` usa un backend LLM (claude/openai/deepseek/gemini) para describir docs;
requiere la key del backend en el entorno y consume tokens.

Eso genera `docs/graphify/graphify-out/` con:

| Archivo | Para qué sirve |
|---|---|
| `graph.json` | Grafo de imports y dependencias, consultable con `jq` |
| `GRAPH_REPORT.md` | Overview legible del proyecto (una lectura corta) |
| `graph.html` | Visualización interactiva del grafo |

Si `graph.html` todavía no está commiteado, hay que correr el flujo de arriba y commitear sólo ese
archivo:

```bash
git add docs/graphify/graphify-out/graph.html
git commit -m "docs(graphify): actualiza el grafo de dependencias"
```

## Consultas útiles

```bash
# Overview rápido
cat docs/graphify/graphify-out/GRAPH_REPORT.md

# Qué importa un archivo
jq '.links[] | select(.target | contains("documents")) | .source' \
  docs/graphify/graphify-out/graph.json

# Verificación interactiva
xdg-open docs/graphify/graphify-out/graph.html
```

> Las aristas del grafo están en la clave `links`, no en `edges`. Un `jq` sobre `.edges[]` devuelve
> vacío y hace parecer que el grafo no tiene relaciones.

## Reglas

- Se commitea **sólo** `docs/graphify/graphify-out/graph.html`; el resto del output queda
  ignorado.
- Regenerar cuando hay cambios estructurales grandes (5+ archivos, schema nuevo, rutas nuevas) y
  commitear el `graph.html` nuevo en el mismo commit del cambio.
- Para búsquedas puntuales en el código conviene `search_files`, no Graphify.
