# Wish2Dev AI Gateway – Dashboard für LiteLLM

Ein whitelabel-fähiges Dashboard, das die wichtigsten Bereiche einer [LiteLLM](https://github.com/BerriAI/litellm)-Instanz kompakt darstellt – ohne dass Endanwender Zugriff auf das LiteLLM-Admin-UI benötigen.

| Bereich | Inhalt |
|---|---|
| **Dashboard** | Ausgaben mit Trend & Vorperiodenvergleich, Anfragen, Tokens, Erfolgsquote, Ø Antwortzeit, Ausgaben pro Tag nach Modell, Budget-Warnungen, Top-Modelle/-Teams/-Keys, Bestandszahlen |
| **Nutzung** | Alle KPIs aus LiteLLM (Kosten, Anfragen, Erfolg/Fehler, Input-/Output-Tokens, Cache-Read/-Write, Latenz, Ø Kosten pro Anfrage) mit Tagesverläufen und Aufschlüsselung nach Modell, Provider, API-Key, Team, User, Endpunkt und MCP-Server · Modellfilter · CSV-Export |
| **Spending** | Budgets von Teams, Usern und API-Keys inkl. Auslastung und Reset-Zeitraum · Budgets setzen/ändern · frei wählen, auf welchem Team/User/Key ein Budget liegt · zusätzliche Modell-Budgets |
| **Guardrails** | Alle in LiteLLM vorhandenen Guardrails · Zuweisen/Entfernen für Teams und API-Keys (bewusst **kein** Anlegen/Löschen) |
| **Modelle** | Alle angeschlossenen Modelle mit Input-/Output-/Cache-Preisen pro 1 Mio. Tokens, Kontextgröße, Fähigkeiten und Kosten der letzten 30 Tage · Preisvergleich · CSV-Export |
| **Administration** | Eigene Benutzerverwaltung mit Rollen (Admin/Benutzer) und pro Benutzer freischaltbaren Funktionen · Branding-Editor mit Logo-Upload |

---

## Architektur

```
Browser ──► Dashboard-Container (Express + React-Build)
               ├─ /api/*              REST-API (Session-Cookie, Rechteprüfung)
               ├─ /branding-assets/*  Logos aus dem Config-Volume
               └─ /*                  React-SPA
                     │
                     └──► LiteLLM-Admin-API (Master-Key bleibt im Backend)
```

* Der **LiteLLM-API-Key verlässt nie das Backend**. Das Frontend spricht ausschließlich mit der eigenen API.
* Dashboard-Benutzer liegen in einer lokalen **SQLite-Datenbank** (`node:sqlite`, keine nativen Abhängigkeiten).
* Alle LiteLLM-Daten werden **live** gelesen (mit 30–60 s Cache), nichts wird dupliziert.

### Ordnerstruktur

```
backend/src
├── config/        env.config.ts, permissions.config.ts
├── controllers/   *.controller.ts   – HTTP-Schicht
├── db/            database.ts       – SQLite + Migrationen
├── middlewares/   auth.middleware.ts, permission.middleware.ts, multer.middleware.ts,
│                  validate.middleware.ts, rate-limit.middleware.ts, error.middleware.ts
├── routes/        *.routes.ts
├── services/      litellm.service.ts (HTTP-Client), usage/budget/guardrail/model/
│                  entity/branding/user/auth.service.ts
├── types/         litellm.types.ts, express.d.ts
└── utils/         *.util.ts
frontend/src
├── components/
│   ├── animate-ui/   Animate UI (Dialog, Tabs, Dropdown, Switch, Checkbox, Tooltip, Accordion)
│   ├── ui/           shadcn-Basis + Vengeance UI (Spotlight-Navbar, Border-Beam, Glow-Card, Perspective-Grid)
│   ├── charts/       Recharts-Diagramme & Ranglisten
│   ├── common/       KPI-Karten, Tabellen, Zustände, Budget-Meter …
│   └── layout/       App-Shell, Route-Guards, Logo
├── pages/            dashboard, usage, spending, guardrails, models, profile, admin/*
├── providers/        Branding-, Theme- und Auth-Provider
└── lib/              API-Client, Formatierung, Helfer
config/               branding.json + assets/ (Whitelabel)
dev/mock-litellm/     Mock der LiteLLM-Admin-API für Entwicklung & Demos
docker/               Container-Entrypoint
```

---

## Schnellstart (lokale Entwicklung)

Voraussetzung: **Node.js ≥ 22.13**

```bash
npm install
cp .env.example .env          # LITELLM_BASE_URL / LITELLM_API_KEY anpassen

# Ohne echte LiteLLM-Instanz: Mock mit realistischen Daten starten
npm run dev:mock              # http://localhost:4000, Key: sk-mock-master-key

npm run dev                   # Backend :3000 + Frontend :5173 (mit Proxy)
```

Dann <http://localhost:5173> öffnen und mit `ADMIN_USERNAME` / `ADMIN_PASSWORD` aus der `.env` anmelden.

| Befehl | Zweck |
|---|---|
| `npm run dev` | Backend (tsx watch) und Vite-Dev-Server parallel |
| `npm run build` | Backend nach `backend/dist`, Frontend nach `frontend/dist` |
| `npm start` | Produktionsstart (liefert das gebaute Frontend mit aus) |
| `npm run typecheck` | Typprüfung beider Workspaces |

---

## Konfiguration (`.env`)

| Variable | Pflicht | Standard | Beschreibung |
|---|---|---|---|
| `LITELLM_BASE_URL` | ✅ | – | URL der LiteLLM-Instanz, z.B. `http://litellm:4000` |
| `LITELLM_API_KEY` | ✅ | – | Master-Key oder Key mit Rolle `proxy_admin` |
| `LITELLM_TIMEOUT_MS` | | `30000` | Timeout für LiteLLM-Anfragen |
| `ADMIN_USERNAME` | | `admin` | Erster Administrator (nur wenn noch kein Benutzer existiert) |
| `ADMIN_PASSWORD` | beim 1. Start | – | Passwort des ersten Administrators (≥ 8 Zeichen). Wird **nur** verwendet, solange noch kein Benutzer existiert |
| `ADMIN_RESET_PASSWORD` | | `false` | Notfall-Reset: `true` setzt beim Start das Passwort von `ADMIN_USERNAME` auf `ADMIN_PASSWORD` (und macht ihn wieder zum aktiven Admin). Danach wieder entfernen |
| `BRANDING_USERS` | | – (alle Admins) | Kommagetrennte **Benutzernamen**, die das Branding sehen und ändern dürfen (z.B. `admin,designer`). Gilt unabhängig von der Rolle; ist die Variable gesetzt, sehen andere Admins den Menüpunkt nicht mehr. Bewusst Benutzername statt E-Mail, da Benutzer ihre E-Mail selbst ändern können |
| `JWT_SECRET` | empfohlen | generiert | Secret für Session-Tokens (≥ 32 Zeichen). Ohne Angabe wird eines erzeugt und in `DATA_DIR/.jwt-secret` gespeichert |
| `SESSION_TTL_HOURS` | | `12` | Gültigkeit einer Anmeldung |
| `COOKIE_SECURE` | | `false` | `true`, wenn das Dashboard per HTTPS erreichbar ist |
| `TRUST_PROXY` | | `false` | `true` hinter Traefik/Nginx/Caddy (korrekte Client-IP für das Login-Rate-Limit) |
| `PORT` | | `3000` | HTTP-Port |
| `DATA_DIR` | | `./data` | Ablage der SQLite-Datenbank |
| `BRANDING_CONFIG_PATH` | | `../config/branding.json` | Pfad zur Whitelabel-Konfiguration |
| `BRANDING_ASSETS_DIR` | | `../config/assets` | Verzeichnis für Logos & Favicon |

---

## Whitelabel / Branding

Alle Logos, Farben und Texte stehen in **`config/branding.json`**. Die Datei wird **zur Laufzeit** gelesen – Änderungen greifen ohne Neustart (das Frontend lädt das Branding regelmäßig nach). Alternativ können Administratoren alles unter **Administration → Branding** bearbeiten und Logos hochladen.

```jsonc
{
  "companyName": "Wish2Dev",
  "appName": "AI Gateway",
  "tagline": "Transparenz über KI-Nutzung, Kosten und Guardrails",
  "logo": {
    "light": "logo-light.png", "dark": "logo-dark.png", "darkInvert": false,
    "icon": "icon.png", "iconDark": null, "iconDarkInvert": false
  },
  "favicon": "icon.png",
  "colors": {
    "primary": "#43c6ff",            // Hauptfarbe
    "primaryForeground": "#04131c",  // Text auf der Hauptfarbe
    "accent": "#7c5cff",
    "success": "#16a34a", "warning": "#f59e0b", "danger": "#ef4444",
    "chart":     ["#1f9fd8", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#6a4ce2"],
    "chartDark": ["#2fa8e0", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#9887ef"]
  },
  "theme": { "defaultMode": "system", "radius": "0.875rem", "fontFamily": "\"Inter Variable\", sans-serif" },
  "locale": "de-DE",
  "currency": "USD",
  "login": { "headline": "…", "subline": "…" },
  "footer": { "text": "© Wish2Dev", "links": [{ "label": "Impressum", "url": "https://…" }] }
}
```

* Logo-Angaben sind **Dateinamen in `config/assets/`** oder absolute URLs.
* Für den dunklen Modus gibt es je Logo zwei Wege: eine eigene Datei (`dark` bzw. `iconDark`) **oder** `darkInvert` bzw. `iconDarkInvert: true` – dann wird das helle Bild automatisch invertiert (Schwarz ↔ Weiß, Farbtöne bleiben weitgehend erhalten). Ist keins von beidem gesetzt, wird das helle Bild verwendet.
* Die Diagrammfarben sind in fester Reihenfolge auf Unterscheidbarkeit bei Farbfehlsichtigkeit geprüft (hell und dunkel getrennt). Bei eigenen Farben bitte erneut prüfen.
* `currency` steuert nur die Darstellung – LiteLLM rechnet in USD ab, es findet keine Umrechnung statt.

---

## Benutzer & Rechte

* Beim ersten Start wird ein **Administrator** aus `ADMIN_USERNAME`/`ADMIN_PASSWORD` angelegt.
* Administratoren haben alle Rechte und verwalten unter **Administration → Benutzerverwaltung** weitere Benutzer.
* Für Nicht-Admins wird jede Funktion einzeln freigeschaltet:

| Recht | Wirkung |
|---|---|
| Dashboard ansehen | Startseite mit Übersicht |
| Nutzung ansehen | Seite „Nutzung“ |
| Budgets ansehen / bearbeiten | Seite „Spending“ (lesen / ändern) |
| Guardrails ansehen / zuweisen | Seite „Guardrails“ (lesen / zuweisen & entfernen) |
| Modelle ansehen | Seite „Modelle“ |

Rechte werden bei jeder Anfrage serverseitig geprüft. Rollen-, Status- und Passwortänderungen beenden bestehende Sitzungen des Benutzers sofort. Es bleibt immer mindestens ein aktiver Administrator erhalten.

---

## Betrieb mit Docker

Das Image enthält Backend **und** Frontend, läuft als Non-Root-User und hat einen Healthcheck.

```bash
docker build -t wish2dev/ai-gateway-dashboard:latest .

# Demo mit Mock-LiteLLM:
docker compose up -d --build     # → http://localhost:3000  (admin / bitte-aendern-123)
```

| Volume | Inhalt |
|---|---|
| `/app/data` | SQLite-Benutzerdatenbank (+ generiertes JWT-Secret) |
| `/app/config` | `branding.json` und `assets/` – beim ersten Start mit dem Standard-Branding befüllt |

Health-Endpunkte: `GET /api/health` (Liveness) und `GET /api/health/ready` (prüft zusätzlich LiteLLM).

### Image aus der GitHub Container Registry

Die Pipeline [`.github/workflows/docker-publish.yml`](.github/workflows/docker-publish.yml) baut das Image automatisch und legt es unter `ghcr.io/wayeet/wish2dev-ai-gateway` ab:

| Auslöser | Tags |
|---|---|
| Push auf `main` | `:main`, `:sha-<kurz>` |
| Git-Tag `v1.2.3` | `:1.2.3`, `:1.2`, `:latest` |
| Pull Request | nur Test-Build, kein Push |

Release erstellen: `git tag v1.0.0 && git push origin v1.0.0`

Das Image ist neutral – das Branding kommt zur Laufzeit aus dem Config-Volume. Ist das Paket privat, muss sich der Server einmalig anmelden (Personal Access Token mit Scope `read:packages`):

```bash
echo <TOKEN> | docker login ghcr.io -u <github-user> --password-stdin
```

Update auf dem Server: Tag in der Compose-Datei anpassen, dann `docker compose pull ai-gateway-dashboard && docker compose up -d ai-gateway-dashboard`.

### In einen bestehenden LiteLLM-Stack einbinden

1. Image bereitstellen – am einfachsten über die GitHub Container Registry (siehe unten). Alternativ selbst bauen und per `build:` auf dieses Repo verweisen.
2. Den Service aus [`docker-compose.example.yml`](docker-compose.example.yml) in die vorhandene `docker-compose.yml` übernehmen. Wichtig: Dashboard und LiteLLM müssen im **selben Docker-Netzwerk** sein, dann ist LiteLLM unter seinem Service-Namen erreichbar (`LITELLM_BASE_URL=http://litellm:4000`).
3. In der `.env` des Stacks ergänzen:
   ```env
   LITELLM_MASTER_KEY=sk-...                 # meist schon vorhanden
   DASHBOARD_ADMIN_PASSWORD=ein-sicheres-passwort
   DASHBOARD_JWT_SECRET=$(openssl rand -hex 32)
   ```
4. Für das Branding ein Verzeichnis `./dashboard-branding` anlegen (oder leer lassen – es wird beim ersten Start befüllt) und als `/app/config` mounten. Eigene Logos dort ablegen und in `branding.json` referenzieren. Der Container läuft als UID 1000 – der Ordner muss beschreibbar sein: `sudo chown -R 1000:1000 dashboard-branding`.
5. `docker compose up -d ai-gateway-dashboard`
6. Hinter einem TLS-Reverse-Proxy `COOKIE_SECURE=true` und `TRUST_PROXY=true` setzen. Das LiteLLM-UI selbst muss nicht mehr öffentlich erreichbar sein.

---

## Voraussetzungen an LiteLLM

* LiteLLM mit **Datenbank** (Postgres), damit Spend-Logs und Daily-Activity-Tabellen gefüllt werden.
* Ein **Master-Key** bzw. ein Key mit Rolle `proxy_admin`.
* Getestet gegen die Admin-API von LiteLLM v1.7x – v1.114 (`/user/daily/activity`, `/team/daily/activity`, `/team/list`, `/user/list`, `/key/list`, `/model/info`, `/v2/guardrails/list`, `/team|user|key/update`). Felder, die eine Version nicht liefert, werden ignoriert.
* **LiteLLM Enterprise** wird benötigt für: Guardrails an Teams/Keys **zuweisen** sowie **Modell-Budgets** (`model_max_budget`). Ohne Lizenz zeigt das Dashboard einen entsprechenden Hinweis; alle anderen Funktionen (inkl. Entfernen von Zuweisungen und Gesamtbudgets) arbeiten normal.

## Technologie

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, [Animate UI](https://animate-ui.com) (Radix-basiert: Dialoge, Tabs, Menüs, Accordions, Switches), [Vengeance UI](https://www.vengenceui.com) (Spotlight-Navbar, Border-Beam, Glow-Border-Card, Perspective-Grid), Recharts, TanStack Query, Motion
* **Backend:** Express 5, TypeScript, Zod, `node:sqlite`, JWT-Session-Cookies (httpOnly, SameSite=strict), scrypt-Passwort-Hashing, Helmet (CSP), Multer
