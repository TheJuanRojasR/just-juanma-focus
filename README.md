# Just Juanma — Focus

Aplicación web minimalista de **Pomodoro + To-Do diario + Estadísticas + Modo Grabación / OBS**, construida con React, TypeScript y Vite. Sin backend, cuentas ni telemetría: los datos viven en el navegador.

## Características

- **Pomodoro:** modos de enfoque, descanso corto y largo; duraciones configurables; descanso largo cada `N` bloques; auto-inicio opcional; atajos `Espacio` (iniciar/pausar) y `R` (reiniciar).
- **Tiempo confiable:** temporizador basado en marcas de tiempo reales, con persistencia al recargar y **Screen Wake Lock** durante bloques de enfoque.
- **Tiempo parcial:** al reiniciar con ≥ 1 min trabajado se puede guardar, descartar o seguir; al cambiar/completar una tarea se guarda el avance con opción de **Deshacer**. Los minutos parciales cuentan para la meta y las estadísticas.
- **Tareas:** tarea activa, pomodoros estimados vs. completados, etiquetas personalizables, búsqueda, filtros, edición, **Nuevo día** y **Copiar resumen para YouTube**. El completado automático es reversible.
- **Estadísticas:** histórico mensual con navegación limitada al historial real, heatmap, distribución por etiqueta, gráfico diario, rachas, tasa de finalización, probabilidad estimada de meta mensual, consistencia y proyección de hitos de 50 h.
- **Historial editable:** tarjeta **Sesiones de hoy** para corregir minutos o eliminar sesiones; al borrar una sesión completada se ajusta el progreso de la tarea.
- **Modo Grabación / OBS:** vista limpia con flip clock y frase motivacional; `?obs=1` habilita fondo transparente para OBS Browser Source. Salida con `Esc`.
- **Datos y respaldo:** `localStorage` (`jj_focus_v1`, `jj_focus_timer_v1`), exportación/importación JSON validada con vista previa y confirmación, migración de respaldos anteriores y copia de seguridad si los datos locales se corrompen.
- **PWA:** manifest, iconos instalables y service worker con caché offline en producción.
- **Experiencia:** ES/EN, temas claro/oscuro, frases motivacionales bilingües de anime y libros, diseño responsive (móvil, tablet, escritorio y landscape), accesibilidad por teclado, `prefers-reduced-motion` y `ErrorBoundary`.

## Stack

React 19 · TypeScript · Vite 6 · pnpm 11 · Vitest · ESLint · Prettier · GitHub Actions

## Inicio rápido

Requiere **Node.js 22.13+** y **pnpm 11+**.

```bash
pnpm install
pnpm dev
```

Para probar la build de producción (incluye service worker):

```bash
pnpm build
pnpm preview
```

## Scripts

| Comando             | Descripción                             |
| ------------------- | --------------------------------------- |
| `pnpm dev`          | Servidor de desarrollo con HMR          |
| `pnpm build`        | Typecheck + build de producción         |
| `pnpm preview`      | Sirve la build de producción            |
| `pnpm test`         | Tests unitarios con Vitest              |
| `pnpm typecheck`    | Verificación de tipos                   |
| `pnpm lint`         | ESLint                                  |
| `pnpm format`       | Formatea con Prettier                   |
| `pnpm format:check` | Verifica formato sin modificar archivos |

## Uso

- **Atajos:** `Espacio` iniciar/pausar, `R` reiniciar, `Esc` cerrar drawer/modales o salir de grabación.
- **OBS:** con fondo sólido usa **Modo Grabación**; con fondo transparente agrega un **Browser Source** apuntando a `https://TU_USUARIO.github.io/just-juanma-focus/?obs=1`.
- **Respaldos:** desde **Ajustes → Datos** puedes exportar/importar JSON. La importación muestra un resumen antes de reemplazar los datos.

## Estructura

```text
├─ .github/workflows/deploy.yml   # CI + GitHub Pages
├─ public/                        # manifest, service worker, iconos
├─ src/
│  ├─ components/                 # timer, tareas, estadísticas, modales, OBS
│  ├─ hooks/                      # usePomodoroTimer, useTaskActions, useDataActions…
│  ├─ utils/                      # storage, stats, appState, timer
│  ├─ i18n/ · data/ · types/
│  └─ utils/__tests__/            # tests Vitest
├─ pnpm-workspace.yaml            # allowBuilds (esbuild)
└─ vite.config.ts
```

## Calidad y despliegue

- `68` tests unitarios cubren estado de tareas/sesiones, estadísticas, temporizador, almacenamiento, respaldos y frases.
- El workflow ejecuta `lint`, `typecheck`, `test`, `format:check` y `build` antes de publicar en GitHub Pages.
- Para publicar: sube el proyecto a `main`, activa **Settings → Pages → Source → GitHub Actions** y deja que `.github/workflows/deploy.yml` haga el resto.

## Notas

- Los datos son locales del navegador; no se sincronizan entre dispositivos. Exporta respaldos periódicamente.
- El service worker/PWA solo se activa en builds de producción; en desarrollo Vite/HMR funciona sin caché.
- Notificaciones y Screen Wake Lock dependen de permisos y soporte del navegador.
