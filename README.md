<img src="https://lexicongruppen.se/media/wi5hphtd/lexicon-logo.svg" alt="Lexicon" width="150" />

# Flight Reservation UI

A React and TypeScript frontend for a provided Spring Boot flight booking API, extended with SkyAssist, an AI booking assistant.

Users can browse flights, book one with a name and email, look up their bookings by email, and cancel a booking. They can also do all of this in a chat with SkyAssist.

> This repository is reused for two project tests: **1.** the React frontend, **2.** SkyAssist, the AI assistant (Spring AI + OpenAI) on branch `feat/ai-assistant`.

![Flights list](docs/screenshots/flights.webp)

---

## Contents

- [Features](#features)
- [SkyAssist (AI assistant)](#skyassist-ai-assistant)
- [Screens](#screens)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [API](#api)
- [Implementation notes](#implementation-notes)
- [Design](#design)
- [Known limitations](#known-limitations)
- [Git workflow](#git-workflow)
- [What I would do next](#what-i-would-do-next)

---

## Features

| Feature | Notes |
|---|---|
| View all flights | One row per flight: flight number, status, destination, times, price |
| View available flights only | URL-driven filter, `?available=true`; rows collapse and expand with a 500ms transition |
| Book a flight | Inline form, opens under the selected row |
| Look up bookings by email | Server-side filter by passenger email |
| Cancel a booking | Same row, with a pending state |
| Responsive navigation | Inline links above 768px, a glass menu below; **Ask SkyAssist** opens the chat |
| SkyAssist chat | Floating AI assistant on every page, also opened from the navbar. Searches, books, and cancels flights. |
| Footer | Navbar-width glass footer docked to the bottom, with a pale LEXICON watermark. Help center, Contact, Privacy, Terms and social buttons are placeholders. |

## SkyAssist (AI assistant)

| Part | Implementation |
|---|---|
| Model | OpenAI through Spring AI `ChatClient` |
| System prompt | Role, booking and cancel rules, confirm-before-acting, never invent data |
| History | Last 10 messages per `conversationId`, stored with the Spring AI JDBC session repository |
| Tools | Search available flights (flight number, destination, max price, date), find all flights, book, cancel, show my bookings |
| Validation | The booking tool validates name and email with the DTO rules before it calls the service |
| Streaming | `POST /api/chat/stream` returns the reply as a `Flux<String>` |
| Current date | The prompt gets today's date on every request, so "tomorrow" works |
| Language | Replies in the user's language. Names and emails do not change it; the default is English. |
| Chat UI | Opened by the floating button or **Ask SkyAssist** in the navbar. Header reads "SkyAssist / AI flight assistant". Full screen below 640px, a panel above. Markdown replies, typing indicator, error message. |
| Suggested prompts | Starter buttons in an empty chat: available flights, my bookings, cancel |
| Flight cards | Flight numbers in a reply are matched against `GET /api/flights` and shown as cards with a Book button |
| Confirm buttons | A summary ends with "Reply confirm to continue." The UI detects it and shows Confirm and No. |
| Live refresh | After each reply, the cards and the flights page refetch, so a chat booking shows at once |
| Separate chats | One `conversationId` per browser tab, in `sessionStorage` |

## Screens

| Booking form | My bookings |
|---|---|
| ![Booking form](docs/screenshots/booking-form.webp) | ![My bookings](docs/screenshots/bookings.webp) |

---

## Tech stack

| Layer | Tool |
|---|---|
| UI | React 19 |
| Language | TypeScript |
| Build | Vite 8 |
| Routing | React Router 7 |
| Markdown | `react-markdown`, `remark-gfm` |
| Styling | Tailwind CSS v4 |
| Icons | `lucide-react` |
| Lint | oxlint |
| API | Spring Boot 4, Java 25, MySQL |
| AI | Spring AI 2.1, OpenAI |

---

## Architecture

```
frontend/src/
├── App.tsx              route shell; owns the shared chat open state
├── api/
│   ├── chat.ts          chat and streaming endpoints
│   ├── client.ts        fetch wrapper, error parsing
│   ├── flights.ts       one function per endpoint
│   └── types.ts         mirrors the backend DTOs
├── components/
│   ├── BookingForm.tsx  form with client-side validation
│   ├── ChatFlightCard.tsx  compact flight card for the chat
│   ├── ChatWidget.tsx   controlled chat panel: messages, input, states
│   ├── FlightListHeader.tsx  column labels for the list
│   ├── FlightRow.tsx    collapsible row: flight, route, price, action, footer
│   ├── Footer.tsx       navbar-width footer with legal links, socials, LEXICON watermark
│   ├── Navbar.tsx       floating glass bar, mobile menu, Ask SkyAssist trigger
│   └── Toast.tsx        bottom toast, rendered in a portal
├── lib/
│   ├── cache.ts         in-memory list cache
│   ├── conversation.ts  conversation id in sessionStorage
│   ├── flightEvents.ts  "flights changed" browser event
│   ├── flightNumbers.ts finds flight numbers in a reply
│   └── format.ts        date, time, EUR price
└── pages/
    ├── FlightsPage.tsx
    └── BookingsPage.tsx
```

Rules the code follows:

- `api/` owns HTTP. Components receive props only.
- All state is local. No global store. The chat open state lives in `App` so the navbar and floating button control one widget.
- No UI library. The brief asks for hooks, so the UI is built from hooks.
- A component is extracted when it is reused, or when a block carries its own state. Pages stay long because they compose; they do not render.

Backend AI code lives in its own package:

```
backend/src/main/java/se/lexicon/flightbooking_api/
├── ai/
│   ├── ChatService.java         ChatClient, system prompt, memory advisor
│   └── FlightBookingTools.java  @Tool methods; validate, then call the service
└── controller/ChatController.java   POST /api/chat, /api/chat/stream
```

`FlightBookingTools` is the AI's entry point, like a controller is for HTTP. The business rules stay in `FlightBookingService`.

### Data flow

```
route → page → api/ → fetch → client.ts
                    ↓
                JSON or ProblemDetail
                    ↓
          page state → components
```

---

## Getting started

### Prerequisites

- Node.js 20.19 or newer
- JDK 25
- MySQL on `localhost:3306`

### 1. Backend

```bash
cd backend
./mvnw spring-boot:run
```

Windows:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Set the OpenAI key first. It is read from the environment and never stored in the repository:

```bash
export OPENAI_API_KEY=your-key        # PowerShell: $env:OPENAI_API_KEY="your-key"
```

The API runs on `http://localhost:8080`. Swagger UI: `http://localhost:8080/swagger-ui.html`.

The seed runner inserts 10 flights once, then skips while the table is not empty.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173`. The backend CORS config allows this port.

### Environment

```bash
cd frontend
cp .env.example .env
```

| Variable | Default |
|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080` |

### Scripts

| Command | Action |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type-check and production build |
| `npm run preview` | Preview the build |
| `npm run lint` | oxlint |

---

## API

Base URL: `http://localhost:8080`

| Method | Path | Body | Success |
|---|---|---|---|
| GET | `/api/flights` | – | 200 `FlightListDTO[]` |
| GET | `/api/flights/available` | – | 200 `AvailableFlightDTO[]` |
| POST | `/api/flights/{flightId}/book` | `{ passengerName, passengerEmail }` | 200 `FlightBookingDTO` |
| GET | `/api/flights/bookings?email=` | – | 200 `FlightBookingDTO[]` |
| DELETE | `/api/flights/{flightId}/cancel?email=` | – | 204, empty body |
| POST | `/api/chat` | `{ conversationId, message }` | 200 `{ reply }` |
| POST | `/api/chat/stream` | `{ conversationId, message }` | 200 text stream |

### Contract notes

- `DELETE` returns **204 with no body**. The client never parses it.
- Errors use RFC 9457 `ProblemDetail`. The UI shows the `detail` field.
- Dates are local ISO strings, for example `2026-11-20T09:10:00`. No timezone.
- `GET /api/flights` includes `status`. `GET /api/flights/available` does not.
- The API sends `price` with no currency. The UI formats it as EUR.

---

## Implementation notes

These are the decisions worth explaining in a review.

| Problem | Approach |
|---|---|
| Filter must survive a refresh and be shareable | The filter is a URL parameter, not component state. The checkbox reads and writes `?available=true`. |
| Navigating between pages flashed a loading bar | The last list is kept in a module-level cache and painted on remount, then revalidated. The refresh only dims the list if it takes longer than 150 ms. |
| The booking form snapped open and closed | The form stays mounted. The wrapper animates `grid-template-rows` from `0fr` to `1fr`, so both directions animate to the content height without hardcoded values. |
| Toggling Available only snapped the flight list | Flight rows stay mounted and animate `grid-template-rows` and opacity over 500ms. New rows mount with Tailwind's `starting:` state so remounts still animate, and hidden rows are `inert`. |
| A fast filter toggle could let an old response win | The load effect sets a `cancelled` flag on cleanup and ignores stale results before updating state or cache. |
| A hidden form or chat panel stayed in the tab order | `inert` on the collapsed wrapper or closed panel. It removes the subtree from the accessibility tree and blocks focus. |
| Navbar and floating button needed to open the same chat | The open state lives in `App`. `Navbar` calls `onOpenChat`; `ChatWidget` is controlled by `isOpen` and `onOpenChange`. |
| The assistant had inconsistent labels and names | SkyAssist is used everywhere: navbar trigger **Ask SkyAssist**, chat header **SkyAssist / AI flight assistant**, button labels, errors, input placeholder, and README. |
| The toast appeared mid-page | The route wrapper animates with a transform, which captures `fixed` children. The toast renders into `document.body` with a portal. |
| Duplicate seed rows on every restart | The provided runner now checks `count() > 0` before inserting. |
| The AI could book with an invalid name or email | Tools call the service directly, so the controller's `@Valid` never runs. The booking tool runs the same DTO rules with `Validator` and returns the messages to the model. |
| OpenAI rejected every request after tools were added | `gpt-6-luna` does not allow tools with reasoning on `/v1/chat/completions`. `reasoning-effort` is set to `none`. |
| The chat could not show flight cards: the API sends text only | The frontend finds flight numbers in the reply and looks them up in the flight list it already loads. No backend change. |
| A booking in the chat left the flights page stale | The chat fires a `flights:changed` window event. The page listens and bumps its `reloadKey`. |
| "Show me FL009" failed for a booked flight | The search tool only sees available flights. The tool descriptions now send flight-number questions to the all-flights tool. |
| The AI answered in Tamil after "book fl002 baraa ja, …" | Names and emails carry no language. The prompt keeps the earlier language, or English. |
| Wide Markdown tables broke the chat bubble | The prompt asks for lists and EUR prices. `remark-gfm` still renders a table, and it scrolls sideways. |
| Slow or failed request leaves a stale screen | An error never replaces a list that is already on screen. A banner appears above the current data, and the next visit refetches. |

---

## Design

The interface is a booking tool, not a marketing page. The price and status are visible without a click, and each row has one primary action.

### Tokens

| Token | Value |
|---|---|
| Background | Sky photo with two radial highlights and an indigo wash |
| Surface | `white/40` to `white/75`, `backdrop-blur-2xl` |
| Navbar | `white/55`, `backdrop-blur-xl`, `backdrop-saturate-150`, `max-w-6xl` |
| Footer | Same `max-w-6xl` width as the navbar, docked to the bottom, `rounded-t-2xl`, `white/65` to `white/30` glass |
| Watermark | `LEXICON`, `indigo-400/20`, `font-semibold`, `tracking-[0.15em]`, `clamp(3rem, 16vw, 13rem)` |
| Text | `slate-900` |
| Muted text | `slate-500` and `slate-600` |
| Primary | `slate-900` |
| Success | `emerald-100` fill, `emerald-700` text |
| Danger | `rose-50` fill, `rose-200` border, `rose-700` text |
| Radius | `rounded-md` for controls and cards; `rounded-t-2xl` for the footer |
| Type scale | 11px label, 13–15px UI, `text-3xl` heading |
| Font | System sans, no download |

### Footer

The footer shares the navbar's `max-w-6xl` width and alignment, with no gap below it. It holds the brand, route links, no-op Help center / Contact / Privacy / Terms buttons, copyright, and no-op social icons. The oversized pale `LEXICON` wordmark sits beneath the links and stays fully visible. On viewports narrower than 1312px, extra bottom padding reserves space for the floating chat button so it covers neither the wordmark nor the links.

### Accessibility

- Every form field has a label. Labels are linked with `useId`.
- The chat launcher and close button expose `SkyAssist` labels.
- The mobile menu button exposes `aria-expanded` and `aria-controls`.
- The toast uses `role="status"` and `aria-live="polite"`.
- Decorative icons are `aria-hidden`.
- Hidden content uses `inert`, never a focusable tree under `aria-hidden`.

---

## Known limitations

- One passenger per flight. There is no seat inventory.
- Email is the only identity. No authentication.
- The API sends no currency. EUR is a display decision on the frontend.
- Stale filter responses are ignored after a fast toggle, but the requests are not aborted at the network level with `AbortController`.
- The frontend does not add airports, sorting, or payments. The API has no data for them.
- The footer's Help center, Contact, Privacy, Terms and social buttons are visual placeholders with no destinations yet.
- The chat shows only the messages of the current page visit. The backend keeps the history, but there is no endpoint to load it yet.
- The AI can still make mistakes. Java validation and service rules protect the data.
- Confirm-before-acting is a prompt rule. The AI usually follows it, but code does not enforce it.
- Flight cards depend on the AI writing flight numbers, which the prompt requires.

---

## Git workflow

- `main` holds working code. One branch per feature, merged with `--no-ff`.
- Small commits in the form `type(scope): summary`.

| Prefix | Use |
|---|---|
| `feat` | New behaviour |
| `fix` | Repair a defect |
| `style` | Presentation only |
| `refactor` | Structure change, same behaviour |
| `docs` | Documentation |
| `chore` | Setup and tooling |

`npm run build` and `npm run lint` must pass before a merge.

---

## What I would do next

1. Move the flight cache into a small query hook with a stale time.
2. Add `AbortController` to cancel superseded fetches instead of only ignoring their results.
3. Add a booking route with a deep link, so a booking page can be shared.
4. Add component tests for the API layer's error parsing.
5. Hook up real destinations for the footer's Help center, Contact, Privacy, Terms and social links.
6. Login, so "my bookings" uses the signed-in user and not a typed email.
7. A booking reference code plus email for lookups.
8. Server-side confirm: a book or cancel tool only creates a pending action, and a separate confirm request runs it. Then the confirm step is enforced in code, not only in the prompt.
9. A history endpoint, so old chat messages and their times show after a reload.
10. Send flight data next to the reply text, so the cards do not depend on flight numbers in the text.
11. Context quick replies from the backend, with structured output.

---

Built as part of the Lexicon ReactJS and Spring AI courses.
