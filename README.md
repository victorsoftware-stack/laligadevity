# Laligadevity — Sistema de Predicciones de La Liga

Plataforma web deportiva gratuita (**sin apuestas con dinero real**) diseñada para **ayudar a predecir las 38 jornadas de La Liga (Fútbol Español)** con contexto estadístico real, consenso comunitario, ligas privadas e insignias.

## Características principales

- **Asistente para predecir cada partido:** posición real en La Liga, racha de los últimos 5 partidos (`V/E/D`), promedio de goles a favor/en contra (local vs. visitante) y **consenso porcentual de la comunidad** (`% Local / % Empate / % Visitante`) sin exponer pronósticos individuales antes del pitazo inicial.
- **Tabla oficial de La Liga:** calculada automáticamente desde los resultados oficiales.
- **Motor de puntuación determinista e idempotente:**
  - `5 pts` marcador exacto
  - `3 pts` resultado + diferencia de goles exacta
  - `2 pts` solo resultado 1X2
  - `+2 pts` extra en partidos destacados (*El Clásico* / derbis)
  - Comodín multiplicador `x2` (1 por jornada)
  - Predicciones especiales de temporada: **Campeón (+25 pts)** y **Pichichi (+15 pts)**
- **Ranking global y gráfica de evolución** jornada a jornada (Recharts) + insignias (`Francotirador`, `Racha de 5`, `Rey de la Jornada`, `Oráculo de Clásicos`, `Comodín Maestro`).
- **Ligas privadas** con código de invitación de alta entropía (`CSPRNG`).
- **Único rol administrativo (`ADMIN`):** gestión de resultados oficiales, partidos destacados, importación JSON masiva, recálculo atómico y bitácora auditable (`audit_logs`).
- **UI/UX:** Mobile-First, Modo Claro/Oscuro, Multi-idioma **ES / EN**, fondo táctico sutil de fútbol.

## Stack 100% Gratuito

- **Framework:** Next.js (App Router) + TypeScript estricto + Tailwind CSS + Recharts
- **Base de datos:** Neon PostgreSQL Serverless (`@neondatabase/serverless` + Drizzle ORM)
- **Auth & Seguridad (OWASP Top 10):** `crypto.scrypt` con salt aleatorio + `timingSafeEqual`, sesiones SHA-256 en cookies `HttpOnly`/`Secure`/`SameSite=Lax`, validación Zod, CSRF origin check, Rate Limiting y cabeceras HTTP endurecidas (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`).
- **Pruebas:** Vitest (unitarias, seguridad e integración) + Playwright (E2E desktop y móvil).
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml` y `security.yml`).

## Puesta en marcha local

```bash
cp .env.example .env.local
# Configura DATABASE_URL, DIRECT_URL y AUTH_SECRET
npm install
npx drizzle-kit push
npm run db:seed
npm run dev
```

## Pruebas

```bash
npm run lint
npm run type-check
npm run test:unit
npm run test:security
npm run test:integration
npm run test:e2e
```
