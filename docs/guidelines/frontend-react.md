# Frontend React Guidelines (Phase 4A)

Practical rules for the Phase 5 React dashboard. High-level stack, UX, and API contract checks live in [frontend.md](./frontend.md); this file covers React patterns, frontend layering, and dependency injection. Test naming and coverage rules live in [testing.md](./testing.md).

## 1. React anti-patterns to avoid

### 1.1 Stale state updates
When the next state depends on the previous state, pass an updater function. A value read from the render closure can be stale after batched updates or inside async callbacks.
\`\`\`tsx
// Bad: uses the page captured when the handler was created
setPage(page + 1);

// Good: always computed from the latest state
setPage((prev) => prev + 1);
\`\`\`

### 1.2 Derived state synced in useEffect
Compute values that can be derived from props or state during render. Syncing them with \`useEffect\` adds an extra render and lets the two copies drift apart.
\`\`\`tsx
// Bad: mirrors derived data into state
const [isEmpty, setIsEmpty] = useState(false);
useEffect(() => setIsEmpty(rows.length === 0), [rows]);

// Good: derive during render (useMemo only when the computation is expensive)
const isEmpty = rows.length === 0;
\`\`\`
\`useEffect\` is for synchronizing with external systems (subscriptions, timers, network requests), and its cleanup undoes that work.

### 1.3 Race conditions on async fetches
Search, filter, and pagination can start a new request before the previous one finishes. Pass an \`AbortController\` signal to Axios and abort the previous request when the query changes or the component unmounts, so a slow older response never overwrites a newer result (TDD 7.6).
\`\`\`tsx
// Bad: whichever response arrives last wins
useEffect(() => {
  adminApi.listTransactions(query).then((res) => setRows(res.data));
}, [query]);

// Good: the previous request is aborted on change or unmount
useEffect(() => {
  const controller = new AbortController();
  adminApi
    .listTransactions(query, { signal: controller.signal })
    .then((res) => setRows(res.data))
    .catch((err) => {
      if (!axios.isCancel(err)) setError(toMessage(err));
    });
  return () => controller.abort();
}, [adminApi, query]);
\`\`\`
Ignore cancellation errors; they are expected and never shown as failures.

### 1.4 Unstable list keys
Use the stable entity id as the key. Array indexes shift when pages, filters, or sorting change, which makes React reuse the wrong row.
\`\`\`tsx
// Bad
{rows.map((tx, index) => <TransactionRow key={index} tx={tx} />)}

// Good
{rows.map((tx) => <TransactionRow key={tx.id} tx={tx} />)}
\`\`\`
For Ant Design \`Table\`, set \`rowKey="id"\`.

### 1.5 Unstable effect dependencies and direct state mutation
- Do not create new objects or arrays inline in a dependency array; they differ on every render and re-run the effect forever. Depend on primitive fields, or memoize the object.
- Never mutate state in place (\`rows.push(x)\`, \`user.role = "ADMIN"\`); React compares references and may skip the render. Create a new array or object.

\`\`\`tsx
// Bad: new object every render, and in-place mutation
useEffect(() => { load({ page, search }); }, [{ page, search }]);
rows.push(newRow);
setRows(rows);

// Good
useEffect(() => { load({ page, search }); }, [page, search]);
setRows((prev) => [...prev, newRow]);
\`\`\`

## 2. Readable layered frontend structure

\`\`\`
frontend/src/
  pages/        Route-level composition (LoginPage, OverviewPage, TransactionsPage)
  components/   Presentational UI: props in, events out (layout, tables, charts, states)
  hooks/        Stateful orchestration and data fetching (useAdminTransactions, useAnalytics)
  services/     Axios HTTP client, API modules (auth, admin), token storage
  context/      ServicesProvider (DI container) and AuthContext
  types/        API contracts matching docs/openapi.yaml
\`\`\`

| Layer | May depend on | Must not contain |
|---|---|---|
| pages/ | components, hooks, context, types | Axios, \`localStorage\`, query building logic |
| components/ | components, types (and context for auth display only) | Axios, \`localStorage\`, data fetching |
| hooks/ | services (through \`useServices()\`), context, types | JSX, direct Axios imports |
| context/ | services, types | Page layout, table logic |
| services/ | types, Axios | React components or hooks |
| types/ | nothing | Runtime code |

**Dependency direction:** \`pages/components -> hooks/context -> services/types\`. Only \`services/\` talks to Axios, and only the \`TokenStorage\` implementation in \`services/\` touches \`localStorage\`.

## 3. Dependency injection for key services

Small interfaces describe what the UI needs; concrete Axios and \`localStorage\` code implements them.

\`\`\`ts
// services/token-storage.ts
export interface TokenStorage {
  getToken(): string | null;
  setToken(token: string): void;
  clearToken(): void;
}

// services/admin-api.ts (auth and reports services follow the same shape)
export interface AdminApi {
  listTransactions(query: AdminTransactionsQuery, options?: { signal?: AbortSignal }): Promise<PaginatedTransactions>;
  getAnalyticsSummary(query: AnalyticsSummaryQuery, options?: { signal?: AbortSignal }): Promise<AnalyticsSummary>;
  getTopUsers(options?: { signal?: AbortSignal }): Promise<TopUser[]>;
}

// context/services-context.tsx
export interface Services {
  authApi: AuthApi;
  adminApi: AdminApi;
  tokenStorage: TokenStorage;
}
\`\`\`

**Provider and hook.** \`ServicesProvider\` sits at the app root and supplies the real implementations by default. Components and hooks read services through \`useServices()\`.
\`\`\`tsx
const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({ children, value }: { children: ReactNode; value?: Services }) {
  const services = useMemo(() => value ?? createDefaultServices(), [value]);
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices must be used inside ServicesProvider");
  return services;
}
\`\`\`

**Token security (TDD 7.6).** Only the JWT string is stored in \`localStorage\`, and only through \`TokenStorage\` (one fixed key). The hydrated \`user\` object (id, username, role) lives only in \`AuthContext\` memory: set from the \`POST /auth/login\` response and restored on reload through \`GET /auth/me\`. The Axios request interceptor reads the token from \`TokenStorage\`; the response interceptor clears it on 401 and sends the user to /login. \`AuthContext\` reads \`TokenStorage\` through \`useServices()\`.

**Testing with fakes.** Tests build in-memory fakes that implement the same interfaces and pass them as \`value\`, so no module-level \`vi.mock\` of Axios or \`localStorage\` is needed. MSW can still serve HTTP when the real Axios client is under test.
\`\`\`tsx
const fakeTokens = new Map<string, string>();
const tokenStorage: TokenStorage = {
  getToken: () => fakeTokens.get("jwt") ?? null,
  setToken: (t) => void fakeTokens.set("jwt", t),
  clearToken: () => void fakeTokens.delete("jwt"),
};
const adminApi: AdminApi = { ...fakeAdminApi, listTransactions: vi.fn(async () => paginatedFixture) };

render(
  <ServicesProvider value={{ authApi: fakeAuthApi, adminApi, tokenStorage }}>
    <MemoryRouter><TransactionsPage /></MemoryRouter>
  </ServicesProvider>,
);
\`\`\`

## 4. UI library and chart boundary
- **Ant Design (\`antd\`)** supplies layout, navigation, forms, tables, filters, pagination, and feedback (messages, alerts, empty states).
- **MUI X Charts (\`@mui/x-charts\`)** supplies charts only. Import chart components from \`@mui/x-charts\` (for example \`LineChart\`, \`BarChart\`, \`PieChart\`) and never import UI components from \`@mui/material\`, so \`@mui/material\` and Emotion stay scoped to the charts and do not compete with antd styling.
- Chart data comes from \`GET /admin/analytics/summary\` (daily volume, type breakdown) and \`GET /top_users\`; render loading, empty, and error states around each chart.

## 5. Frontend testing and Phase 5 PR checklist
Every \`it\`/\`test\` description carries \`[happy path]\`, \`[unhappy path]\`, or \`[edge case]\` (testing.md section 1). Frontend tests use Vitest, React Testing Library, and MSW (STANDARDS.md section 6).

Phase 5 PR checklist:
- [ ] State updates that depend on previous state use functional updaters.
- [ ] No derived state synced through \`useEffect\`; derived values are computed during render.
- [ ] Every search, filter, pagination, and chart request passes an \`AbortController\` signal and aborts on query change or unmount; cancellation errors are ignored.
- [ ] Dynamic and paginated lists use stable ids as keys (\`rowKey="id"\`).
- [ ] No inline object or array effect dependencies; no in-place state mutation.
- [ ] Folders follow section 2; no Axios or \`localStorage\` calls inside pages or components.
- [ ] Services are read through \`useServices()\`; tests inject fakes with \`<ServicesProvider value={...}>\`.
- [ ] \`localStorage\` holds only the JWT; the user object lives in \`AuthContext\` memory and is restored through \`GET /auth/me\`.
- [ ] Login validation, protected route redirects, the non-admin forbidden screen with Sign Out, and 401 handling (clear token, redirect to /login) work.
- [ ] Charts import only from \`@mui/x-charts\`.
- [ ] Loading, empty, and error states render; inputs and buttons have accessible labels.
- [ ] Every new test is labelled; build, lint, and tests pass.
