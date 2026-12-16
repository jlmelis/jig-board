# Scaffolding jig-board

The kit on the `scaffold-kit` branch holds everything except what npm generates.
These steps create the Vite app on `main`, lay the kit over it and check that every
gate passes before jig's first run. About 10 minutes. Needs Node 22+, git, gh, jig.

## 1. Create the app

```bash
git clone https://github.com/jlmelis/jig-board.git && cd jig-board
npm create vite@latest . -- --template react-ts
# If asked about rolldown or "install and start now": answer No.
npm install
npm install react-router hono @hono/node-server better-sqlite3
npm install -D tailwindcss @tailwindcss/vite tsx vitest jsdom @testing-library/react \
  @types/node @types/better-sqlite3 prettier knip
```

## 2. Lay the kit over it

```bash
git fetch origin scaffold-kit
git checkout origin/scaffold-kit -- .
git rm -rq --cached intents && mkdir -p .jig && mv intents .jig/intents
rm -rf src/assets src/App.css public/vite.svg
```

## 3. Scripts and TypeScript project

```bash
npm pkg delete scripts.dev scripts.preview
npm pkg set scripts.dev:web="vite" scripts.dev:api="tsx watch server/index.ts" \
  scripts.start="tsx server/index.ts" scripts.typecheck="tsc -b" scripts.lint="eslint ." \
  scripts.format="prettier --write ." scripts.format:check="prettier --check ." \
  scripts.test="vitest run" scripts.knip="knip"
node -e "const f='tsconfig.json',fs=require('fs'),c=JSON.parse(fs.readFileSync(f));c.references.push({path:'./tsconfig.server.json'});fs.writeFileSync(f,JSON.stringify(c,null,2)+'\n')"
npm run format
```

## 4. Every gate must pass on the empty app

```bash
npm run typecheck && npm run lint && npm run format:check && npm test && npm run knip && npm run build
```

If one fails, fix it now, by hand or with Claude Code: a scaffold that jig's
first run has to repair measures the wrong thing. The likeliest spots are knip
flagging a template leftover (remove it, or add it to `ignoreDependencies` in
`knip.json`) and version differences in `vite.config.ts`. Then try it:

```bash
npm run dev:api -- ~/code    # one terminal
npm run dev:web              # another: http://localhost:5173, toggle your OS theme
```

## 5. jig, then commit

```bash
jig init      # adds .jig/Containerfile and .gitignore lines; keeps the kit's config
jig image     # once per machine (podman)
git add -A && git commit -m "Scaffold jig-board" && git push origin main
git push origin --delete scaffold-kit
```

## Running the intents

The intents are in `.jig/intents/` (gitignored), numbered in build order. Run one,
review and merge its PR, `jig sync`, then the next, since each builds on `main`:

```bash
jig run .jig/intents/00-app-shell.md
```

To compare builders, run some with `-p deepseek`. After a few merges, `jig stats`
starts showing numbers; most signals need 10 runs before they fire.
