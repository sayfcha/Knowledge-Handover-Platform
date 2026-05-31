# Relay — Desktop (.exe)

Packages the whole app (web UI **+** API) into **one self-contained Windows executable**.
No Node install needed on the target machine. Double-click → it starts a local server and
opens Relay in the default browser.

## Build it

From this folder:

```bash
npm install
npm run make
```

That runs four steps and produces **`build/Relay.exe`** (~56 MB):

1. builds the web app as a single inlined `index.html`,
2. embeds that HTML into the server,
3. bundles the server with esbuild,
4. packages it into a Windows `.exe` with `pkg`.

## Run it

1. Copy **`Relay.exe`** wherever you like.
2. *(Optional, for AI features)* put a **`.env`** file next to it:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   RELAY_MODEL=claude-sonnet-4-6
   ```
   (Rename the generated `build/.env.example` to `.env`.)
3. Double-click **`Relay.exe`**. A console window stays open (close it to quit) and your
   browser opens at `http://localhost:8787`.

Without a key it still runs fully in **deterministic mode** — the AI toggle and the
"Explain & where to verify" button just won't appear.

> Change the port with `PORT=...` in the `.env` if 8787 is taken.

## Notes
- It's a normal browser window (not a floating OS overlay). For a native always-on-top
  overlay over other apps, that's the Electron path.
- Only Windows x64 is built here. For macOS/Linux, change the `--targets` in
  `scripts/make.mjs` (e.g. `node22-macos-arm64`, `node22-linux-x64`).
