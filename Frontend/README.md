# JoyChat — Frontend

## Chạy local

```bash
npm ci --legacy-peer-deps   # @emoji-mart/react chưa khai báo peer React 19
npm run dev                 # http://localhost:5173
npm run build               # tsc -b && vite build
npm run lint
npm test                    # vitest run
npm run test:watch
```

## Biến môi trường

Copy `.env.example` thành `.env.local` (được git ignore) và điền giá trị thật.
Các biến `VITE_*` bị nhúng vào bundle, **không commit secret**. Credential TURN cũ
đã bị xóa khỏi `.env.development` / `.env.production` và cần được rotate ở dịch vụ TURN.

## Cấu trúc

Cấu trúc feature-first (dùng alias `@/*` = `src/*`):

- `src/app` — `App.tsx`, router shell, sidebar, socket store chung.
- `src/features/<auth|chat|call|friends|profile>` — mỗi feature có riêng `components/`, `pages/`, `store/`, `services/`, `hooks/`.
- `src/shared` — `ui/` (primitive shadcn), `components/`, `lib/`, `hooks/`, `store/`, `types/` dùng chung.
- `src/shared/lib/axios.ts` — interceptor refresh token.
- `src/shared/lib/conversationPagination.ts` — sort/dedupe/guard cursor phân trang hội thoại.
- `src/shared/lib/callSessionGuards.ts` — guard không gửi summary sau force-logout.

Checklist refactor: `FRONTEND_REFACTOR_CHECKLIST.md`.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
