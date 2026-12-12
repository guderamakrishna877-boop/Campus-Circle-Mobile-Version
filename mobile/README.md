# Campus Circle — Mobile (Expo)

React Native + Expo (SDK 58) + TypeScript client for the Campus Circle
backend. **Android & iOS, feature parity with the web app.**

- Full docs: [`../docs/mobile-feature-parity.md`](../docs/mobile-feature-parity.md)
- Implementation report: [`../docs/mobile-implementation-report.md`](../docs/mobile-implementation-report.md)

## Quick start (Windows CMD / macOS / Linux)

```bat
cd mobile
copy .env.example .env.local      REM macOS/Linux: cp .env.example .env.local
REM set EXPO_PUBLIC_API_BASE_URL to your server (see comments in .env.example)
npm install
npm run start                     REM Expo dev server
npm run android                   REM or: npm run ios / press a in the terminal
```

Backend must be running, e.g. `cd ../server && uvicorn src.main:app --port 8000`.

## Quality gates

```bat
npm run typecheck    REM npx tsc --noEmit
npm run lint         REM npx expo lint
npm test             REM npx jest (41 unit tests)
```

All three must pass before merging.

## Environment

| Variable | Where | Notes |
|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | `mobile/.env.local` (dev), EAS/CI (release) | Base URL **including** `/api/v1`, HTTPS in production. Release builds throw at startup if missing. |

Never put server secrets in `EXPO_PUBLIC_*` variables — they ship in the
bundle. Access tokens live in SecureStore, not AsyncStorage.

## Layout

```
src/app       expo-router routes (tabs, auth stack, dynamic detail screens)
src/api       axios client + typed functions for all 68 backend endpoints
src/features  feature modules (one folder per domain)
src/components ui primitives, tab bar, toast/confirm
src/theme     design tokens + useTheme (light/dark)
src/types     TypeScript mirrors of FastAPI schemas
src/validation zod mirrors of server validation rules (unit-tested)
```

## Builds

See §6 of the implementation report for Windows CMD instructions
(APK/AAB via `gradlew`, iOS via EAS or macOS, release env vars).
