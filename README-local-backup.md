# Bharat Trails: premium Indian tours and travel website

A complete front end for a fictional premium Indian travel brand. It keeps the
editorial, contour-map feel of the reference design and adapts it for Indian
tourism: cinematic Ladakh hero film, destination atlas, thirteen sample tours,
editorial experiences, sample guides, an interactive Ladakh itinerary, a
departures board, a three-step booking flow, contact and policy pages.

## Run it

```sh
bun install
bun run dev        # http://127.0.0.1:5318 (Vite + the demo Worker in workerd)
bun run typecheck
bun run build      # dist/client + dist/bharat_trails/index.js
```

## Pages

| Route | What it is |
| --- | --- |
| `/` | Home: hero film, destination atlas, tours, experiences, guides, sample itinerary, departures, sample stories |
| `/destinations` | Region-filtered destination index |
| `/destinations/:slug` | Destination guide with highlights, gallery, facts and related journeys |
| `/tours` | Tour finder: destination, budget (INR), duration, experience, month, difficulty, sort, pagination, empty state |
| `/tours/:slug` | Tour detail: overview, day-by-day itinerary, inclusions, stay, requirements, gallery, reviews placeholder, departures, booking form |
| `/experiences` | Eight editorial signature experiences |
| `/guides` | Labelled sample guide profiles |
| `/about` | Brand story, planning process and a demo-status checklist |
| `/departures` | Full sample departures board |
| `/book` | Three-step booking request with live estimate and confirmation |
| `/contact` | Validated enquiry form and FAQ |
| `/policies/privacy`, `/policies/terms`, `/policies/cancellation` | Sample policy documents |

## Edit it

- `src/data/brand.ts`: brand name, wordmark, contact details, navigation, homepage copy, footer.
- `src/data/destinations.ts`: the twelve destinations and atlas positions.
- `src/data/tours-*.ts`: all thirteen sample tours, itineraries, pricing and departures.
- `src/data/experiences.ts`, `people.ts`, `itinerary.ts`, `site.ts`: experiences, guides, Ladakh route, filters, policies and FAQs.
- `src/styles.css`: colour tokens, type, buttons, fields and motion.
- `src/shared/booking.ts`: pricing and validation shared by the form and Worker.
- `public/images`: local WebP photography. `public/hero.mp4`: hero film (Vikash Singh / Pexels).
- `src/worker/index.ts`: demo API routes.

## What is illustrative

All prices, departure dates, seat counts, booking states, guide profiles,
traveller stories, contact details, policies and itinerary details are
sample data. Rename or replace them before launch. No payment is taken and no
card details are collected.

The demo Worker validates forms and returns a reference. It does not store
data, send email or process payments:

| Route | Returns |
| --- | --- |
| `GET /api/health` | `{ ok: true }` |
| `GET /api/tours` | Tour summaries and departure seeds |
| `POST /api/bookings` | 201 `{ reference, waitlist, quote }`, 422 with `fieldErrors` |
| `POST /api/enquiries`, `POST /api/subscribe` | 201 `{ reference }`, 422 with `fieldErrors` |

## Deploy with Freebuff Sites

`deploy.json` points at the build output. After `bun run build`, deploy from
this directory with the Sites deploy tool.
