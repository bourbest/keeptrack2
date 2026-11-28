# KeepTrack

```sh
pnpm install
pnpm dev
```

`pnpm dev` starts the API (local `mongod`, fictitious seed) and Vite. Sign-in: `admin`, `intervenant`, `saisie` or
`coordo`, password `ok`; `pnpm dev:reset` restores the seed. After Ctrl+C, pnpm returns before `dev:server` has stopped
its `mongod`: wait a second before running `pnpm dev` again.

Deployment: [`doc/deploiement.md`](doc/deploiement.md).
