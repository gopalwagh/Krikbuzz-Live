# Krikbuzz Live — End-to-End Workflow

> This document describes the complete fan, admin, simulator, realtime, AI, prediction, chat, PWA and voice workflows for Krikbuzz Live.

---

## 1. Product Roles

### Fan

A fan can:
- Sign up and log in.
- Browse matches and open the demo match.
- View live scorecard and ball-by-ball updates.
- Reconnect and receive missed deliveries.
- Submit one prediction per over before the over starts.
- View prediction results and leaderboard.
- Send moderated live chat messages.
- Ask questions about stored match data.
- Use voice to ask the same questions.
- View the last cached scorecard while offline.

A fan cannot:
- Start, pause or resume the simulator.
- Access admin-only operations.
- Submit or modify a prediction after the target over starts.
- Submit a second prediction for the same innings and over.

### Admin

An admin can:
- Log in using an account provisioned by the project seed/bootstrap process.
- Open the admin dashboard.
- Monitor demo match status and connected fans.
- Start, pause and resume the simulator.
- Inspect basic operational information such as recent simulator and AI job failures.

Admin actions are checked by backend role middleware. Hiding an admin button in the UI is not authorization.

---

## 2. Application Entry and Authentication

### 2.1 Home page

```mermaid
flowchart TD
    A[Open Krikbuzz Live] --> B[Load app shell]
    B --> C[GET /api/matches]
    C --> D{Matches available?}
    D -->|Yes| E[Render match cards]
    D -->|No| F[Show empty state]
    C -->|Failure| G[Show error and retry]
    E --> H[Open demo match]
```

The home page displays the fictional demo match with a clear `DEMO / SIMULATED` label. It must not imply that simulated data is an official live fixture.

### 2.2 Signup

1. Fan opens Signup.
2. Enters name, email and password.
3. Frontend sends `POST /api/auth/signup`.
4. Backend validates fields and checks email uniqueness.
5. Backend hashes password with bcrypt.
6. Backend creates the user with role `FAN` regardless of any client-supplied role.
7. Backend returns `{ token, user }`.
8. Frontend stores the auth state safely according to the chosen token strategy and navigates to the home page.

Example request:

```json
{
  "name": "Rahul",
  "email": "rahul@example.com",
  "password": "example-password"
}
```

### 2.3 Login

1. User submits email and password.
2. Frontend calls `POST /api/auth/login`.
3. Backend verifies the password hash.
4. Backend issues a JWT and returns `{ token, user }`.
5. Frontend loads role-aware navigation.
6. A fan sees fan features; an admin sees the admin dashboard entry.

### 2.4 Admin provisioning

- Do not expose public admin registration.
- Create the initial admin using a controlled seed/bootstrap script and environment-provided credentials.
- Store only the password hash.
- Require JWT authentication and `ADMIN` authorization for all admin routes.

---

## 3. Fan Workflow — Match Centre

### 3.1 Open a match

1. Fan opens the match card.
2. Frontend requests match details and initial scorecard/ball history.
3. Backend reads the current match and innings state from PostgreSQL.
4. Frontend renders scoreboard, batsmen, bowler, overs, run rate and recent balls.
5. Frontend records the last applied ball sequence as `lastSeq`.
6. Frontend opens the raw WebSocket connection:

```text
/ws?matchId=demo&since=<lastSeq>
```

The WebSocket connection must be authenticated according to the application's auth policy.

### 3.2 Live ball update

```mermaid
sequenceDiagram
    participant SIM as Simulator
    participant SCORE as Scoring Service
    participant DB as PostgreSQL
    participant BUS as Event Bus
    participant WS as WebSocket
    participant FAN as Fan UI
    participant Q as BullMQ

    SIM->>SCORE: Generated delivery outcome
    SCORE->>DB: Transaction: insert Ball + update Innings
    DB-->>SCORE: Commit success
    SCORE->>BUS: Publish ball.created
    BUS->>WS: Broadcast ball event
    WS-->>FAN: type=ball, seq=N
    BUS->>Q: Enqueue commentary job
    FAN->>FAN: Apply event and update lastSeq
```

The fan UI updates:
- Total score and wickets.
- Overs based only on legal deliveries.
- Current run rate.
- Recent balls.
- Wicket/boundary visual state.
- Relevant player statistics.

The scoreboard does not wait for AI commentary.

### 3.3 Ball sequence rules

- Every committed ball has a match-wide increasing integer `seq`.
- A sequence is not reused across innings.
- Client applies only the next expected sequence.
- Duplicate sequence events are ignored.
- If a gap is detected, client requests replay/reconnect rather than skipping the missing ball.

---

## 4. Reconnect and Missed-Ball Replay Workflow

Example: fan last applied `seq=105`, then loses internet. Balls `106`, `107` and `108` are committed while disconnected.

```mermaid
sequenceDiagram
    participant FAN as Fan Client
    participant WS as WebSocket Server
    participant DB as PostgreSQL
    participant SIM as Live Event Publisher

    FAN-xWS: Connection lost after seq=105
    SIM->>DB: Commit seq 106, 107, 108
    FAN->>WS: Reconnect matchId=demo, since=105
    WS->>WS: Subscribe and buffer new live events
    WS->>DB: Query seq > 105 ORDER BY seq ASC
    DB-->>WS: 106, 107, 108
    WS-->>FAN: Replay 106, 107, 108
    WS->>WS: Flush buffered events in order, deduplicated
    WS-->>FAN: Continue live stream
```

### Server requirements

1. Authenticate connection.
2. Validate match ID and `since`.
3. Subscribe and buffer live events before querying replay history.
4. Fetch missed persisted balls ordered by ascending sequence.
5. Send replay events.
6. Flush buffered live events in ascending order, skipping duplicates.
7. Continue normal live delivery.

### Client requirements

- Persist `lastSeq` after applying an event.
- Never advance `lastSeq` over a sequence gap.
- Ignore duplicate events.
- Trigger recovery if the next expected sequence is missing.
- Update IndexedDB after successfully applying events.

---

## 5. Prediction Workflow

### 5.1 Fan submits prediction

Available buckets:
- `0_5` — 0 to 5 runs.
- `6_10` — 6 to 10 runs.
- `11_PLUS` — 11 or more runs.

Example request:

```http
POST /api/matches/demo/predictions
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "innings": 1,
  "over": 19,
  "bucket": "6_10"
}
```

### 5.2 Acceptance checks

Backend must check:
1. User is authenticated.
2. Match and innings exist and are in a valid state.
3. Target over has not started.
4. User has not already submitted a prediction for that match, innings and over.
5. Bucket is valid.

If the over has already started, reject the request. If the user already has a prediction for that over, reject the second submission. Enforce the unique constraint in PostgreSQL as well as service-level validation.

The client countdown is informational only. The server's persisted match state is authoritative.

### 5.3 Prediction settlement

When an over completes:
1. Calculate total runs in that over using the scoring records.
2. Convert total into the correct bucket.
3. Compare each submitted prediction.
4. Award points.
5. Mark prediction settled.
6. Update or derive leaderboard totals.
7. Publish leaderboard/over-completed event.

| User prediction vs actual bucket | Points |
|---|---:|
| Exact bucket | 10 |
| Adjacent bucket | 3 |
| Non-adjacent bucket | 0 |

Examples:

| Predicted | Actual | Points |
|---|---|---:|
| 0–5 | 0–5 | 10 |
| 0–5 | 6–10 | 3 |
| 0–5 | 11+ | 0 |
| 6–10 | 0–5 | 3 |
| 6–10 | 6–10 | 10 |
| 6–10 | 11+ | 3 |
| 11+ | 0–5 | 0 |
| 11+ | 6–10 | 3 |
| 11+ | 11+ | 10 |

Settlement must be idempotent: retrying an over-completed event must not award points twice.

### 5.4 Leaderboard

- Fan requests `GET /api/matches/:id/leaderboard`.
- Backend returns ranked users and settled points.
- Frontend displays rank, name and points.
- Leaderboard can be refreshed or updated through a WebSocket event after settlement.

---

## 6. Live Chat Workflow

### 6.1 Send a message

1. Fan enters a message.
2. Frontend sends `POST /api/matches/:id/chat`.
3. Backend authenticates the user.
4. Backend checks the rate limit.
5. Backend moderates the text.
6. If valid, backend saves the message.
7. Backend broadcasts the persisted message to connected match clients.
8. Frontend displays the message.

### 6.2 Rate limit

Maximum five messages per user in any 10-second window.

| Attempt | Expected result |
|---|---|
| 1st to 5th within 10 seconds | Continue to moderation |
| 6th within 10 seconds | HTTP `429 Too Many Requests` |

Use Redis-backed atomic rate limiting. Rate-limit before invoking the moderation LLM.

### 6.3 Moderation

- Abusive message: HTTP `422 Unprocessable Entity`.
- Valid message: persist and broadcast.
- Rejected messages must not appear in the public chat stream.
- Display a clear, accessible error in the sender's UI.
- If the moderation provider fails, follow a fail-safe policy rather than silently bypassing moderation.

---

## 7. AI Workflow — LangChain + Groq

### 7.1 AI commentary

```mermaid
sequenceDiagram
    participant EVENT as ball.created
    participant Q as BullMQ
    participant W as Commentary Worker
    participant LC as LangChain
    participant G as Groq API
    participant DB as PostgreSQL
    participant WS as WebSocket
    EVENT->>Q: Enqueue ball commentary job
    Q->>W: Process job
    W->>LC: Verified ball context + prompt
    LC->>G: Generate one-line commentary
    G-->>LC: Model response
    LC-->>W: Validated commentary
    W->>DB: Save commentary
    W->>WS: Publish commentary event
```

- One background job per committed ball.
- Commentary is generated from ball facts, not invented match events.
- Store one commentary record per ball.
- Retry transient failures.
- A failed commentary job must not affect score, ball persistence or WebSocket delivery.

### 7.2 Ask the Match

Example supported questions:
- Who is the top scorer?
- What is the current run rate?
- How many wickets have fallen?
- How many runs were scored in the last over?
- What is a specific batter's current score?

Flow:

```mermaid
flowchart TD
    A[Fan asks a question] --> B[POST /api/matches/:id/ask]
    B --> C[Classify question / intent]
    C --> D{Supported and data available?}
    D -->|No| E[Return a clear refusal]
    D -->|Yes| F[Run predefined parameterized DB query]
    F --> G[Pass verified facts to LangChain + Groq]
    G --> H[Return concise answer]
```

Example response:

```json
{
  "answer": "The current run rate is 7.75."
}
```

Unsupported question example: “Who will win tomorrow?” The system refuses because the stored match data cannot establish that future result.

Do not give the LLM unrestricted SQL access. Do not allow it to fabricate missing player or match statistics.

### 7.3 Moderation through AI

The moderation service sends the message for classification and validates the returned structured result. The backend decides whether to reject with `422` or persist the message. The model must not directly write to the database or broadcast messages.

### 7.4 AI prediction clarification

The required prediction game is a user-selected run bucket and deterministic points system. Any additional AI forecast should be separate and clearly labelled as an estimate. Use statistical calculations for probabilities and optionally Groq for explanation, rather than trusting free-form LLM guesses.

---

## 8. Admin Workflow

### 8.1 Admin login

1. Admin account is provisioned through the seed/bootstrap process.
2. Admin logs in through the normal login endpoint.
3. Backend verifies credentials and issues a JWT with role `ADMIN`.
4. Frontend displays admin navigation.
5. Every admin API still verifies the JWT and role on the server.

### 8.2 Admin dashboard

Dashboard can show:
- Demo match status.
- Current innings and score.
- Simulator status.
- Connected WebSocket fan count.
- Recent simulator errors.
- Recent failed AI commentary jobs.

These are operational monitoring features; a large content-management dashboard is not required.

### 8.3 Simulator control

Required endpoint:

```http
POST /api/matches/:id/simulate
Authorization: Bearer <admin-token>
```

Example action body (confirm the exact request shape against the hackathon-provided contract):

```json
{
  "action": "pause"
}
```

Supported actions in the application:
- `start`
- `pause`
- `resume`

Authorization flow:

```mermaid
flowchart TD
    A[POST simulate] --> B[Verify JWT]
    B --> C{Role is ADMIN?}
    C -->|No| D[403 Forbidden]
    C -->|Yes| E[Validate action]
    E --> F[Simulator Manager]
    F --> G[Return simulator status]
```

A fan must receive HTTP `403 Forbidden`, even if the fan calls the endpoint directly using Postman or a handcrafted request.

### 8.4 Simulator lifecycle

- Demo simulator can auto-start when the backend starts.
- Admin can pause and resume it.
- Pause stops new delivery generation but does not delete or roll back committed balls.
- Resume continues from the persisted innings state.
- Prevent multiple active loops for the same demo match.
- If multiple backend instances are introduced, use a distributed lock/leader mechanism.

---

## 9. PWA Offline Scorecard Workflow

### 9.1 First online visit

1. Browser loads the React app.
2. Service Worker installs and caches the app shell/static assets.
3. Frontend fetches match state and ball history.
4. Frontend stores the last scorecard, recent balls, commentary and `lastSeq` in IndexedDB.
5. Each successfully applied live ball updates the local cache.

### 9.2 Offline visit

1. Browser detects offline status.
2. Service Worker serves cached application assets.
3. Frontend loads cached scorecard and ball history from IndexedDB.
4. UI displays `OFFLINE` and the last-updated timestamp.
5. Scorecard is read-only.

Offline restrictions:
- No new prediction submissions.
- No chat sending.
- No Ask the Match requests.
- No claim that cached scores are currently live.

### 9.3 Reconnect

1. Browser detects online status.
2. Frontend reconnects to WebSocket using IndexedDB `lastSeq`.
3. Backend replays missed balls.
4. Frontend applies events in sequence order.
5. IndexedDB is refreshed.
6. UI returns to live mode.

---

## 10. Voice Ask the Match Workflow

1. Fan taps the microphone control.
2. Browser requests microphone permission if needed.
3. Speech recognition converts voice to text.
4. UI displays the recognized question for transparency.
5. Frontend calls the existing Ask endpoint.
6. Backend follows the same grounded Ask workflow.
7. UI displays the returned answer.
8. Speech synthesis reads the answer aloud.

Fallbacks:
- If speech recognition is unsupported, show text Ask input.
- If permission is denied, show a helpful explanation and text fallback.
- Allow the user to stop speech output.
- Voice does not bypass authentication, data-grounding or refusal rules.

---

## 11. Error, Loading, Empty and Accessibility Workflow (M7)

| Feature | Loading | Empty | Error |
|---|---|---|---|
| Match list | Match skeleton | No matches available | Retry loading matches |
| Scorecard | Score skeleton | Score not available yet | Retry scorecard |
| Ball commentary | Commentary placeholder | No commentary yet | Commentary unavailable |
| Prediction | Submit progress | No prediction submitted | Explain lock/duplicate/network error |
| Leaderboard | Ranking skeleton | No settled predictions | Retry leaderboard |
| Chat | Sending indicator | No messages yet | Show 422/429/network feedback |
| Ask the Match | Thinking indicator | No conversation yet | Show service/refusal error |
| Admin dashboard | Dashboard skeleton | No activity yet | Retry dashboard data |

### Keyboard and screen-reader basics

- All controls are reachable by keyboard.
- Tab order follows visual and logical order.
- Enter/Space activates buttons.
- Inputs have visible labels.
- Focus indicators are visible.
- Errors are associated with relevant form controls.
- Important status changes are announced using suitable ARIA live regions.
- Avoid excessive announcements for every minor live-score animation.
- Do not rely on colour alone to communicate status.

---

## 12. Complete Fan Journey

Example journey for a fan named Rahul:

1. Rahul opens Krikbuzz Live.
2. Home page loads available matches.
3. Rahul signs up or logs in.
4. Rahul opens the clearly labelled demo match.
5. Initial scorecard and ball history load from PostgreSQL.
6. Browser connects to `/ws?matchId=demo&since=<lastSeq>`.
7. New balls update the scoreboard in real time.
8. AI commentary appears asynchronously after generation.
9. Before the next over starts, Rahul submits one run-bucket prediction.
10. A second prediction for the same over is rejected.
11. Once the over starts, further predictions for that over are rejected.
12. Rahul chats with other fans; rate limits and moderation apply.
13. Rahul asks the AI about the current score or top scorer.
14. Unsupported future questions are refused.
15. Rahul uses voice to ask the same supported questions.
16. Internet disconnects; Rahul sees the cached read-only scorecard.
17. Internet returns; missed balls replay from his last sequence.
18. Over completes; prediction points settle.
19. Rahul views the updated leaderboard.

---

## 13. Complete Admin Journey

1. Admin opens the application and logs in.
2. Backend authenticates the admin and issues an `ADMIN` JWT.
3. Admin opens the dashboard.
4. Dashboard loads demo match status and operational metrics.
5. Admin monitors the simulator and connected fan count.
6. Admin can start, pause or resume the simulator.
7. Each simulator action is checked by backend authentication and role authorization.
8. Admin monitors recent simulator and AI job errors.
9. Fan requests to the simulator endpoint receive `403 Forbidden`.

---

## 14. End-to-End Acceptance Checklist

Use this checklist during final QA. Mark an item only after the behavior is implemented and tested.

### API and authentication
- [ ] `GET /api/health` returns `{ "status": "ok" }`.
- [ ] Signup returns `{ token, user }`.
- [ ] Login returns `{ token, user }`.
- [ ] Public signup cannot create an admin.
- [ ] Match list returns persisted match data.

### Cricket and realtime
- [ ] Every committed delivery is persisted with increasing integer `seq`.
- [ ] Overs count legal deliveries only.
- [ ] Run rate is correct.
- [ ] Simulator generates at least one ball every three seconds while running.
- [ ] Ball WebSocket event includes `type: "ball"` and `seq`.
- [ ] Reconnect sends `lastSeq` using `since`.
- [ ] Missed balls arrive in ascending order before live events.
- [ ] Duplicate and missing sequence handling is tested.

### Predictions
- [ ] One prediction per user per innings/over.
- [ ] Prediction after over start is rejected.
- [ ] Exact bucket awards 10 points.
- [ ] Adjacent bucket awards 3 points.
- [ ] Non-adjacent bucket awards 0 points.
- [ ] Settlement cannot award duplicate points.

### Chat
- [ ] First five messages in 10 seconds can proceed to moderation.
- [ ] Sixth message in 10 seconds is rejected with `429`.
- [ ] Abusive message is rejected with `422`.
- [ ] Rejected messages are not broadcast.
- [ ] Accepted messages are persisted and broadcast.

### AI
- [ ] Commentary is generated asynchronously from ball facts.
- [ ] AI failure does not block scoring.
- [ ] Ask the Match answers supported questions using stored data.
- [ ] Unsupported questions such as “Who will win tomorrow?” are refused.
- [ ] Voice uses the same Ask endpoint and has a text fallback.

### Admin
- [ ] Admin can control the simulator.
- [ ] Fan receives `403` from simulator control endpoint.
- [ ] Multiple simulator loops cannot run for the same match.

### PWA and M7
- [ ] App shell is available offline after caching.
- [ ] Last scorecard is readable offline.
- [ ] Offline UI shows stale/offline status.
- [ ] Reconnect synchronizes missed balls.
- [ ] Loading, empty and error states exist.
- [ ] Keyboard navigation and screen-reader basics are checked.

---

## 15. Implementation Order

1. Project setup, environment configuration and Prisma schema.
2. Seed teams, players, demo match and admin.
3. Auth and match REST APIs.
4. Scoring engine and simulator.
5. Persisted ball feed and raw WebSocket replay.
6. Prediction submission, locking, settlement and leaderboard.
7. Chat, Redis rate limiting and moderation.
8. BullMQ commentary worker and grounded Ask the Match.
9. Fan match-centre and admin UI integration.
10. PWA caching and IndexedDB offline scorecard.
11. Voice Ask integration.
12. Contract tests, reconnect tests, load checks, accessibility and deployment.

**Priority rule:** finish and test the required scoring, replay, prediction, chat, AI and admin contracts before spending time on optional visual polish.
