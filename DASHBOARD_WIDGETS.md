# DevFlow Customizable Dashboard Widget System

## 1. Widget Registry Architecture
The dashboard uses a centralized, extensible widget registry on both client and server:
- **Client pure catalog & validation** ([`client/src/features/dashboard/widgetCatalog.js`](client/src/features/dashboard/widgetCatalog.js)):
  - Defines `BUILTIN_WIDGET_DEFINITIONS` and `createWidgetRegistry()`.
  - Validates every widget definition (`id`, `title`, `description`, `category`, `defaultConfig`, `supportedConfig`) at registration time and rejects duplicates or invalid IDs.
  - Exposes pure layout operations: `validateLayoutWidgets`, `addWidgetToLayout`, `removeWidgetFromLayout`, `reorderWidgets`, `moveWidgetByOffset`, and `updateWidgetConfigInLayout`.
- **Client component map** ([`client/src/features/dashboard/widgets/widgetComponents.jsx`](client/src/features/dashboard/widgets/widgetComponents.jsx)):
  - Maps validated widget IDs to React components via `resolveWidgetComponent(widgetId)`.
  - If an unknown or unregistered widget ID is encountered, [`UnsupportedWidgetFallback`](client/src/features/dashboard/widgets/UnsupportedWidgetFallback.jsx) renders safely instead of crashing the dashboard.
- **Backend catalog & Zod schema** ([`server/src/config/dashboard-widgets.js`](server/src/config/dashboard-widgets.js)):
  - Authoritatively validates widget IDs, uniqueness, non-empty array constraints, and per-widget config schemas before persisting to PostgreSQL.

## 2. Available Widgets

| ID | Title | Category | Default Layout | Supported Configuration |
| --- | --- | --- | --- | --- |
| `project-overview` | Project Overview | Workspace | Included (wide) | `showArchived` (`boolean`) |
| `my-tasks` | My Tasks | Execution | Included | `limit` (`1..20`), `showCompleted` (`boolean`) |
| `recent-activities` | Recent Activities | Collaboration | Catalog | `limit` (`1..20`) |
| `team-members` | Team Members | Collaboration | Catalog | `limit` (`1..20`) |
| `task-statistics` | Task Statistics | Analytics | Included | `timeframe` (`7d` \| `30d` \| `90d`) |
| `upcoming-deadlines` | Upcoming Deadlines | Planning | Included | `daysAhead` (`1..90`), `limit` (`1..20`) |

## 3. Component Structure
- [`client/src/api/client.js`](client/src/api/client.js) — Shared JSON API client using relative `/api/v1` (or `VITE_API_BASE_URL`), with structured `ApiError` and no `localStorage` auth storage.
- [`client/src/features/dashboard/dashboard.api.js`](client/src/features/dashboard/dashboard.api.js) — Dashboard API helpers (`fetchWidgetCatalog`, `fetchDashboardPreferences`, `saveDashboardPreferences`, `resetDashboardPreferences`).
- [`client/src/features/dashboard/DashboardPage.jsx`](client/src/features/dashboard/DashboardPage.jsx) — `/dashboard` route managing loading skeletons, `DndContext` drag-and-drop (mouse, touch, keyboard), API error/retry states, save recovery, and state synchronization.
- [`client/src/features/dashboard/CustomizationPanel.jsx`](client/src/features/dashboard/CustomizationPanel.jsx) — Searchable widget catalog, duplicate prevention (`Added` state), empty filter state, `Save layout`, and `Reset defaults` with confirmation dialog.
- [`client/src/features/dashboard/WidgetCard.jsx`](client/src/features/dashboard/WidgetCard.jsx) — Sortable widget card with drag handle, keyboard move buttons (`←`/`→`), per-widget config controls, and empty-dashboard-safe remove button.
- [`client/src/features/dashboard/widgets/`](client/src/features/dashboard/widgets/) — Individual widget views + `UnsupportedWidgetFallback.jsx`.

## 4. API Integration & Preference Persistence
All routes live under `/api/v1/dashboard` ([`server/src/routes/dashboard.routes.js`](server/src/routes/dashboard.routes.js)):
- `GET /api/v1/dashboard/widgets` — Returns read-only catalog metadata.
- `GET /api/v1/dashboard/preferences` *(protected by `requireAuth`)* — Loads the authenticated user's saved layout from `DashboardPreference` (or returns defaults when none exists).
- `PUT /api/v1/dashboard/preferences` *(protected by `requireAuth` + Zod `validateRequest`)* — Validates and saves `{ widgets: [{ id, config }] }` scoped exclusively to `req.user.id`.
- `DELETE /api/v1/dashboard/preferences` *(protected by `requireAuth`)* — Deletes the user's custom preference row and returns the default layout.

### Database Schema
Added `DashboardPreference` in [`server/prisma/schema.prisma`](server/prisma/schema.prisma) and migration [`server/prisma/migrations/20261210160000_add_dashboard_preferences/migration.sql`](server/prisma/migrations/20261210160000_add_dashboard_preferences/migration.sql) with a unique `userId` foreign key to `User(id)` (`onDelete: Cascade`) and JSONB `layout`.

## 5. Validation Rules
- **Non-empty dashboard:** Both client and server reject removing the last widget or saving an empty `widgets` array (`>= 1` widget required).
- **No duplicates:** Duplicate widget IDs are disabled in `CustomizationPanel`, blocked in `addWidgetToLayout`, and rejected with HTTP `400` by `dashboardPreferencesBodySchema`.
- **Supported IDs & configs only:** Unknown widget IDs are rejected with HTTP `400` on write and gracefully fall back / sanitize on read.
- **Authoritative authorization:** `requireAuth` derives `req.user.id` from the verified JWT and active DB `User` record; any `userId` sent in the request body or query is ignored.

## 6. Testing Instructions
Run all client and server tests from the repository root (`DevFlow-Collaborative-Project-Management-Platform/`):
```bash
npm test
```
Test files covering this feature:
- `client/test/widgetCatalog.test.js` — Registry extensibility, add/remove/reorder, duplicate/unsupported/empty-dashboard guards, config normalization.
- `client/test/dashboardIntegration.test.js` — Shared API client conventions, persistence round-trip, reset, API/auth error states, SSR component rendering, and responsive CSS grid checks.
- `server/tests/dashboard-preferences.test.js` — Express HTTP integration tests for auth enforcement (`401`), per-user isolation, validation (`400`), persistence (`PUT`/`GET`), and reset (`DELETE`).

## 7. How to Add Future Widgets
1. Add the widget definition (`id`, `title`, `description`, `category`, `defaultConfig`, `configSchema`) to `DASHBOARD_WIDGET_CATALOG` in [`server/src/config/dashboard-widgets.js`](server/src/config/dashboard-widgets.js).
2. Add the matching definition (`id`, `title`, `description`, `category`, `defaultSpan`, `defaultConfig`, `supportedConfig`) to `BUILTIN_WIDGET_DEFINITIONS` in [`client/src/features/dashboard/widgetCatalog.js`](client/src/features/dashboard/widgetCatalog.js) (or register dynamically via `widgetRegistry.register(...)`).
3. Create the React widget component under `client/src/features/dashboard/widgets/` and register it in `COMPONENT_MAP` inside [`client/src/features/dashboard/widgets/widgetComponents.jsx`](client/src/features/dashboard/widgets/widgetComponents.jsx).
4. Add unit/integration test coverage in `client/test/` and `server/tests/`, then run `npm run lint`, `npm run build`, and `npm test`.
