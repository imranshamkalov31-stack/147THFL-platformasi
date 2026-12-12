# Security Summary

The 147 THFL Portal was hardened across secrets management, input/XSS sanitization, role-based access control (RBAC), database-layer security policies, and HTTPS/CORS transport protections:

- **Secrets & Credential Removal**: Stripped all hardcoded user passwords and default account secrets from frontend bundles and `seedData.ts`. Client initial state now loads only public school showcase data (`src/data/publicSeed.ts`), while server-side seeding reads `SEED_*_PASSWORD` environment variables or generates high-entropy random credentials (`src/db/seedCredentials.ts`). Replaced hardcoded demo credentials and PIN hints in `LoginView.tsx`, `AdminCabinet.tsx`, and `QuizCenter.tsx`.
- **XSS, Input Sanitization & CSV Safety**: Added shared validation and sanitization utilities (`src/utils/sanitize.ts`) across client inputs and server routes to strip `<script>`, `<style>`, HTML tags, inline `on*=` handlers, and dangerous URI schemes (`javascript:`, `vbscript:`, `data:text/html`). Restricted dynamic news image URLs to strict HTTPS or local `/assets/` paths (`sanitizeSafeImageUrl`), and protected CSV exports (`src/utils/grading.ts`) against spreadsheet formula injection.
- **Role-Based Access Control (RBAC) & Session Isolation**:
  - Replaced unrestricted full-state responses with role-scoped `loadScopedSchoolStateForUser(user)` across `/api/auth/login`, `/api/auth/demo`, `/api/auth/firebase-sync`, and `/api/school/state`.
  - Protected quiz integrity by stripping `accessPin`, `correctIndex`, and explanations from student payloads (`sanitizeQuizForStudent`), adding server-side PIN verification (`POST /api/school/quizzes/verify-pin`) and post-attempt review (`GET /api/school/quizzes/:id/review`), and enforcing server-side grading on `POST /api/school/quizzes/attempt`.
  - Authenticated `POST /api/mind-ai/chat` with `requireAuth`, deriving the user role and identity exclusively from the verified session.
  - Hardened WebSocket `/ws` with an origin check, a 5-second token handshake (`{ type: 'auth', token }`), canonical server-stamped sender identity, and targeted delivery exclusively to sender and recipient sockets.
  - Scoped `dbMarkNotificationRead` to the authenticated user's notifications and cleared all sensitive arrays from memory on logout.
- **Database Protection (PostgreSQL RLS & Firestore Security Rules)**:
  - Authored `src/db/rls-policies.sql` enabling `ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` across all 25 tables, backed by `withUserDbContext` in `src/db/index.ts`.
  - Authored `firebase-blueprint.json` and `firestore.rules` with a default-deny catch-all, verified email checks, PII subcollection isolation, strict payload validation, and deployed the rules to the project's Firestore instance.
- **HTTPS, CORS & Security Headers**: Enabled proxy trust, disabled `x-powered-by`, added production HTTP-to-HTTPS redirection, enforced strict origin allowlisting (blocking disallowed cross-origin API and WebSocket requests), added sliding-window rate limiters on auth/PIN/AI endpoints, and configured iframe-compatible security headers (`Content-Security-Policy` with `frame-ancestors`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security` in production, without `X-Frame-Options`).

## PoC Verification

All checks below were executed directly against the compiled workspace and live Node/Express server (`createConfiguredApp`) with Cloud SQL connected:

1. **Production Bundle Secret Scan & Dependency Audit**:
   - `npm run build` (`vite build`) succeeded cleanly (`dist/` generated).
   - `grep -rnE 'Admin147!|Sagird147!|Muellim147!|Valideyn147!|147THFL!' dist/` returned zero matches (`CLEAN_DIST`).
   - `bun audit --json` reported zero direct high/critical issues and one pre-existing moderate transitive advisory in `esbuild <=0.24.2` (pulled by `drizzle-kit`).
2. **TypeScript & Applet Build Verification**:
   - `tsc --noEmit` (`lint_applet`) passed with exit code 0.
   - `compile_applet` succeeded with zero errors.
3. **Live Security & RBAC Assertion Suite**:
   - Verified `sanitizePlainText`, `sanitizeSafeImageUrl`, `sanitizeCsvCell`, `isValidEmail`, `isValidId`, and `verifyPortalSessionToken` tamper rejection.
   - Verified security headers on `/api/health` (`x-content-type-options: nosniff`, `content-security-policy` with `frame-ancestors`, absence of `x-frame-options`).
   - Verified disallowed cross-origin request (`Origin: https://evil-attacker.example`) returned HTTP `403`.
   - Verified unauthenticated requests to `/api/school/state`, `/api/chat/messages`, `/api/mind-ai/chat`, `/api/school/quizzes/verify-pin`, and `/api/school/quizzes/quiz_1/review` returned HTTP `401`.
   - Verified unauthenticated WebSocket `/ws` chat frames returned `auth:error` and closed with code `4001`, and disallowed origins were rejected during upgrade.
   - Verified live Cloud SQL student login returned zero `auditLogs`, only the student's own grades, stripped `accessPin: undefined`, and `correctIndex: -1` on quizzes; verified wrong quiz PIN returned HTTP `403`, student access to `/api/school/users` returned HTTP `403`, authenticated `/ws` handshake returned user-scoped `chat:init`, and `ENABLE_DEMO_LOGIN=false` blocked `/api/auth/demo` with HTTP `403`.
4. **Firestore Rules Deployment**:
   - Deployed `firestore.rules` via `fax.DeployRules` with zero syntax/deployment errors.
