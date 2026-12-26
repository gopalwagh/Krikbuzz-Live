# Krikbuzz Live — System Architecture

## 1. Overview

Krikbuzz Live is a real-time cricket match centre built using a modular client-server architecture.

The application provides live match scores, ball-by-ball updates, predictions, a leaderboard, fan chat, and AI-assisted match interactions.

The system uses:

- **React + Vite** for the frontend.
- **Node.js + Express** for backend APIs.
- **WebSockets** for real-time event delivery.
- **PostgreSQL + Prisma ORM** for persistent storage.
- **JWT** for authentication and authorization.
- **Groq API** for external LLM capabilities.

The architecture separates HTTP-based operations from real-time communication:

- REST APIs handle authentication, match data, predictions, chat submissions, and other client requests.
- WebSockets deliver live match events, commentary, and chat updates.
- PostgreSQL stores application data and supports recovery after client disconnections.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    FAN["Fans / Users"]
    ADMIN["Admin"]

    subgraph FRONTEND["Frontend — React + Vite"]
        UI["Match Centre UI"]
        STORE["Redux Toolkit"]
        AXIOS["Axios API Client"]
        WSCLIENT["WebSocket Client"]

        UI <--> STORE
        UI --> AXIOS
        WSCLIENT --> STORE
    end

    subgraph BACKEND["Backend — Node.js + Express"]
        API["REST API Layer"]
        AUTH["Authentication & Authorization"]

        subgraph MODULES["Business Modules"]
            MATCH["Match Module"]
            SCORING["Scoring Module"]
            PREDICTION["Prediction Module"]
            CHAT["Chat Module"]
            AI["AI Module"]
        end

        SIMULATOR["Match Simulator"]
        HUB["WebSocket Hub"]

        API --> AUTH
        AUTH --> MATCH
        AUTH --> SCORING
        AUTH --> PREDICTION
        AUTH --> CHAT
        AUTH --> AI

        SIMULATOR --> SCORING
        SCORING --> HUB
        CHAT --> HUB
        AI --> HUB
    end

    subgraph STORAGE["Data Layer"]
        PRISMA["Prisma ORM"]
        DB[("PostgreSQL")]
        PRISMA <--> DB
    end

    GROQ["Groq API"]

    FAN --> UI
    ADMIN --> UI

    AXIOS <-->|"HTTP / JSON"| API
    WSCLIENT <-->|"WebSocket"| HUB

    MATCH <--> PRISMA
    SCORING <--> PRISMA
    PREDICTION <--> PRISMA
    CHAT <--> PRISMA
    AI <--> PRISMA
    AUTH <--> PRISMA

    AI <-->|"LLM Requests"| GROQ
```

### Architecture Layers

| Layer | Responsibility |
|---|---|
| Presentation | Displays match information and handles user interactions. |
| State Management | Maintains shared frontend state using Redux Toolkit. |
| API Communication | Sends HTTP requests through Axios. |
| Real-Time Communication | Receives live events through WebSockets. |
| API Layer | Handles incoming requests and routes them to backend modules. |
| Business Logic | Implements authentication, scoring, predictions, chat, and AI operations. |
| Data Access | Uses Prisma ORM to communicate with PostgreSQL. |
| External Services | Integrates Groq for LLM capabilities. |

---

## 3. Backend Module Design

The backend follows a modular structure. Each module is responsible for a specific part of the application's business logic.

### Authentication Module

Responsibilities:
- User registration and login.
- Password hashing using bcrypt.
- JWT access and refresh token handling.
- Authentication middleware.
- Role-based authorization.

Roles:
- `FAN`
- `ADMIN`

Public signup creates a FAN account. Administrative operations are protected by server-side role checks.

### Match Module

Responsibilities:
- Match listing and match information.
- Innings management.
- Match status management.
- Match-related data retrieval.

### Scoring Module

Responsibilities:
- Processing cricket deliveries.
- Updating runs and wickets.
- Tracking legal balls and overs.
- Maintaining ball sequence numbers.
- Calculating run rate.
- Persisting delivery records.

The scoring module is responsible for maintaining the consistency of match score information.

### Prediction Module

Responsibilities:
- Managing prediction windows.
- Accepting eligible predictions.
- Preventing duplicate predictions for the same user and over.
- Locking predictions when the over starts.
- Calculating prediction points.
- Generating leaderboard data.

Prediction scoring:

| Result | Points |
|---|---:|
| Exact bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect bucket | 0 |

### Chat Module

Responsibilities:
- Validating chat messages.
- Applying message rate limits.
- Moderating message content.
- Persisting messages.
- Broadcasting chat updates to connected clients.

### AI Module

Responsibilities:
- Generating ball commentary.
- Handling match-related questions.
- Moderating chat content using AI capabilities.
- Using stored match information for grounded answers.

Commentary generation is asynchronous so that external AI processing does not block the primary scoring flow. A fallback commentary mechanism is available when the external AI service is unavailable.

---

## 4. Real-Time Match Data Flow

The match simulator generates deliveries, while the scoring service processes and persists them before broadcasting the resulting event.

```mermaid
sequenceDiagram
    autonumber
    participant SIM as Match Simulator
    participant SCORE as Scoring Service
    participant DB as PostgreSQL
    participant HUB as WebSocket Hub
    participant CLIENT as React Client
    participant AI as AI Module

    SIM->>SCORE: Generate delivery
    SCORE->>DB: Persist delivery and updated score
    DB-->>SCORE: Persisted delivery with sequence number

    SCORE->>HUB: Broadcast ball event
    HUB-->>CLIENT: Ball event with seq

    SCORE-->>AI: Trigger commentary asynchronously
    AI->>DB: Persist commentary
    AI->>HUB: Publish commentary event
    HUB-->>CLIENT: Commentary update

    CLIENT->>CLIENT: Update match interface
```

### Why persist before broadcasting?

Persisting the delivery before broadcasting provides a reliable source of truth.

If a client disconnects or misses a WebSocket event, it can request the missing deliveries from PostgreSQL using its last received sequence number.

This avoids depending entirely on the client's temporary connection state.

---

## 5. WebSocket Architecture

Krikbuzz Live uses a WebSocket server attached to the HTTP server.

Clients connect using:

```text
/ws?matchId=<matchId>&since=<lastReceivedSeq>
```

Each ball event contains a monotonically increasing sequence number.

Example event:

```json
{
  "type": "ball",
  "seq": 12,
  "data": {
    "runs": 4
  }
}
```

The sequence number allows the server to identify which deliveries a client has missed.

### Reconnection and Replay Flow

```mermaid
sequenceDiagram
    autonumber
    participant CLIENT as Reconnecting Client
    participant WS as WebSocket Hub
    participant DB as PostgreSQL

    CLIENT->>WS: Connect with matchId and since=lastSeq

    WS->>DB: Find deliveries where seq > lastSeq
    DB-->>WS: Return missed deliveries ordered by seq

    WS-->>CLIENT: Replay missed ball events

    Note over WS: New incoming events are buffered during replay

    WS->>CLIENT: Flush buffered events in order

    Note over CLIENT,WS: Normal live event delivery resumes
```

### Reconnection Strategy

1. The client remembers the last received ball sequence number.
2. On reconnection, it sends the match ID and last sequence number.
3. The server fetches all persisted deliveries with a greater sequence number.
4. Missed deliveries are replayed in ascending sequence order.
5. Events arriving during replay are buffered.
6. Buffered events are flushed before normal live broadcasting resumes.

This design prevents clients from silently missing persisted ball events during temporary network interruptions.

---

## 6. Data Model

PostgreSQL is the central persistent storage layer. Prisma ORM is used for database access.

The following diagram represents the conceptual data model and its main relationships. It is not intended to replace the exact Prisma schema.

### Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ PREDICTION : submits
    USER ||--o{ CHAT_MESSAGE : sends

    MATCH ||--o{ DELIVERY : contains
    MATCH ||--o{ PREDICTION : receives
    MATCH ||--o{ CHAT_MESSAGE : contains

    USER {
        UUID id PK
        string name
        string email
        string password
        enum role
    }

    MATCH {
        UUID id PK
        string status
        string matchInfo
    }

    DELIVERY {
        UUID id PK
        UUID matchId FK
        int seq
        int innings
        int runs
        int legalBalls
    }

    PREDICTION {
        UUID id PK
        UUID userId FK
        UUID matchId FK
        int innings
        int over
        string bucket
        int points
    }

    CHAT_MESSAGE {
        UUID id PK
        UUID userId FK
        UUID matchId FK
        string text
        datetime createdAt
    }
```

### Main Entities

#### User

Stores registered application users.

Key responsibilities:
- User identity.
- Authentication information.
- Role management.

Roles determine which operations a user can perform.

#### Match

Stores match information and its current state.

Key responsibilities:
- Match identification.
- Match status.
- Innings and match information.

#### Delivery

Stores individual ball-by-ball delivery records.

Key responsibilities:
- Match reference.
- Innings information.
- Delivery sequence number.
- Runs and delivery-related scoring information.

The sequence number is important for real-time event recovery.

#### Prediction

Stores user predictions for upcoming overs.

Key responsibilities:
- User reference.
- Match reference.
- Innings and over.
- Selected prediction bucket.
- Awarded points.

A user should have only one prediction for a particular match, innings, and over. This is enforced through the application's uniqueness constraint.

#### ChatMessage

Stores messages sent by users in a particular match.

Key responsibilities:
- User reference.
- Match reference.
- Message content.
- Creation timestamp.

Persisted chat messages can be retrieved independently of the live WebSocket connection.

---

## 7. API and Communication Design

Krikbuzz Live uses two communication mechanisms.

| Communication | Used For | Technology |
|---|---|---|
| Request-response | Authentication, match details, predictions, chat submissions, leaderboard, Ask the Match | REST API |
| Server-to-client events | Ball updates, commentary, and chat updates | WebSocket |

### REST API Responsibilities

The REST API handles operations such as:

- Signup and login.
- Fetching matches.
- Fetching ball history.
- Submitting predictions.
- Retrieving leaderboards.
- Sending chat messages.
- Asking match-related questions.
- Triggering administrative match simulation.

### WebSocket Responsibilities

The WebSocket hub handles:

- Match-specific connections.
- Ball event broadcasting.
- Commentary updates.
- Chat event broadcasting.
- Sequence-based replay.
- Buffering events during reconnection recovery.

This separation keeps regular API operations independent from continuous live event delivery.

---

## 8. Architecture Trade-offs & Design Decisions

The project uses a relatively simple architecture to keep development, debugging, and deployment manageable while supporting real-time match functionality.

| Decision | Why It Was Chosen | Trade-off |
|---|---|---|
| Modular monolithic backend | Keeps related business logic organized without introducing distributed service complexity. | Modules share one backend deployment and runtime. |
| REST + WebSocket | REST is suitable for request-response operations, while WebSockets support live updates. | Requires managing both HTTP and persistent connections. |
| PostgreSQL | Provides persistent relational storage for users, matches, deliveries, predictions, and chat. | Requires careful query and transaction management as data grows. |
| Prisma ORM | Provides structured database access and schema management. | Complex database operations may require more explicit transaction handling. |
| Sequence-based replay | Allows disconnected clients to recover missed ball events. | Replay requires querying and ordering persisted deliveries. |
| Persist before broadcast | Makes the database the source of truth for ball history. | Database persistence adds work to the delivery processing path. |
| Asynchronous commentary | Prevents external AI response time from blocking scoring. | Commentary may arrive after the corresponding ball event. |
| Single WebSocket hub | Keeps live event routing straightforward for the current deployment. | A single-instance design is not sufficient by itself for horizontal WebSocket scaling. |
| JWT authentication | Supports stateless access-token verification and protected API operations. | Token expiry and refresh handling need careful coordination. |

### Current Limitations

The current implementation intentionally avoids introducing infrastructure that is not required for its present scope.

- Redis Pub/Sub is not currently implemented.
- Multi-instance WebSocket event distribution is not currently implemented.
- Large-scale concurrent client performance has not been established through a verified load test.
- Commentary can use a fallback when the external AI service is unavailable.

### Future Scalability Improvements

For larger deployments, the architecture can evolve through:

1. **Redis Pub/Sub:** Distribute match events between multiple backend instances.
2. **Horizontal Scaling:** Run multiple API and WebSocket server instances.
3. **Database Optimization:** Improve indexing, query efficiency, and connection management.
4. **Load Testing:** Measure event delivery latency and server capacity under high concurrent connections.
5. **Background Processing:** Introduce dedicated workers for AI commentary and other time-consuming tasks.

These are future improvements, not claims about the current deployment.

---

## 9. Deployment Architecture

The application is deployed using separate frontend and backend services.

```mermaid
flowchart TB
    USER["Browser / Mobile Browser"]

    subgraph VERCEL["Vercel"]
        FRONTEND["React + Vite Frontend"]
    end

    subgraph RENDER["Render"]
        BACKEND["Node.js + Express Backend"]
        WS["WebSocket Server"]
    end

    subgraph SUPABASE["Supabase"]
        DB[("PostgreSQL Database")]
    end

    GROQ["Groq API"]

    USER --> FRONTEND
    FRONTEND -->|"HTTPS API Requests"| BACKEND
    FRONTEND <-->|"Secure WebSocket (WSS)"| WS

    BACKEND --> DB
    WS --> DB
    BACKEND <--> GROQ
```

### Deployment Services

| Service | Platform | Purpose |
|---|---|---|
| Frontend | Vercel | React application hosting |
| Backend | Render | Node.js API and WebSocket server |
| Database | Supabase | Managed PostgreSQL database |
| LLM Provider | Groq | External AI capabilities |

---

## 10. Summary

Krikbuzz Live combines a modular backend, persistent relational storage, and WebSocket-based communication to deliver a real-time cricket match experience.

The most important architectural decisions are:

- Separating REST API operations from real-time event delivery.
- Persisting deliveries before broadcasting them.
- Using sequence numbers for missed-event recovery.
- Separating scoring, predictions, chat, authentication, and AI into independent backend modules.
- Keeping AI processing asynchronous so external service delays do not block the primary scoring pipeline.

The architecture prioritizes correctness of persisted match data, recoverability of live events, and maintainability of the application while leaving room for future scaling.