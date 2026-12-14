# Frontend Review Guidelines

Consult this checklist after every frontend commit before moving on.

## 1. Components and UI
- Verify Ant Design (`antd`) components, responsive layouts, accessible labels, and clean loading, empty, and error states.

## 2. State Management
- Confirm JWT storage stays minimal (`localStorage` holds only the JWT; user profile stays in `AuthContext` memory).
- Verify request cancellation (`AbortController`) on search, filter, and pagination queries to avoid stale-response races.

## 3. API Integration
- Confirm all HTTP calls go through the centralized Axios client with proper base URL, Authorization header injection, and consistent 401/403/5xx handling.

## 4. Authentication Flow
- Verify username/password login, protected route redirects for unauthenticated users, forbidden handling for non-admin users, and Sign Out clearing auth state cleanly.

## 5. Charts and Visuals
- Confirm MUI X Charts (`@mui/x-charts`) visualizations render accurately from live API data (including `GET /top_users` and zero-filled daily volume) and handle empty datasets cleanly.

## 6. Pagination, Search, and Filtering
- Verify server-driven pagination (`page`, `limit`, `total`, `totalPages`), search, type/date filters, and reset-to-page-1 behavior when filter criteria change.
