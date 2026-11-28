# CampusFind — Smart Campus Lost & Found Portal

Live Hosted App (Softr): **[https://campusfind-234.mysoftr.app/](https://campusfind-234.mysoftr.app/)**

This repository brings together the **CampusFind** hosted portal reference and the local web/full-stack Lost & Found portal implementations.

---

## Repository Structure

```text
campusfind-lost-and-found/
├── campus-lost-and-found/        # Zero-dependency static web app (HTML, CSS, Vanilla JS)
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   ├── data.js
│   ├── matching.js
│   ├── qr.js
│   └── README.md
├── campus-lost-found-portal/     # Full-stack Windows/.NET HttpListener REST API + SPA
│   ├── Models.cs
│   ├── SeedData.cs
│   ├── MatchingEngine.cs
│   ├── Server.cs
│   ├── run-server.ps1
│   ├── start.bat
│   ├── data/db.json
│   ├── public/
│   └── README.md
├── .gitignore
└── README.md
```

---

## Components

### 1. Live Portal ([campusfind-234.mysoftr.app](https://campusfind-234.mysoftr.app/))
- Hosted no-code CampusFind portal on Softr with email-based sign-in and account registration.

### 2. Static Web App (`campus-lost-and-found/`)
A zero-setup, offline-safe frontend application (`CampusFind`) that runs directly in any modern browser or via GitHub Pages:
- Live Lost & Found feed with multi-facet search and filtering
- AI Smart Match Studio with explainable match scoring
- Interactive vector Campus Hotspot Map
- Anti-fraud hidden security challenge verification
- Digital QR Handover Pass (`PNG` download)
- Security Desk & Analytics mode with `localStorage` persistence

**Run locally:** Open `campus-lost-and-found/index.html` in a browser, or deploy the `campus-lost-and-found/` folder to GitHub Pages / Netlify / Vercel.

### 3. Full-Stack Portal (`campus-lost-found-portal/`)
A self-contained full-stack implementation (`CampusTrace`) powered by a compiled .NET `HttpListener` REST API server, JSON persistence (`data/db.json`), and a single-page frontend (`public/`):
- Role-based authentication (Student & Security Admin)
- Server-side AI matching engine (`MatchingEngine.cs`)
- Anti-fraud secret challenge verification stored server-side
- Digital QR Pickup Pass generation (`PU-XXXX`)

**Run locally (Windows):**
```powershell
cd campus-lost-found-portal
powershell -ExecutionPolicy Bypass -File .\run-server.ps1 -Port 3000
```
Or double-click `campus-lost-found-portal/start.bat`, then open `http://localhost:3000/`.
