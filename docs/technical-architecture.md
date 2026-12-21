# Krikbuzz Live — Technical Architecture

> **Project:** Krikbuzz Live  
> **Purpose:** Mobile-first live cricket match centre with real-time ball-by-ball updates, predictions, chat, AI assistance, PWA offline scorecard, and voice interaction.  
> **Architecture style:** Modular monolith with event-driven internal workflows.  
> **Primary demo:** `demo` — clearly labelled fictional/simulated match.

---

## 1. Architecture Goals

The system must:

1. Persist every delivery with a monotonically increasing integer sequence per match.
2. Calculate cricket scores correctly, including legal deliveries, extras, wickets, overs, and run rate.
3. Fan out every committed ball to connected clients within one second under the expected demo load.
4. Replay missed deliveries in sequence order after reconnecting.
5. Enforce prediction locking and one prediction per user per over on the server.
6. Enforce chat rate limits and reject abusive messages with HTTP `422`.
7. Answer Ask the Match questions only from available match data and refuse unsupported questions.
8. Enforce admin-only simulator controls on the backend.
9. Provide accessible loading, empty, and error states.
10. Support read-only offline scorecards and voice-based Ask the Match.

## 2. Final Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React + Vite | Fan application and admin dashboard |
| State management | Redux Toolkit | Auth, match, predictions, chat and leaderboard state |
| Styling | CSS modules / component CSS files | Responsive UI; no Tailwind dependency |
| Backend | Node.js + Express | REST APIs and application services |
| Database | Supabase-hosted PostgreSQL | Persistent source of truth |
| ORM | Prisma | Schema, migrations and typed database access |
| Authentication | JWT + bcrypt | Login, protected routes and role checks |
| Realtime | Raw WebSocket using `ws` | Contract-compliant live delivery and replay |
| Queue | BullMQ | Asynchronous AI commentary jobs |
| Queue store | Redis | BullMQ job storage and rate-limit counters |
| AI orchestration | LangChain | Prompt composition, model calls and structured output |
| LLM provider | Groq API | Commentary, Ask the Match phrasing and moderation classification |
| PWA | `vite-plugin-pwa` + Service Worker | Installability and app-shell caching |
| Offline data | IndexedDB (Dexie optional) | Last scorecard, ball history and last sequence |
| Voice | Web Speech API | Speech recognition and speech synthesis |
| Frontend deployment | Vercel | React application |
| Backend deployment | Render | Express and WebSocket server |
| Database hosting | Supabase | Managed PostgreSQL |
| Redis hosting | Managed Redis provider | BullMQ and rate limiting |

### Deliberate choices

- Use **LangChain + Groq**, not LangChain and LlamaIndex together. LlamaIndex is not required for this database-grounded use case.
- Use Supabase for **PostgreSQL hosting**. Keep authentication in Express/JWT to preserve the required `{ token, user }` contract and existing role middleware.
- Use the custom `ws` WebSocket server, not Supabase Realtime or Socket.IO, because the required connection contract includes `matchId` and `since` replay semantics.
- Keep the backend as one deployable modular monolith. Do not introduce microservices for this hackathon.
- Redis is used for BullMQ and distributed rate-limit counters. Redis Pub/Sub for multi-instance WebSocket fan-out is a stretch improvement, not a prerequisite for the single-instance demo.

## 3. High-Level System Architecture

```mermaid
flowchart TB
    FAN[Fan Browser / PWA]
    ADMIN[Admin Browser]
    FE[React + Vite + Redux Toolkit]
    API[Express REST API]
    WS[Raw WebSocket Server - ws]
    AUTH[JWT Authentication and RBAC]
    SERVICES[Domain Services]
    DB[(Supabase PostgreSQL)]
    REDIS[(Redis)]
    QUEUE[BullMQ]
    WORKER[AI Worker]
    LC[LangChain]
    GROQ[Groq API]
    IDB[(Browser IndexedDB)]

    FAN --> FE
    ADMIN --> FE
    FE --> API
    FE <-->|/ws?matchId=demo&since=seq| WS
    API --> AUTH
    API --> SERVICES
    SERVICES --> DB
    SERVICES --> QUEUE
    QUEUE --> REDIS
    WORKER --> REDIS
    WORKER --> LC
    LC --> GROQ
    WORKER --> DB
    SERVICES --> WS
    FE <--> IDB
```

### Main responsibilities

- **React application:** renders fan and admin experiences, manages client state, reconnects WebSocket, and maintains offline cache.
- **Express API:** validates requests, authenticates users, authorizes roles, and delegates business logic to services.
- **Scoring service:** validates and applies cricket rules, persists each ball and updates innings totals transactionally.
- **Simulator manager:** runs only one active simulation loop for the demo match in the deployed backend process.
- **WebSocket server:** authenticates connections, joins match rooms, replays missed balls, and broadcasts live events.
- **PostgreSQL:** authoritative storage for matches, innings, deliveries, predictions, chat and commentary.
- **BullMQ worker:** generates AI commentary asynchronously so the scoring path never waits for the LLM.
- **LangChain + Groq:** handles controlled AI tasks using only supplied match facts where factual answers are required.

## 4. Backend Architecture

### 4.1 Modular monolith

Modules share one backend deployment but keep clear service boundaries.

```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.js
├── src/
│   ├── config/
│   │   ├── env.js
│   │   ├── database.js
│   │   └── redis.js
│   ├── app.js
│   ├── server.js
│   ├── routes/
│   │   └── index.js
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.routes.js
│   │   │   ├── auth.controller.js
│   │   │   └── auth.service.js
│   │   ├── matches/
│   │   │   ├── match.routes.js
│   │   │   ├── match.controller.js
│   │   │   └── match.service.js
│   │   ├── cricket/
│   │   │   ├── scoring.service.js
│   │   │   ├── innings.service.js
│   │   │   ├── scorecard.service.js
│   │   │   └── ball.repository.js
│   │   ├── simulator/
│   │   │   ├── simulator.manager.js
│   │   │   ├── ball.simulator.js
│   │   │   └── outcome.generator.js
│   │   ├── predictions/
│   │   │   ├── prediction.routes.js
│   │   │   ├── prediction.service.js
│   │   │   └── prediction.scoring.js
│   │   ├── leaderboard/
│   │   │   ├── leaderboard.routes.js
│   │   │   └── leaderboard.service.js
│   │   ├── chat/
│   │   │   ├── chat.routes.js
│   │   │   ├── chat.service.js
│   │   │   └── moderation.service.js
│   │   ├── ai/
│   │   │   ├── ai.model.js
│   │   │   ├── commentary.service.js
│   │   │   ├── ask-match.service.js
│   │   │   ├── intent.service.js
│   │   │   └── prompts/
│   │   ├── admin/
│   │   │   ├── admin.routes.js
│   │   │   └── admin.service.js
│   │   └── websocket/
│   │       ├── ws.server.js
│   │       ├── connection.manager.js
│   │       ├── match.rooms.js
│   │       └── replay.service.js
│   ├── jobs/
│   │   ├── commentary.queue.js
│   │   └── commentary.worker.js
│   ├── events/
│   │   ├── event.bus.js
│   │   └── event.handlers.js
│   ├── middleware/
│   │   ├── authenticate.js
│   │   ├── authorize.js
│   │   ├── rate-limit.js
│   │   ├── validate.js
│   │   └── error-handler.js
│   └── utils/
│       ├── api-error.js
│       └── async-handler.js
└── package.json
```

### 4.2 Request lifecycle

```text
HTTP Request
  -> Express route
  -> Authentication middleware (when protected)
  -> Role authorization (when admin-only)
  -> Request validation
  -> Controller
  -> Domain service
  -> Prisma repository / transaction
  -> JSON response
```

Controllers should remain thin. Business rules belong in services, not route handlers.

## 5. Frontend Architecture

```text
frontend/
├── public/
│   ├── icons/
│   └── manifest assets
├── src/
│   ├── app/
│   │   ├── store.js
│   │   └── router.jsx
│   ├── services/
│   │   ├── api.js
│   │   ├── auth.api.js
│   │   ├── match.api.js
│   │   ├── prediction.api.js
│   │   ├── chat.api.js
│   │   └── ask.api.js
│   ├── features/
│   │   ├── auth/authSlice.js
│   │   ├── match/matchSlice.js
│   │   ├── predictions/predictionSlice.js
│   │   ├── chat/chatSlice.js
│   │   └── leaderboard/leaderboardSlice.js
│   ├── components/
│   │   ├── common/
│   │   ├── match/
│   │   ├── predictions/
│   │   ├── chat/
│   │   ├── ai/
│   │   └── admin/
│   ├── pages/
│   │   ├── HomePage.jsx
│   │   ├── LoginPage.jsx
│   │   ├── SignupPage.jsx
│   │   ├── MatchCenterPage.jsx
│   │   ├── LeaderboardPage.jsx
│   │   └── AdminDashboardPage.jsx
│   ├── hooks/
│   │   ├── useMatchSocket.js
│   │   ├── useOnlineStatus.js
│   │   └── useVoiceAssistant.js
│   ├── offline/
│   │   ├── db.js
│   │   ├── scorecard-cache.js
│   │   └── sync.service.js
│   ├── styles/
│   └── main.jsx
├── vite.config.js
└── package.json
```

### Frontend state

- Redux Toolkit: authentication, selected match, scorecard, predictions, chat and leaderboard.
- WebSocket hook: receives and validates sequence events, dispatches Redux updates.
- IndexedDB: caches last known scorecard, ball history and `lastSeq`.
- Voice hook: browser speech recognition and speech synthesis, with text-input fallback.

## 6. Database Architecture

PostgreSQL is the source of truth. Prisma manages schema and migrations.

### 6.1 Core entities

| Entity | Important fields / purpose |
|---|---|
| User | `id`, `name`, `email`, `passwordHash`, `role`, `createdAt` |
| Team | `id`, `name`, `shortName` |
| Player | `id`, `teamId`, `name`, `role` |
| Match | `id`, `title`, `teamAId`, `teamBId`, `status`, `currentInnings` |
| Innings | `id`, `matchId`, `inningsNumber`, `battingTeamId`, `bowlingTeamId`, `totalRuns`, `totalWickets`, `legalBalls`, `status` |
| Ball | `id`, `matchId`, `inningsId`, `seq`, `overNumber`, `ballNumber`, `batterId`, `bowlerId`, `batRuns`, `extraRuns`, `extraType`, `totalRuns`, `isWicket`, `wicketType`, `isLegal`, `createdAt` |
| Prediction | `id`, `userId`, `matchId`, `inningsNumber`, `overNumber`, `bucket`, `points`, `status`, `createdAt` |
| ChatMessage | `id`, `userId`, `matchId`, `text`, `moderationStatus`, `createdAt` |
| Commentary | `id`, `ballId`, `text`, `status`, `createdAt` |
| PlayerInningsStats | `id`, `inningsId`, `playerId`, batting and bowling aggregates |

### 6.2 Relationships

```mermaid
erDiagram
    USER ||--o{ PREDICTION : makes
    USER ||--o{ CHAT_MESSAGE : sends
    TEAM ||--o{ PLAYER : has
    TEAM ||--o{ MATCH : participates
    MATCH ||--o{ INNINGS : contains
    MATCH ||--o{ PREDICTION : receives
    MATCH ||--o{ CHAT_MESSAGE : contains
    INNINGS ||--o{ BALL : contains
    INNINGS ||--o{ PLAYER_INNINGS_STATS : tracks
    PLAYER ||--o{ PLAYER_INNINGS_STATS : has
    BALL ||--o| COMMENTARY : generates
```

### 6.3 Critical database constraints

- `Ball`: unique `(matchId, seq)`; sequence increases for the entire match, including across innings.
- `Prediction`: unique `(userId, matchId, inningsNumber, overNumber)`.
- `Commentary`: unique `ballId`, preventing duplicate commentary for a ball.
- Foreign keys must prevent orphaned match, innings, player and user records.
- Index `Ball(matchId, seq)` for replay and ordered history.
- Index `ChatMessage(matchId, createdAt)` for chat history.
- Index prediction match/innings/over fields for settlement and leaderboard queries.

### 6.4 Source of truth and transactions

A ball is committed before it is published.

Within one database transaction:
1. Lock/read the current innings state as needed.
2. Determine the next match-wide `seq`.
3. Insert the ball.
4. Update innings totals and legal-ball count.
5. Update relevant player statistics.
6. Commit.

Only after commit should the application publish `ball.created`. If the transaction fails, no WebSocket ball event should be emitted.

Use a safe sequence allocation strategy under concurrent writers (for example, a match-level row lock or dedicated sequence allocator). Do not calculate `MAX(seq) + 1` without locking.

## 7. Cricket Scoring Engine

The simulator creates a delivery outcome; the scoring service applies cricket rules.

### 7.1 Delivery fields

A delivery should record:
- Bat runs
- Extra runs and extra type
- Total runs
- Wicket flag and wicket type
- Whether the delivery is legal
- Batter and bowler identifiers
- Over/ball display information
- Match-wide sequence number

### 7.2 Overs and run rate

- Only legal deliveries increment `legalBalls`.
- Display overs as `floor(legalBalls / 6) + "." + (legalBalls % 6)`.
- Run rate = `totalRuns / (legalBalls / 6)`.
- If no legal balls have been bowled, run rate is `0.00`.
- Wides and no-balls are illegal deliveries and do not increment legal-ball count.
- Byes and leg-byes are legal deliveries.
- Bowler wicket credit excludes run-outs and other non-bowler-credit dismissals.

The simulator must correctly manage strike rotation, over changes, wickets, batter replacement, innings transitions and match completion. Outcome probabilities are configurable; they must not replace cricket rules.

## 8. Simulator Architecture

- The demo match ID is `demo`.
- The match is clearly labelled as fictional/simulated.
- The simulator generates at least one delivery every three seconds while running.
- It loops through innings/match states according to the demo rules.
- Only one active simulator loop may exist for the demo match in the backend process.
- Admin can start, pause and resume it through an authenticated, admin-authorized endpoint.
- The demo can auto-start on backend startup if not already running.
- A restart must restore state from PostgreSQL and must not create duplicate loops.
- If multiple backend instances are later deployed, use a distributed lock/leader mechanism before allowing simulator ownership.

## 9. Realtime WebSocket Architecture

### 9.1 Contract

```text
/ws?matchId=demo&since=105
```

Each ball event must contain:
- `type: "ball"`
- Integer `seq`
- Required ball data

`seq` must increase monotonically per match.

### 9.2 Race-safe replay

A naive “query missed balls, then subscribe” flow can lose events generated between those operations. Use this approach:

1. Authenticate the WebSocket connection.
2. Validate `matchId` and `since`.
3. Subscribe the connection to the match room and buffer incoming live events.
4. Query PostgreSQL for balls where `seq > since`, ordered ascending.
5. Send replayed balls in ascending sequence order.
6. Flush buffered live events in ascending sequence order, skipping any sequence already sent.
7. Switch to normal live delivery.
8. Client checks sequence continuity and requests replay/reconnect if a gap is detected.

The client stores `lastSeq` only after successfully applying an event. It must ignore duplicates and must not advance over a gap.

### 9.3 WebSocket event types

| Event | Purpose |
|---|---|
| `ball` | Required delivery event |
| `commentary` | AI commentary ready |
| `chat` | New persisted chat message |
| `leaderboard` | Updated prediction leaderboard |
| `over.completed` | Over settlement / prediction result |
| `innings.completed` | Innings status change |
| `match.status` | Match status change |

The required ball contract must remain intact even when additional event types are introduced.

## 10. Prediction Architecture

### 10.1 Prediction window

A prediction is accepted only before the target over begins. When the first delivery of that over starts, the prediction window is locked.

Use a transactional server-side check against the authoritative innings/over state. Do not trust a client countdown or client-provided lock status.

### 10.2 Rules

- Buckets: `0_5`, `6_10`, `11_PLUS`.
- One prediction per user per match/innings/over.
- Reject any prediction after over start.
- Unique database constraint prevents duplicate submissions.
- Settle once the over is complete.
- Exact bucket: 10 points.
- Adjacent bucket: 3 points.
- Non-adjacent bucket: 0 points.

Settlement must be idempotent so a retried over-completion event cannot award points twice.

### 10.3 Leaderboard

Leaderboard is derived from settled prediction points. Return deterministic tie-breaking fields (for example, points descending, then correct predictions descending, then stable user identifier/name order).

## 11. Chat Architecture

### 11.1 Request flow

```text
POST /api/matches/:id/chat
  -> JWT authentication
  -> Redis rate-limit check
  -> AI moderation classification
  -> Reject abusive content with HTTP 422
  -> Persist accepted message in PostgreSQL
  -> Broadcast persisted message over WebSocket
  -> Return success
```

### 11.2 Rate limit

- Maximum five messages per user in a rolling 10-second window.
- The sixth message in that window is rejected with HTTP `429 Too Many Requests`.
- Use a Redis-backed atomic rate limiter so multiple backend instances share counters.
- Rate-limit before calling the moderation model to reduce unnecessary AI calls.

### 11.3 Moderation

- Abusive/unsafe message: HTTP `422 Unprocessable Entity`.
- Valid message: persist, then broadcast.
- Do not broadcast a message before it is accepted and persisted.
- If moderation provider is unavailable, fail safely according to a documented policy; do not silently accept content that the system could not moderate.

## 12. AI Architecture — LangChain + Groq

### 12.1 Why this combination

- LangChain provides prompt orchestration, model integration and structured output handling.
- Groq provides hosted LLM inference.
- LlamaIndex is not required for this project because the required answers can be grounded in structured PostgreSQL queries rather than a document RAG pipeline.

Keep the Groq API key on the backend only.

### 12.2 AI Commentary

```text
Committed ball
  -> ball.created event
  -> BullMQ commentary job
  -> Commentary worker
  -> LangChain prompt + Groq
  -> Validate one-line output
  -> Save Commentary
  -> Publish commentary event
  -> WebSocket fans
```

- Commentary is asynchronous.
- One commentary record per ball (`ballId` unique).
- Job retries and failure status are tracked.
- AI failure must never roll back a committed ball or block the scoreboard.
- Commentary prompt receives only verified ball and match context.

### 12.3 Ask the Match

Use a controlled data-grounded pipeline:

1. Receive user question.
2. Classify it into an allow-listed intent (score, run rate, wickets, top scorer, player score, last-over runs, etc.).
3. If unsupported or requiring unavailable/future information, refuse.
4. Execute predefined parameterized Prisma queries.
5. Pass only retrieved facts and the question to LangChain + Groq for concise phrasing.
6. Return `{ "answer": "..." }`.

Do not give the LLM unrestricted SQL execution or let it invent missing statistics. If data is absent, explicitly say it is unavailable.

Example unsupported question: “Who will win tomorrow?” The system must refuse because the required future data is not available.

### 12.4 Moderation

Use Groq through LangChain for classification if the chosen model and latency are suitable. Validate the model output against a strict schema. Keep the HTTP `422` decision in backend code, not in frontend logic.

### 12.5 Prediction distinction

The mandatory user prediction game is bucket selection plus deterministic scoring. If an AI match forecast is added, use a transparent statistical calculation based on match state and optionally use Groq to explain it. Do not use an LLM as the source of truth for probabilities or prediction-game scoring.

## 13. PWA and Offline Scorecard

### Online flow

1. Service Worker caches the application shell and static assets.
2. Frontend fetches match data and ball history.
3. Save the latest scorecard, commentary and `lastSeq` in IndexedDB.
4. Continue updating IndexedDB as valid ball events arrive.

### Offline flow

- Show the cached application shell.
- Load the most recent scorecard and ball history from IndexedDB.
- Display a clear offline/stale-data indicator and last-updated time.
- Offline scorecard is read-only.
- Do not accept predictions, chat or Ask the Match requests offline.

### Reconnect flow

1. Detect online status.
2. Reconnect WebSocket with stored `lastSeq`.
3. Replay missed balls.
4. Apply events in sequence order.
5. Update IndexedDB and remove the stale/offline indicator.

PWA installation requires HTTPS in deployment. Browser support and service-worker caching behavior must be tested on target devices.

## 14. Voice Ask the Match

Use browser Web Speech APIs:

- `SpeechRecognition` / supported browser equivalent: speech-to-text.
- Existing `POST /api/matches/:id/ask`: obtain grounded answer.
- `SpeechSynthesis`: speak the answer.

Voice is a frontend interaction mode for the existing Ask endpoint, not a separate AI backend. Provide a text input fallback when speech recognition is unavailable or permission is denied. Clearly show microphone permission and listening state.

## 15. REST API Contract

### Mandatory endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/signup` | Public | Create fan account |
| POST | `/api/auth/login` | Public | Login |
| GET | `/api/matches` | Public | List matches |
| GET | `/api/matches/:id/balls?since=:seq` | Public | Ordered ball history/replay |
| POST | `/api/matches/:id/predictions` | Authenticated fan | Submit prediction |
| GET | `/api/matches/:id/leaderboard` | Public | Prediction leaderboard |
| POST | `/api/matches/:id/chat` | Authenticated fan | Moderated chat message |
| POST | `/api/matches/:id/ask` | Public or authenticated, per product policy | Ask grounded match question |
| POST | `/api/matches/:id/simulate` | Admin only | Simulator control |

### Required response contracts

Health:

```json
{ "status": "ok" }
```

Signup/login:

```json
{
  "token": "<jwt>",
  "user": {
    "id": "<id>",
    "name": "<name>",
    "email": "<email>",
    "role": "FAN"
  }
}
```

Ask:

```json
{ "answer": "Grounded answer from stored match data." }
```

Ball history:

```json
{
  "balls": [
    {
      "type": "ball",
      "seq": 101,
      "totalRuns": 4,
      "isWicket": false,
      "isLegal": true
    }
  ]
}
```

Keep the exact fields required by the hackathon contract. Additional fields are allowed only if they do not break contract validation.

### Useful additional endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/matches/:id` | Match details |
| GET | `/api/matches/:id/scorecard` | Current scorecard |
| GET | `/api/matches/:id/chat` | Chat history |
| GET | `/api/matches/:id/predictions/me` | Current user's prediction |
| GET | `/api/admin/dashboard` | Admin overview |

Do not replace or rename mandatory endpoints with these additional routes.

## 16. Authorization and Security

- Public signup always creates `FAN`; never accept a client-supplied admin role.
- Create the admin account through a protected seed/bootstrap process.
- Verify JWT on protected REST endpoints and WebSocket connections.
- Check `ADMIN` role server-side for simulator control.
- Fan calling simulator endpoint must receive HTTP `403 Forbidden`.
- Validate request body, parameters and query strings.
- Hash passwords with bcrypt.
- Keep JWT secret, Supabase database credentials, Redis URL and Groq API key in server environment variables.
- Never expose service-role/database credentials or Groq API keys in frontend bundles.
- Use CORS allow-list, secure production transport, safe error messages and request-size limits.
- Avoid logging passwords, tokens or sensitive headers.

## 17. UX and Accessibility (M7)

Every major feature must have:
- Loading state (skeleton or progress indicator).
- Empty state with a helpful explanation.
- Error state with retry or recovery guidance.
- Responsive mobile-first layout.
- Visible keyboard focus.
- Logical Tab order.
- Buttons usable with Enter/Space.
- Proper labels for form controls.
- Screen-reader announcements for important live updates and errors.
- Sufficient contrast; do not communicate status through color alone.

For rapidly changing live data, avoid announcing every decorative update to screen readers. Use appropriate, restrained `aria-live` regions.

## 18. Deployment Architecture

```text
Browser / PWA
  -> Vercel (React static frontend)
  -> Render (Express REST + WebSocket backend)
  -> Supabase (PostgreSQL)
  -> Managed Redis (BullMQ and rate limiter)
  -> Groq API (server-side AI calls)
```

Deployment requirements:
- Backend host must support long-lived WebSocket connections.
- Use `wss://` in production.
- Configure CORS and frontend API/WebSocket base URLs.
- Use persistent/managed Redis.
- Run Prisma migrations as part of controlled deployment.
- Ensure backend does not sleep during the live demo; a sleeping instance can interrupt simulator and WebSocket availability.
- Keep the simulator single-owner in the initial one-instance deployment.

## 19. Testing and Acceptance Criteria

| Test | Expected result |
|---|---|
| Health endpoint | `200`, `{ "status": "ok" }` |
| Signup/login | Returns `{ token, user }`; password stored hashed |
| Public signup with `role: ADMIN` | Still creates FAN or rejects role field |
| Score calculation | Correct runs, wickets, extras, legal balls and run rate |
| Simulator cadence | At least one delivery every three seconds while running |
| Prediction after over starts | Rejected |
| Duplicate prediction in same over | Rejected |
| Exact prediction bucket | 10 points |
| Adjacent prediction bucket | 3 points |
| Non-adjacent bucket | 0 points |
| Prediction settlement retry | No duplicate points |
| Sixth chat message in 10 seconds | HTTP `429` |
| Abusive chat message | HTTP `422`, not persisted or broadcast |
| Valid chat message | Persisted and broadcast |
| Unsupported Ask question | Refusal; no invented answer |
| WebSocket reconnect | Missed balls replay in ascending `seq` before live events |
| Duplicate/gap handling | Duplicate ignored; missing sequence recovered |
| Fan simulator request | HTTP `403` |
| Admin simulator request | Authorized action succeeds |
| PWA offline | Cached read-only scorecard and stale indicator |
| PWA reconnect | Missed balls synchronized from `lastSeq` |
| Voice unsupported/denied | Text Ask fallback works |
| M7 | Loading, empty, error and keyboard accessibility checks pass |

### Realtime load test

Test with multiple concurrent WebSocket clients. Verify:
- All clients receive every committed sequence.
- No gaps or duplicate application events.
- Fan-out latency target is under one second in the test environment.
- Reconnect replay returns all missed balls in order.

## 20. Non-Negotiable Engineering Rules

1. PostgreSQL is the source of truth; WebSocket is a delivery mechanism.
2. Persist a ball before broadcasting it.
3. Never let Gemini/Groq latency block scoring or scoreboard updates.
4. Enforce prediction locking and uniqueness in backend/database, not just UI.
5. Replay missed balls before switching a reconnecting client to live delivery.
6. Keep the mandatory REST and WebSocket contracts unchanged.
7. Enforce admin role server-side.
8. Keep unsupported AI questions grounded/refused.
9. Offline mode is read-only for the scorecard.
10. Prioritize correctness and tested core requirements over optional polish.
