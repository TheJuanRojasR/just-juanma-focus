# Just Juanma — Focus

Aplicación web minimalista de **Pomodoro + To-Do diario + Estadísticas históricas mensuales + Modo Grabación / OBS**, diseñada con la identidad visual monocromática de **Just Juanma** (_Learning, Growing, Becoming_).

## Características principales

- **Motor Pomodoro inteligente:** presets rápidos (`50/10`, `25/5`), tiempos personalizables, descanso largo automático cada `N` bloques, auto-inicio opcional, atajos de teclado (`Espacio` para iniciar/pausar, `R` para reiniciar) y contador visible en la pestaña del navegador.
- **To-Do diario conectado al temporizador:** tarea activa, pomodoros estimados vs. completados (`1/3`), etiquetas personalizables, edición en línea, botón de **Nuevo día** y **Copiar resumen para YouTube**.
- **Estadísticas históricas y probabilidades:** selector de mes, calendario _heatmap_ estilo GitHub, gráfico de barras diario con línea de meta diaria, distribución por categoría, racha actual/mejor racha, tasa de finalización, franja horaria más productiva, **probabilidad de cumplir la meta mensual** y proyección de próximo hito de 50 horas.
- **Modo Grabación y OBS:** vista limpia sin distracciones desde el botón **Modo Grabación** o abriendo la URL con `?obs=1` para fondo transparente en OBS Browser Source.
- **Persistencia local + Respaldo JSON:** todo se guarda automáticamente en `localStorage` (`jj_focus_v1`), con **Exportar / Importar JSON** validado y limpieza total con confirmación.
- **Bilingüe y adaptable:** cambio instantáneo entre **ES / EN** y tema **Oscuro / Claro**.
- **PWA instalable y offline:** incluye manifest, iconos y service worker para instalarla y seguir usándola sin conexión.

## Ejecutar en local

```bash
npm install
npm run dev
```

Abre la URL que muestra la terminal (por defecto `http://localhost:5173`).

Para compilar la versión de producción:

```bash
npm run build
```

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub (por ejemplo, `just-juanma-focus`).
2. Sube el código de esta carpeta a la rama `main`:
   ```bash
   git init
   git add .
   git commit -m "Initial release: Just Juanma Focus"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/just-juanma-focus.git
   git push -u origin main
   ```
3. En GitHub, ve a **Settings → Pages → Build and deployment → Source** y selecciona **GitHub Actions**.
4. El workflow `.github/workflows/deploy.yml` compilará y publicará automáticamente tu app en `https://TU_USUARIO.github.io/just-juanma-focus/`.

## Uso en OBS Studio

- **Con fondo sólido:** pulsa **Modo Grabación** y captura la ventana en OBS.
- **Con fondo transparente (overlay):** agrega una fuente **Navegador (Browser Source)** apuntando a tu URL con `?obs=1` (ejemplo: `https://TU_USUARIO.github.io/just-juanma-focus/?obs=1`).
