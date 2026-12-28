# Budgeteer

Plan your pay, track spending and watch your savings grow.

- `npm run dev`, `npm test`, `npm run build`
- `npm run icons` redraws the app icons from `icon.svg`

## Releasing

Raise the version with `npm version minor --no-git-tag-version` (or `patch`) before every push to `main`. Pushing tests, builds and publishes to GitHub Pages. The update check compares version numbers, so an unchanged number hides the update.

## Privacy

There is no server. The budget is encrypted on the device (AES-256-GCM, passcode through PBKDF2, or a passkey's PRF secret), and the page's security policy blocks requests to anywhere but its own files. See `src/lib/vault.ts`.
