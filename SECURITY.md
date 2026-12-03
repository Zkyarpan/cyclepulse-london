# Security

## Reporting a vulnerability

The repository is private and the app is not yet deployed. If you have access and find a security issue, report it privately to the repository owner through GitHub (a private message or a [private security advisory](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/creating-a-repository-security-advisory) once advisories are enabled). Don't open a public issue. Include steps to reproduce and the affected commit.

## Threat model in brief

CyclePulse has no accounts, payments, user-generated content or database. Its main risks are:

| Risk | Mitigation |
|---|---|
| Leaking the TfL API key | `TFL_APP_KEY` is read only in `lib/tfl/client.ts`, which imports `server-only`. It never has a `NEXT_PUBLIC_` prefix and is never logged. |
| Upstream outage or a malformed TfL payload | 10 s timeout. Every record is validated, and invalid records are dropped and counted. Failures render an explicit unavailable state and are not cached. |
| Overloading TfL through our API routes | `/api/stations` is served from the shared 60 s server cache with `s-maxage=30`, so client traffic doesn't increase upstream calls. `/api/places` validates the query (2–60 safe characters, else `400`) and caches each query's result for a day. |
| Agent misuse or prompt injection | There is no language model. Requests are matched by fixed rules, and every tool validates its input with zod before running. Tools only read public TfL data; none performs external actions such as hiring a bike or paying. |
| Clickjacking, MIME sniffing, referrer leakage | Response headers in `next.config.ts`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`. `X-Powered-By` is disabled. |
| Over-broad browser permissions | `Permissions-Policy` allows geolocation for this origin only, and disables camera and microphone. |
| Location privacy | Geolocation runs only after a user action ("Near me", a request for something near you, "Use my location" in the journey planner, or a palette action that adds `?locate=1`). It is a one-off reading (no tracking), stays in the browser, is used only for straight-line distances, and is never sent to our server or the tile provider. See `/privacy`. |
| Local data | Preferences and saved commutes live in `localStorage`, are validated with zod on read (invalid data is ignored), and never leave the browser. Commutes cannot store a device location. Settings can delete them. |
| Third-party requests | The maps load tiles, fonts and sprites from `tiles.openfreemap.org` (no key, no cookies). No other third-party origins are contacted. |
| Supply chain | Dependencies are pinned in `package-lock.json`, CI installs with `npm ci`, and the dependency set is kept small. |

A Content Security Policy is planned for the deployment milestone. It must allow `https://tiles.openfreemap.org` (connect-src, img-src), module workers from our own origin (`worker-src 'self' blob:`, as MapLibre may wrap its worker in a blob URL) and Next.js inline scripts, and will be tested against all three before it is enabled.

## Secrets handling

- Copy `.env.example` to `.env.local` locally. `.gitignore` ignores every `.env*` file except the example.
- In hosting, set secrets as environment variables in the provider's dashboard (for example, Vercel project settings). Never put them in source code.
- If a key is ever committed, rotate it at the TfL API portal first. Then remove it from history.
