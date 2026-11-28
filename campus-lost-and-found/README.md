# CampusFind — Smart College Lost & Found Portal

A zero-setup, hackathon-ready web application designed to help college students and campus security desks recover lost belongings faster and securely.

## Key Features
1. **Live Lost & Found Feed** — Multi-facet search across campus buildings, categories, status (`Open`, `Claim Pending`, `Returned`), urgency, and sort order.
2. **AI Smart Match Studio** — Automatically pairs Lost & Found reports using category alignment, keyword extraction, campus zone adjacency, and date proximity, with explainable match percentages.
3. **Interactive Campus Hotspot Map** — Clickable vector campus map showing live Lost/Found counts per building and each building's official handover security desk.
4. **Anti-Fraud Claim Verification** — Finders set a hidden security question (never shown publicly). Claimants submit their answer + Student ID, which is auto-scored against the hidden answer.
5. **Digital QR Handover Pass** — Approved claims generate a downloadable QR Pickup Pass (`PNG`) with a unique claim code and pickup desk location.
6. **Security Desk & Analytics Mode** — Instant role switcher (`Student` ↔ `Security Desk`) in the top bar to review pending claims, approve/reject, mark items handed over, and inspect zone analytics.
7. **Zero Dependencies & Offline-Safe** — Works directly by opening `index.html` in any modern browser, with `localStorage` persistence and a one-click **↻ Reset Demo** button.

## How to Run
1. Open [index.html](./index.html) directly in Chrome, Edge, or Firefox (double-click it in File Explorer).
2. Or serve the folder on any static host (GitHub Pages, Netlify, Vercel) for live mobile access during your hackathon pitch.

## Recommended Hackathon Pitch Demo Flow (60 seconds)
1. Start on **Browse Feed** — point out the live KPIs and urgent Lost/Found badges.
2. Click **AI Match Studio** — show how *Sony WH-1000XM5 Headphones* and *Student ID Card* automatically matched across reports with explainable keywords.
3. Click **Campus Map** — click *Central Library* or *Student Union* to show building-level hotspots and pickup desks.
4. Click **Verify & Claim Found Item** on a found listing — answer the hidden security challenge (e.g., `"blue coding club"` for the Sony headphones) to trigger instant verification and show the **QR Pickup Pass**.
5. Switch to **Security Desk** in the top-right pill — approve pending claim `CLM-801` and show the zone recovery chart.
