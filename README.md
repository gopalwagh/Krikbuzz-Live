# 🏏 Krikbuzz Live

### Real-Time Cricket Match Centre with Live Ball-by-Ball Updates, Predictions & AI-Powered Match Insights

<div align="left">

A mobile-first cricket match centre that brings live scores,
ball-by-ball commentary, match predictions, fan chat,
and intelligent match insights together in one place.

<br />

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://krikbuzz-live-theta-green.vercel.app/)
[![Backend API](https://img.shields.io/badge/Backend_API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://krikbuzz-live-d49k.onrender.com/api/health)

 
</div>

---

## 📌 Overview

**Krikbuzz Live** is a real-time cricket match centre designed to provide an interactive experience for cricket fans.

Instead of simply displaying a scoreboard, the application combines live match updates, ball-by-ball delivery tracking, over-wise timelines, prediction games, fan discussions, and match-related questions in a single platform.

The backend uses WebSockets to broadcast live match events to connected clients. It also implements sequence-based event tracking and replay functionality, allowing clients to recover missed deliveries after reconnecting.

The project includes a continuously running demo match for exploring the live match experience.

## ✨ Features

### 🏏 Live Match Centre

- Live cricket scoreboard with runs, wickets, and overs.
- Ball-by-ball match updates.
- Automatic innings progression.
- Support for match creation and match management.
- Over-wise ball timeline.
- Live match status and innings information.

### 📡 Real-Time WebSocket Communication

- Real-time delivery broadcasting using WebSockets.
- Match-specific WebSocket connections.
- Increasing sequence numbers for ball events.
- Reconnection with the last received sequence number.
- Automatic replay of missed deliveries.
- Event buffering during replay to avoid missing new events.
- Duplicate and stale ball event handling on the frontend.

### 💬 Live Commentary

- Ball-by-ball commentary feed.
- Commentary associated with individual deliveries.
- Real-time commentary updates.
- Fallback commentary generation when the external AI service is unavailable.

### 🎯 Over Predictions

- Predict the total runs scored in an upcoming over.
- Three prediction categories:
  - 0–5 Runs
  - 6–10 Runs
  - 11+ Runs
- Predictions are locked once the over begins.
- One prediction per user per over.
- Automatic prediction evaluation.
- Points-based scoring system:
  - Exact prediction: 10 points.
  - Adjacent prediction: 3 points.
- Leaderboard with user rankings and points.

### 💬 Fan Chat

- Match-specific fan discussions.
- Persistent chat messages.
- Real-time message broadcasting.
- Message validation and moderation.
- Rate limiting to prevent chat spam.

### 🤖 Ask the Match

- Ask questions about the ongoing match.
- Get answers based on stored match information.
- Supports questions about:
  - Current score, Run rate.
  - Top scorer, Top bowler.
  - Current batters, Wicket count.

- Rejects unsupported questions rather than inventing match information.

### 🔐 Authentication & Authorization

- User registration and login.
- JWT-based authentication.
- Access and refresh token handling.
- Secure password hashing.
- Role-based authorization.
- Separate FAN and ADMIN permissions.
- Admin-only match simulation controls.

### 📱 Responsive Interface

- Mobile-first React interface.
- Responsive match centre layout.
- Live scoreboard and match information.
- Independent scrolling for long commentary and ball timelines.
- Loading, empty, and error states.

---

## Tech Stack
 
| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Redux Toolkit, React Router, Axios, CSS, Lucide |
| Backend | Node.js, Express 5, `ws`, Zod |
| Database | PostgreSQL (Supabase), Prisma 7 |
| Security | JWT, bcryptjs, Helmet, CORS, express-rate-limit |
| AI | Groq API |
| Hosting | Vercel (frontend), Render (backend) |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[React + Vite Frontend]

    A --> B[Axios HTTP Client]
    A --> C[WebSocket Client]

    B --> D[Express REST API]
    C --> E[WebSocket Server]

    D --> F[Authentication & Authorization]
    D --> G[Application Modules]

    G --> H[Match & Scoring]
    G --> I[Predictions & Leaderboard]
    G --> J[Fan Chat]
    G --> K[Ask the Match]

    E --> L[WebSocket Manager]
    L --> A

    H --> M[Prisma ORM]
    I --> M
    J --> M
    K --> M

    M --> N[(PostgreSQL / Supabase)]

    G --> O[Groq API]
```

### How Real-Time Updates Work

1. A client connects to the WebSocket endpoint for a particular match.
2. The connection includes the match ID and the last received ball sequence number.
3. The backend subscribes the client to the match.
4. Previously missed deliveries are fetched from PostgreSQL.
5. Missed deliveries are replayed in ascending sequence order.
6. Events received during replay are buffered and delivered afterward.
7. New deliveries are broadcast to connected clients in real time.
8. The frontend tracks sequence numbers to ignore duplicate or stale ball events.

This approach helps maintain event consistency when clients temporarily disconnect and reconnect.

---

## 📂 Project Structure

The project is organized into separate frontend and backend applications.

```text
Krikbuzz-Live/
│
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── store/
│   │   ├── utils/
│   │   └── App.jsx
│   ├── .env
│   └── package.json
│
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── seed.js
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── match/
│   │   │   ├── scoring/
│   │   │   ├── prediction/
│   │   │   ├── chat/
│   │   │   └── ai/
│   │   ├── utils/
│   │   ├── websocket/
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
└── README.md
```

*Note: Directory names may vary slightly depending on the current implementation.*

---

## ⚙️ Getting Started

Follow these steps to run Krikbuzz Live locally.

### 1. Prerequisites

Make sure you have:

- Node.js installed.
- npm installed.
- PostgreSQL database or a Supabase PostgreSQL project.
- Git installed.
- Groq API key if using the configured external LLM functionality.

### 2. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>

cd Krikbuzz-Live
```

### 3. Backend Setup

```bash
cd server

npm install
```

Create a `.env` file using the backend `.env.example` as a reference.

Configure your database connection, authentication secrets, server port, and any external API credentials required by your implementation.

Generate the Prisma Client:

```bash
npx prisma generate
```

Apply database migrations:

```bash
npx prisma migrate deploy
```

Run the seed script if your local environment requires initial data:

```bash
npm run db:seed
```

Start the backend:

```bash
npm run dev
```

The backend will run on:

```text
http://localhost:5000
```

### 4. Frontend Setup

Open another terminal:

```bash
cd client

npm install
```

Create a `.env` file using the frontend `.env.example`:

```env
VITE_API_BASE_URL=/api
VITE_WS_URL=
```

Start the development server:

```bash
npm run dev
```

The frontend will run on:

```text
http://localhost:5173
```

The Vite development proxy forwards `/api` requests and `/ws` WebSocket connections to the local backend.

---

## 🔑 Environment Configuration

Never commit actual `.env` files, database credentials, JWT secrets, or API keys to GitHub.

### Frontend

| Variable            | Description                    |
| ------------------- | ------------------------------ |
| `VITE_API_BASE_URL` | Base URL for backend HTTP APIs |
| `VITE_WS_URL`       | WebSocket server URL           |

### Backend

Configure the environment variables required by the backend implementation:

- Database connection configuration.
- Server port.
- Frontend origin for CORS.
- JWT access token secret and expiry.
- JWT refresh token secret and expiry.
- Groq API key and model configuration.

Refer to `server/.env.example` for the exact variable names and expected formats.

---

## 🌐 Project Deployment

Krikbuzz Live is deployed using the following services:

| Component | Platform            |
| --------- | ------------------- |
| Frontend  | Vercel              |
| Backend   | Render              |
| Database  | Supabase PostgreSQL |

### Live Application

**Frontend:**
[https://krikbuzz-live-theta-green.vercel.app/](https://krikbuzz-live-theta-green.vercel.app/)

**Backend:**
[https://krikbuzz-live-d49k.onrender.com/](https://krikbuzz-live-d49k.onrender.com/)

### Production Environment Variables

Frontend environment configuration:

```env
VITE_API_BASE_URL=https://krikbuzz-live-d49k.onrender.com/api

VITE_WS_URL=wss://krikbuzz-live-d49k.onrender.com/ws
```

The backend must allow the deployed frontend origin through its CORS configuration.

The production WebSocket connection uses secure WebSocket communication (`wss://`).

---

## 🔒 Security & Reliability

- Password hashing before database storage.
- JWT-based authentication.
- Role-based access control.
- Input validation.
- Protected administrative operations.
- Chat message validation and moderation.
- Chat rate limiting.
- Persistent match and ball data.
- Sequence-based event tracking.
- WebSocket reconnection and missed-event replay.
- Environment-based configuration for sensitive values.

---

## 🚀 Future Improvements

Potential improvements for future versions include:

- Progressive Web App (PWA) support.
- Enhanced offline experience.
- Voice-based Ask the Match.
- More advanced AI-powered match analysis.
- Improved prediction analytics.
- Multi-match notifications.
- WebSocket load testing and scalability improvements.
- Advanced match statistics and visualizations.

---

### 👨‍💻 Author :- Gopal Wagh

