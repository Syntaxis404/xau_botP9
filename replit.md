# XAU Bot — XAUUSD Trading Bot Dashboard

Bot de trading algorítmico para XAU/USD (oro) con dashboard web en tiempo real, análisis técnico multi-timeframe y alertas por Telegram.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — API server (puerto 8080, ruta /api)
- `pnpm --filter @workspace/dashboard run dev` — Dashboard React (puerto 23183, ruta /)
- `pnpm run typecheck` — typecheck completo en todos los paquetes
- `pnpm run build` — typecheck + build completo
- `pnpm --filter @workspace/api-spec run codegen` — regenerar hooks y schemas Zod desde OpenAPI
- `pnpm --filter @workspace/db run push` — aplicar cambios de schema DB (solo dev)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (bridge entre Python bot y dashboard)
- DB: PostgreSQL + Drizzle ORM
- Frontend: React 19 + Vite 7 + Tailwind CSS 4 + shadcn/ui
- Python Bot: Python 3.11 + pandas + yfinance + numpy
- Validación: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (desde OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `python-app/` — bot Python: análisis de señales, gestión de riesgo, Telegram
- `python-app/trades/` — archivos JSON de estado compartidos entre Python y API Node
- `artifacts/api-server/src/routes/` — rutas Express que leen/escriben los JSON de estado
- `artifacts/dashboard/src/components/` — componentes React del dashboard
- `lib/api-spec/openapi.yaml` — contrato OpenAPI (fuente de verdad para la API)
- `lib/api-client-react/src/generated/` — hooks React Query generados (no editar)

## Architecture decisions

- **File-based IPC**: El bot Python y el API server Node.js se comunican via archivos JSON en `python-app/trades/`. Evita dependencia de DB para estado de alta frecuencia.
- **Contract-first API**: El OpenAPI spec en `lib/api-spec/openapi.yaml` es la fuente de verdad; los hooks React Query se generan automáticamente con Orval.
- **Dashboard independiente del bot**: El dashboard puede correr sin el bot activo; muestra estado "Bot not started" cuando los archivos JSON no existen.
- **API server como proxy Python**: El API Node.js invoca scripts Python directamente (e.g. `dashboard.py`, `telegram_test.py`) para datos de mercado y pruebas.

## Product

- **Dashboard**: Control del bot (start/stop/pause), estado MT5, señales activas, riesgo en tiempo real, análisis técnico, historial de trades
- **Python Bot**: Análisis multi-timeframe (1H/15M/5M), múltiples estrategias (trend/breakout/mean-reversion), filtro de noticias, gestión de riesgo adaptativa, alertas Telegram
- **Telegram**: Alertas automáticas con señal, niveles SL/TP, régimen de mercado y score de calidad

## User preferences

- Proyecto basado en Python con interfaz TypeScript/React

## Gotchas

- El bot Python usa `python-app/trades/` para estado; el API server lo lee desde `../../python-app/trades/` relativo al CWD del servidor
- Siempre ejecutar `pnpm --filter @workspace/api-spec run codegen` tras cambiar el OpenAPI spec antes de usar los hooks generados
- `PORT` y `BASE_PATH` son requeridos para el dashboard Vite

## Pointers

- Ver skill `pnpm-workspace` para estructura del workspace, TypeScript y detalles de paquetes
