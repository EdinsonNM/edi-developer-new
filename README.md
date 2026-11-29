# edi-developer-new

Sitio personal y portafolio en **Next.js** (App Router), migrado desde la versión React + Vite. Incluye secciones de inicio, presentaciones, diseño con Tailwind y soporte i18n.

## Tecnologías

- **Next.js 16** (App Router), **React 19**, **TypeScript**
- **Tailwind CSS** (v4)
- **React Query**, **Framer Motion** / **Motion**, **Lucide React**
- **OpenAI** y **Gemini** (hooks en `presentation/utils/hooks`)

## Scripts

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm build
pnpm start
pnpm lint
```

## Variables de entorno

Copia `.env.example` a `.env.local` y rellena las claves que uses:

- `NEXT_PUBLIC_OPENAI_API_KEY` – para el asistente/chat (OpenAI).
- `NEXT_PUBLIC_GOOGLE_API_KEY` – para funcionalidades con Gemini.
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` – Google Analytics 4 (ej. `G-XXXXXXXXXX`). Si no está definida, el tracking no se carga.

Solo las variables con prefijo `NEXT_PUBLIC_` están disponibles en el cliente. Para no exponer claves, usa API Routes o Server Actions y lee env sin prefijo en el servidor.

## Estructura relevante

- `app/` – layout, página principal, `/presentaciones`, `not-found`
- `components/` – providers, UI y componentes (Hyperspeed, etc.)
- `presentation/` – layout, páginas (index, presentaciones), componentes de sección, utils (i18n, hooks)
- `design/` – átomos, moléculas, plantillas
- `core/`, `hooks/`, `lib/` – utilidades y hooks compartidos
- `public/` – estáticos (imágenes, modelos, PDFs, etc.)

## Despliegue

- **Vercel**: conectar el repo y la carpeta `edi-developer-new`; configurar env en el dashboard.
- **GitHub Pages**: en `next.config.ts` usar `output: "export"` y, si aplica, `basePath`; desplegar la carpeta `out`.

## Licencia

MIT.
## Políticas de privacidad de aplicaciones

El centro público está en `/privacidad`. Cada aplicación conserva una URL propia:
`/apps/{slug}/privacidad` (Chilalo: `/apps/chilalo/privacidad`). Son páginas
prerenderizadas: no requieren sesión ni JavaScript para leer su contenido.

Para actualizar una política, edita su entrada en `lib/app-privacy.ts`, incrementa
`version` y ajusta `updatedAt`. Conserva el `slug` para mantener el enlace usado en
Google Play. Git guarda el historial de versiones. Revisa que el documento y la
declaración de Seguridad de datos describan la misma versión de la app.

Para añadir otra aplicación, agrega una entrada con sus prácticas reales y su
icono en `public/apps/`. El centro y las rutas se generan a partir de ese catálogo;
no se reutiliza automáticamente el texto de Chilalo en otras apps.
