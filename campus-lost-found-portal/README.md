# CampusTrace — Full-Stack College Lost & Found Portal

A zero-install, hackathon-ready full-stack web application built with a compiled .NET `HttpListener` REST API server, persistent JSON database (`data/db.json`), and a modern single-page web UI (`public/`).

## Quick Start (Windows)
Double-click [start.bat](./start.bat) or run from PowerShell:
```powershell
cd campus-lost-found-portal
powershell -ExecutionPolicy Bypass -File .\run-server.ps1 -Port 3000
```
Then open `http://localhost:3000/` in your browser.

## Pre-Seeded Hackathon Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| Student | `aarav.sharma@campus.edu` | `student123` |
| Student | `priya.patel@campus.edu` | `student123` |
| Security Admin | `security@campus.edu` | `admin123` |

You can also register new student accounts with any `.edu`, `.ac.in`, or `campus` email address.

## Key Features
- **Live Feed & Multi-Facet Search**: Filter by Lost/Found, category, campus zone, status, urgency, and keyword search.
- **AI Smart Match Studio**: Server-side scoring engine pairing Lost and Found reports by category (`35%`), tokenized & synonym-expanded keywords (`35%`), campus zone adjacency & coordinates (`20%`), and timeline proximity (`10%`).
- **Interactive Campus Hotspot Map**: Vector SVG campus map showing live Lost/Found counts per building, clickable zone desks, and a click-to-drop `(x, y)` coordinate pin-picker when reporting items.
- **Anti-Fraud Claim Verification**: Secret verification answers are stored server-side and never exposed in public `GET /api/items` responses. Claimant answers are auto-scored server-side (`Verified Match` / `Partial Match` / `Needs Review`).
- **Digital QR Pickup Pass**: Approved claims issue a pickup code (`PU-XXXX`) and a downloadable QR Pickup Pass (`PNG`).
- **Security Admin Console**: Review pending claims, inspect expected secret answers, approve/reject/hand over items, and view zone activity analytics.

## REST API Endpoints
- `GET /api/health`, `GET /api/stats`, `GET /api/zones`
- `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/items`, `POST /api/items`, `PATCH /api/items/:id`, `DELETE /api/items/:id`
- `GET /api/matches`
- `GET /api/claims`, `POST /api/claims`, `PATCH /api/claims/:id`
- `POST /api/reset`
