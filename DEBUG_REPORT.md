# Debug Report — DevFlow Collaborative Project Management Platform

## 1. Project Architecture
DevFlow is a JavaScript monorepo using npm workspaces (`client` and `server`):
- **Frontend (`client/`)**: React + Vite SPA (`src/main.jsx`, `src/App.jsx`, `src/styles.css`) communicating with the backend via Vite's `/api` dev proxy (`^/api(/|$)` -> `http://localhost:5000`).
- **Backend (`server/`)**: Express MVC-style API (`src/server.js` -> `src/app.js` -> `src/routes/` -> `src/controllers/`, shared middleware in `src/middleware/`, utilities in `src/utils/`, config in `src/config/`) backed by Prisma ORM (`prisma/schema.prisma`) and PostgreSQL.
- **Request flow**: `Client (5173)` -> `Vite Proxy (/api)` -> `Express (5000)` -> `Middleware (helmet, cors, rateLimit, validation, auth, role guard)` -> `Controller` -> `Prisma` -> `PostgreSQL`.

## 2. Application Type and Purpose
- **Application Type**: Full-stack web application (React + Vite SPA frontend + Node.js/Express REST API backend + Prisma/PostgreSQL data layer).
- **Purpose**: Collaborative project management platform foundation supporting `User`, `Organization`, `Membership` (`OWNER`, `ADMIN`, `MEMBER`), `Project`, and `Task` domain models, shared JWT authentication, RBAC middleware, Zod request validation, pagination helpers, API documentation view (`/api-docs`), and health endpoints (`/`, `/api/v1/health`, `/api/health`).

## 3. Technology Stack
- **OS & Runtime**: Windows, Node.js `v26.14.0`, npm `12.2.3`
- **Frontend**: React `18.3.1`, React DOM `18.3.1`, React Router DOM `6.30.6`, Vite `6.4.6`, `@vitejs/plugin-react`
- **Backend**: Express `4.22.3`, Prisma (`prisma` & `@prisma/client` `6.19.3`), PostgreSQL (`postgres:16-alpine` in `docker-compose.yml`), `zod`, `jsonwebtoken`, `cors`, `helmet`, `morgan`, `express-rate-limit`, `dotenv`, `nodemon`
- **Tooling & Testing**: Node.js built-in test runner (`node --test`), ESLint `9.x`, Prettier `3.x`, `concurrently`

## 4. Root Causes of All Errors
1. **Port conflict (`EADDRINUSE :::5000` & Vite switching `5173` -> `5174`)**:
   - Two overlapping DevFlow `npm run dev` instances were running simultaneously (an earlier background instance holding PID `15424` on `:5000` and PID `21480` on `:5173`, plus the user's VS Code terminal instance whose backend crashed on `:5000` and whose Vite fell back to `:5174`).
2. **Unhandled `EADDRINUSE` server crash in `server/src/server.js`**:
   - `app.listen(env.port, ...)` had no `server.on('error', ...)` listener, so any occupied port triggered an unhandled `'error'` event exception and crashed the backend process.
3. **IPv4-only Vite binding (`vite --host 0.0.0.0`)**:
   - `client/package.json` originally passed `--host 0.0.0.0`, binding only IPv4 `0.0.0.0:5173` and refusing IPv6 `[::1]:5173` (`ECONNREFUSED`), whereas Express bound dual-stack (`0.0.0.0` + `[::]`).
4. **Initial setup & cross-platform bugs resolved earlier**:
   - Blocked npm 12 postinstall scripts left `@prisma/client` ungenerated (`PrismaClient` export missing) until `npm run db:generate` ran.
   - Missing `server/.env` caused fail-fast startup exit (`DATABASE_URL` and `JWT_SECRET` required).
   - `server/tests/env.test.js` passed raw Windows paths into ESM `import "..."` (`ERR_UNSUPPORTED_ESM_URL_SCHEME`).
   - 7 files failed `npm run format:check` on Windows due to `CRLF` vs `"endOfLine": "lf"`.
   - `client/src/App.jsx` had a dead `/api-docs` link and `client/vite.config.js` lacked an `/api` proxy (fixed using `^/api(/|$)` so `/api-docs` is served by React Router).

## 5. Port Conflicts and Their Resolution
- **Detected occupied ports**:
  - `0.0.0.0:5000` / `[::]:5000` -> PID `15424` (`node.exe src/server.js`, child of `concurrently` PID `27676` / `34720`)
  - `0.0.0.0:5173` / `[::]:5173` -> PID `21480` (`vite --host ::`, child of `concurrently` PID `27676` / `34720`)
  - `0.0.0.0:5174` / `[::]:5174` -> PID `36112` (`vite --host ::`, child of second `concurrently` PID `16416` / `31552`)
- **Resolution**:
  - Verified both process trees belonged exclusively to previous `DevFlow-Collaborative-Project-Management-Platform` `npm run dev` sessions (no unrelated processes were terminated).
  - Stopped both stale process trees cleanly (`taskkill /PID 34720 /T /F` and `taskkill /PID 31552 /T /F`), freeing `:5000`, `:5173`, and `:5174`.
  - Added graceful `server.once('error', ...)` handling in `server/src/server.js`: in non-production environments, if `EADDRINUSE` occurs on `env.port`, it logs a warning and retries sequentially up to `MAX_PORT_RETRIES` (`10`) instead of crashing with an unhandled exception; non-`EADDRINUSE` errors (and production errors) log cleanly, disconnect Prisma, and exit with code `1`.
  - Restarted a single clean `npm run dev` instance bound to `:5000` and `:5173`.

## 6. Missing or Corrected Dependencies
- Workspace dependencies installed via `npm install` (`438` packages across root, `client/`, `server/`; `package-lock.json` generated; original version ranges preserved).
- Prisma Client `v6.19.3` generated via `npm run db:generate`.
- No missing or incompatible `package.json` dependency versions required replacement.

## 7. Files Modified
- `server/src/server.js` — Added `startServer` with `listening` and `error` handlers (`EADDRINUSE` sequential fallback in non-production, clean error logging and Prisma disconnect on fatal errors) and guarded graceful `SIGTERM`/`SIGINT` shutdown.
- `client/package.json` — Updated `"dev": "vite --host 0.0.0.0"` to `"dev": "vite --host ::"` for dual-stack IPv4 + IPv6 listening.
- `client/vite.config.js` — Added `^/api(/|$)` proxy to `http://localhost:5000`.
- `client/src/App.jsx` — Added `/api-docs` route (`ApiDocs` component) with live `/api/v1/health` status check and `<Link to="/api-docs">`.
- `server/src/app.js` — Trimmed `process.env.CLIENT_URL` before falling back to `'http://localhost:5173'`.
- `server/tests/env.test.js` — Converted filesystem paths with `pathToFileURL(...).href` for Windows ESM compatibility.
- `.prettierrc.json`, `eslint.config.js`, `package.json`, `README.md`, `CONTRIBUTING.md`, `.github/workflows/code-quality.yml`, `server/test/health.test.js` — Normalized line endings to `LF` for Prettier compliance.
- `server/.env` — Created locally from `server/.env.example` (gitignored).
- `package-lock.json` — Generated by `npm install`.

## 8. Environment Configuration
Configured in `server/.env` (gitignored, derived from `server/.env.example`):
- `NODE_ENV=development`
- `PORT=5000`
- `CLIENT_URL=http://localhost:5173`
- `DATABASE_URL=postgresql://devflow:devflow_local_password@localhost:5432/devflow?schema=public`
- `JWT_SECRET=<generated 64-character hex secret>`
- `JWT_EXPIRES_IN=1d`

## 9. Backend URL
- `http://localhost:5000` (Health endpoint: `http://localhost:5000/api/v1/health` and legacy alias `http://localhost:5000/api/health`)

## 10. Frontend URL
- `http://localhost:5173/` (API documentation & live health view: `http://localhost:5173/api-docs`)
- Also reachable via `http://127.0.0.1:5173/`, `http://[::1]:5173/`, and `http://192.168.137.60:5173/`

## 11. Testing Results
All checks ran **after** the final edits and passed:
- **Code quality & build**:
  - `npm run lint`: **Passed** (`0` errors)
  - `npm run format:check`: **Passed**
  - `npm run build` (`vite build` + `node --check src/server.js`): **Passed**
- **Automated tests (`npm test`)**: **53 / 53 passed**, `0` failed.
- **Live server startup (`npm run dev`)**:
  - Ports verified via `netstat -ano`: `0.0.0.0:5000`, `[::]:5000`, `0.0.0.0:5173`, `[::]:5173` (`5174` is unused; no `EADDRINUSE`).
  - `GET http://localhost:5000/` -> `200`
  - `GET http://localhost:5000/api/v1/health` -> `200`
  - `GET http://localhost:5000/api/health` -> `200`
  - `GET http://localhost:5000/api/unknown` -> `404` (structured JSON)
  - `GET http://localhost:5173/` -> `200`
  - `GET http://127.0.0.1:5173/` -> `200`
  - `GET http://[::1]:5173/` -> `200`
  - `GET http://192.168.137.60:5173/` -> `200`
  - `GET http://localhost:5173/api-docs` -> `200`
  - `GET http://localhost:5173/api/v1/health` (Vite proxy -> Express) -> `200`
- **Port conflict resilience test**: Launching a second temporary backend instance while `:5000` was occupied logged `Port 5000 is already in use; retrying on port 5001...`, bound `5001`, and returned `200` on `http://localhost:5001/api/v1/health` without crashing (temporary instance stopped afterward).

## 12. Final Application Status
**Fully Operational (Running on configured ports `5000` and `5173`).** Both frontend and backend start via `npm run dev`, no `EADDRINUSE` error occurs, and frontend-to-backend communication via `/api/v1/health` works.

## 13. Remaining Issues, if any
- **PostgreSQL / Docker not installed on host**: Neither Docker Desktop nor PostgreSQL is installed on this Windows machine (`localhost:5432` has no database service listening), so `docker compose up -d` and `npm run db:migrate` could not be executed or tested against a live PostgreSQL instance.
- **Running background instance note**: A clean `npm run dev` instance is currently running on ports `5000` and `5173`. Open `http://localhost:5173/` directly in your browser, or stop that instance before launching `npm run dev` in a separate VS Code terminal if you want the VS Code terminal to own ports `5000`/`5173`.
