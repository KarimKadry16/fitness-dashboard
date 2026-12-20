# Setup guide: VS Code + Claude Code + GitHub + live deploy

Follow these steps once, in order. Total time is about 20–30 minutes. Commands go in a terminal: in VS Code, open one with **Terminal → New Terminal** (Ctrl+` on Windows/Linux, Cmd+` on Mac).

---

## Part 1: Install the tools

| Tool | Get it | Check it works |
|---|---|---|
| **VS Code** | https://code.visualstudio.com | — |
| **Node.js 20 or newer** (LTS) | https://nodejs.org | `node -v` |
| **Git** | https://git-scm.com/downloads | `git --version` |
| **GitHub CLI** | https://cli.github.com | `gh --version` |
| **GitHub account** | https://github.com/signup | — |

Windows tip: after installing, **close and reopen VS Code** so the terminal picks up the new tools.

Tell Git who you are (once per computer):

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## Part 2: Add Claude Code to VS Code

1. In VS Code press **Ctrl+Shift+X** (Mac: **Cmd+Shift+X**) to open Extensions.
2. Search **Claude Code** and install the one published by **Anthropic**.
3. Click the Claude icon (spark) in the sidebar or editor toolbar and **sign in** with your Claude account. It needs a paid Claude plan (Pro, Max, Team or Enterprise) or a Claude Console account.
4. Optional: to also run `claude` in the VS Code terminal (needed for Part 5), install the CLI:
   - Mac / Linux: `curl -fsSL https://claude.ai/install.sh | bash`
   - Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`

Docs: https://code.claude.com/docs/en/vs-code

## Part 3: Open the project and run it locally

1. Unzip `fitness-dashboard.zip` somewhere easy, e.g. `Documents/fitness-dashboard`.
2. In VS Code: **File → Open Folder…** and choose that folder. Click **Trust** if asked.
3. In the terminal:

```bash
npm install
npm run dev
```

4. Open the address it prints (usually http://localhost:5173). The app is running. Stop it any time with **Ctrl+C**.

## Part 4: Put it on GitHub

```bash
gh auth login                # choose: GitHub.com → HTTPS → Login with a web browser
git init -b main
git add .
git commit -m "Fuel & Move MVP"
gh repo create fitness-dashboard --private --source=. --push
```

Your code is now at `https://github.com/<your-username>/fitness-dashboard`.

> Want the repo public instead? Use `--public`. **GitHub Pages on a private repo needs a paid GitHub plan (Pro/Team).** On a free account, either make the repo public (your *data* is never in the repo; it stays in your browser) or use Vercel/Netlify (Part 6B), which deploy private repos for free.

## Part 5 (optional): Let Claude work in GitHub too

This lets you write `@claude` on an issue or pull request and have Claude make the change.

```bash
claude
```

Then at the Claude prompt type `/install-github-app` and follow the prompts: a browser page opens to install the Claude GitHub App on your repo, then it sets up a workflow and secret. You need admin rights on the repo (you have them on your own repo). These runs use your GitHub Actions minutes.

Docs: https://code.claude.com/docs/en/github-actions

## Part 6: Deploy (pick ONE)

### 6A. GitHub Pages (already set up in this project)

The file `.github/workflows/deploy.yml` builds and publishes the app on every push to `main`.

1. On GitHub open your repo → **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Go to the **Actions** tab → **Deploy to GitHub Pages** → **Run workflow** (or just push any change).
4. When it turns green, your app is live at `https://<your-username>.github.io/fitness-dashboard/`.

### 6B. Vercel (works with private repos on the free plan)

1. Go to https://vercel.com → **Sign up with GitHub**.
2. **Add New → Project** → import `fitness-dashboard`.
3. It detects Vite automatically (build `npm run build`, output `dist`). Click **Deploy**.
4. If you use Vercel, delete `.github/workflows/deploy.yml` so you don't deploy twice.

## Part 7: Your daily loop

1. Open the folder in VS Code and open the Claude panel.
2. Ask for a change, e.g. *"Add a water intake tracker to the Today page"*.
3. Review the diff Claude shows, accept it, check it with `npm run dev`.
4. Ship it:

```bash
git add .
git commit -m "Add water tracker"
git push
```

About a minute later the live site updates.

---

## Install it on your phone

Open the live URL on your phone → **Share → Add to Home Screen** (iPhone) or **⋮ → Add to Home screen** (Android).

## Important: where your data lives

Your logs are saved in the browser you use (localStorage). Your laptop and your phone each keep their **own** separate data. Use **Goals → Export backup** often, and **Import backup** to move data between devices. Clearing browser data erases it. A cloud database with sign-in (e.g. Supabase) is the natural next step if you want sync. See `README.md` → Roadmap.

## Troubleshooting

| Problem | Fix |
|---|---|
| `npm` / `git` / `gh` "not recognized" | Restart VS Code (or your computer) after installing. |
| GitHub Pages shows 404 | Settings → Pages → Source must be **GitHub Actions**; check the Actions tab for a red ❌ and open it for the error. |
| Pages not offered on private repo | Make the repo public (Settings → General → Danger Zone → Change visibility) or use Vercel. |
| Blank page after deploy | Make sure `base: './'` is still in `vite.config.ts`. |
| `/install-github-app` fails | Run `gh auth login` first, or follow the manual setup in the docs link above. |
