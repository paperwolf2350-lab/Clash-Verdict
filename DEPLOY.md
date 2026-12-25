# Deploying CLASH VERDICT

CLASH VERDICT ships as a single production Node server (`server/index.mjs`) that serves both the built React frontend (`dist/`) and the protected `/api/*` endpoints so your `GEMINI_API_KEY` is **never exposed to browsers**.

## Built-In Budget Protection
Every deployed instance enforces 4 layers of cost protection automatically:
1. **1,033+ Precached Fighters (\$0 runtime):** 95%+ of searches never hit Gemini at all.
2. **Shared Server Cache (`data/shared-cache.json`):** Any new fighter scouted by one visitor is immediately cached for *all* visitors.
3. **Per-IP Rate Limits:** Default `5` new scouts/hour, `12`/day, and `2` verse fills/day per IP. (All local/cached 1v1s, Tournaments, Fair Fights, and Solo-the-Verse runs remain 100% unlimited.)
4. **Global Kill-Switch Caps:** Default `MAX_DAILY_AI_CALLS=200` (~\$0.15/day max) and `MAX_MONTHLY_USD=5.00`. If reached, the site stays 100% online using the cached roster.

---

## Option 1: Deploy to Render (Easiest, Free Tier)
1. Push this folder (`versus-arena`) to a GitHub repo (`.env` is already in `.gitignore`, so your key stays private).
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** (or **Web Service**) and connect your repo.
3. Render auto-reads `render.yaml` (`npm ci && npm run build` → `npm start`).
4. In Render's **Environment** tab, add `GEMINI_API_KEY` and click **Deploy**.
   *(Optional: attach a Persistent Disk mounted at `/opt/render/project/src/data` if you want `data/shared-cache.json` to survive redeploys.)*

## Option 2: Deploy to Railway or Fly.io
- **Railway:** New Project → Deploy from GitHub Repo → add `GEMINI_API_KEY` in Variables. Railway automatically builds with `Dockerfile` and serves on `$PORT`.
- **Fly.io:** Run `fly launch` in this folder, then `fly secrets set GEMINI_API_KEY=your_key_here`.

## Local Production Test
```powershell
npm run build
npm start
```
Then open `http://localhost:8787` — the top bar will show **Server AI: Protected**.
