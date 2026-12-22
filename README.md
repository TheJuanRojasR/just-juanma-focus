# Just Juanma — Focus

Aplicación web minimalista de **Pomodoro + To-Do diario + Estadísticas históricas + Modo Grabación / OBS**, construida con React, TypeScript y Vite. Diseñada con la identidad visual monocromática de **Just Juanma** (_Learning, Growing, Becoming_).

> Sin backend, sin cuentas y sin telemetría: todos los datos viven en el navegador del usuario.

## Características

### Temporizador Pomodoro

- Modos de **enfoque**, **descanso corto** y **descanso largo**, con duraciones configurables.
- Descanso largo automático cada `N` bloques, con opción de auto-inicio para enfoque y descansos.
- Temporizador basado en marcas de tiempo reales para evitar desfases al cambiar de pestaña o suspender el equipo.
- Persistencia del estado activo: al recargar se reanuda el bloque o se procesa si ya terminó.
- Atajos de teclado: `Espacio` para iniciar/pausar y `R` para reiniciar.
- Título de pestaña sincronizado con el tiempo restante y el modo actual.
- Al reiniciar un bloque con **≥ 1 minuto** trabajado, la app pregunta si se guarda y cuenta, se descarta o se sigue trabajando.
- **Screen Wake Lock**: mantiene la pantalla encendida durante un bloque de enfoque activo.
- Sonido de finalización configurable, volumen y notificaciones del navegador opcionales.

### Tareas y enfoque

- Lista de tareas diaria con tarea activa, pomodoros estimados vs. completados y etiquetas personalizables.
- Crear, editar, buscar, filtrar, completar y eliminar tareas.
- Completado automático al alcanzar la estimación, siempre reversible: se puede desmarcar y seguir trabajando.
- Si se completa la tarea activa o se cambia de tarea a mitad de un bloque, se guarda el tiempo parcial trabajado (con opción de **Deshacer**).
- Botón **Nuevo día** para conservar pendientes y limpiar completadas.
- **Copiar resumen para YouTube** con el resumen del día y estado de tareas.

### Estadísticas e historial

- Histórico mensual con navegación limitada al mes actual y al primer mes con actividad.
- KPIs: horas del mes, rachas actual y mejor racha, tasa de finalización y franja horaria más productiva.
- Probabilidad estimada de cumplir la meta mensual, consistencia, hitos de 50 horas y fecha estimada.
- Calendario tipo _heatmap_, distribución por etiqueta y gráfico diario con línea de meta.
- Los **minutos parciales** cuentan para la meta diaria, las estadísticas y las rachas.
- Tarjeta **Sesiones de hoy** editable: permite corregir minutos o eliminar sesiones (si se elimina una sesión completada, se ajusta el progreso de la tarea).

### Modo Grabación y OBS

- Vista limpia con reloj mecánico (_flip clock_), tarea activa, frase motivacional y progreso del bloque.
- URL con `?obs=1` para fondo transparente en **OBS Browser Source**.
- Salida con `Esc` y controles de tema, pausa e inicio en la vista normal de grabación.

### Datos y respaldo

- Persistencia automática en `localStorage`:
  - `jj_focus_v1`: estado de la aplicación (ajustes, tareas, etapas, etiquetas y sesiones).
  - `jj_focus_timer_v1`: estado del temporizador activo.
- **Exportar / Importar JSON** con validación de tamaño, versión, esquema, IDs duplicados y referencias.
- Vista previa antes de importar: muestra tareas, sesiones, etiquetas y rango de fechas antes de reemplazar los datos actuales.
- Migración compatible de respaldos de versiones anteriores.
- Si los datos locales se corrompen, se conserva una copia de seguridad y se avisa al usuario.
- Limpieza total de datos con confirmación.

### Experiencia y accesibilidad

- Bilingüe **ES / EN** y temas **Oscuro / Claro**, con favicon y `theme-color` adaptativos.
- Frases motivacionales bilingües de anime y libros.
- Diseño responsive para móvil, tablet, escritorio, pantallas bajas y modo landscape.
- Modales con trampa de foco, cierre con `Esc`, etiquetas accesibles y estilos `:focus-visible`.
- Compatibilidad con `prefers-reduced-motion`.
- `ErrorBoundary` para mostrar una pantalla de recuperación ante errores inesperados.

### PWA

- `manifest.webmanifest` e iconos instalables.
- Service worker en producción con caché del shell y de los assets para seguir usando la app sin conexión tras la primera carga.

## Stack tecnológico

- **React 19** + **TypeScript 5** + **Vite 6**
- **lucide-react** para iconografía
- CSS propio con variables para temas claro/oscuro
- **pnpm** como gestor de paquetes
- **Vitest** para tests unitarios
- **ESLint** + **Prettier** + **typescript-eslint** para calidad y formato
- **GitHub Actions** para CI y despliegue en GitHub Pages

## Requisitos y ejecución local

Requiere **Node.js 22.13+** y **pnpm 11+**.

```bash
pnpm install
pnpm dev
```

Abre la URL que muestre la terminal (por defecto `http://localhost:5173`).

Para simular la versión de producción (incluye service worker):

```bash
pnpm build
pnpm preview
```

## Scripts disponibles

| Script              | Descripción                                |
| ------------------- | ------------------------------------------ |
| `pnpm dev`          | Servidor de desarrollo con HMR             |
| `pnpm build`        | Typecheck + build de producción            |
| `pnpm preview`      | Sirve la build de producción localmente    |
| `pnpm test`         | Ejecuta la suite de tests con Vitest       |
| `pnpm typecheck`    | Verifica tipos con TypeScript              |
| `pnpm lint`         | Ejecuta ESLint                             |
| `pnpm format`       | Formatea con Prettier                      |
| `pnpm format:check` | Verifica el formato sin modificar archivos |

## Uso rápido

### Atajos

- `Espacio`: iniciar / pausar.
- `R`: reiniciar el bloque.
- `Esc`: cerrar drawer de tareas, modales o salir de grabación.

### OBS Studio

- **Con fondo sólido:** entra a **Modo Grabación** y captura la ventana en OBS.
- **Con fondo transparente:** agrega una fuente **Navegador (Browser Source)** apuntando a la URL con `?obs=1` (por ejemplo, `https://TU_USUARIO.github.io/just-juanma-focus/?obs=1`).

### Respaldos

- Exporta un respaldo JSON desde **Ajustes → Datos → Exportar respaldo**.
- Al importar, la app valida el archivo y muestra una vista previa antes de confirmar el reemplazo de los datos.

## Estructura del proyecto

```text
.
├─ .github/workflows/deploy.yml   # CI + despliegue a GitHub Pages
├─ public/
│  ├─ manifest.webmanifest
│  ├─ sw.js                       # Service worker offline
│  └─ icon-*.png, favicon-*.png
├─ src/
│  ├─ App.tsx                     # Composición principal
│  ├─ main.tsx                    # Entry point + registro del SW
│  ├─ assets/fonts/               # Fuentes autoalojadas (WOFF2)
│  ├─ components/                 # Timer, tareas, estadísticas, modales, OBS…
│  ├─ data/quotes.ts              # Frases motivacionales ES/EN
│  ├─ hooks/                      # usePomodoroTimer, useTaskActions, useDataActions…
│  ├─ i18n/translations.ts        # Traducciones ES/EN
│  ├─ types/                      # Tipos compartidos
│  ├─ utils/                      # storage, stats, appState, timer, sound…
│  └─ utils/__tests__/            # Tests unitarios (Vitest)
├─ eslint.config.js
├─ .prettierrc.json
├─ pnpm-workspace.yaml        # allowBuilds para scripts de build (esbuild)
└─ vite.config.ts
```

## Calidad y pruebas

- `pnpm test`: **68 tests unitarios** cubriendo estado de tareas/sesiones, estadísticas, temporizador, almacenamiento/respaldo y frases.
- `pnpm lint`, `pnpm typecheck` y `pnpm format:check` deben pasar antes de integrar cambios.
- El workflow de GitHub Actions ejecuta `lint`, `typecheck`, `test`, `format:check` y `build` antes de desplegar.

## Despliegue en GitHub Pages

1. Crea un repositorio en GitHub (por ejemplo, `just-juanma-focus`).
2. Sube el proyecto a la rama `main`.
3. En GitHub, ve a **Settings → Pages → Build and deployment → Source** y selecciona **GitHub Actions**.
4. El workflow `.github/workflows/deploy.yml` validará, compilará y publicará la app en `https://TU_USUARIO.github.io/just-juanma-focus/`.

## Notas

- Los datos se guardan únicamente en el `localStorage` del navegador usado; no se sincronizan entre dispositivos. Exporta respaldos periódicamente.
- El service worker y la instalación PWA se activan en builds de producción (`pnpm build` / `pnpm preview`), no en desarrollo.
- El tiempo del temporizador no se desfasa en pestañas en segundo plano, pero las notificaciones y el Screen Wake Lock dependen de los permisos y del soporte del navegador.
