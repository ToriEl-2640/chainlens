# Coding Conventions

- TypeScript `strict` on. No `any`; use `unknown` and narrow with Zod.
- Domain logic lives in pure functions in `shared` or `web/src/domain`, with no React or network imports.
- Validate at boundaries: upstream responses, route params, LocalStorage reads, JSON imports, forms.
- Feature folders own their components, hooks and tests. Shared UI goes in `components/`.
- Names: `camelCase` functions, `PascalCase` components and types, `kebab-case` file names except components.
- Errors: throw typed errors in the server, map them once in the error middleware. Never leak internals to clients.
- No secrets in code, tests or fixtures. Tests use a clearly fake key such as `test-key-not-real`.
- Comments explain why, not what. Keep functions small and single-purpose.
- Commits: imperative, scoped (`feat(server): add pool route`). Do not commit `.env`, build output or `node_modules`.
- Do not mark a task done in `tasks.md` until its tests pass.
