# Freightline

A turn-based supply chain management game for training managers. You run global logistics for a manufacturer and deliver orders on time, on budget and with low emissions by choosing between air, ocean, rail and truck. Every week brings new orders, and disruptions such as canal blockages, port strikes and driver shortages force trade-offs between cost, speed, carbon and resilience.

Open `index.html` in a browser to play. It is one self-contained file with no dependencies, works on phones and desktops, and saves progress in the browser.

## How it plays

- **Weekly turns.** New orders arrive each week. Each order shows its cargo, tonnes, route, due week and what the customer pays if it arrives on time.
- **Route choice.** Every order offers several routes (for example Ocean → Truck, Rail → Truck, Air → Truck), each with its cost, arrival week, CO₂ and expected profit. A late delivery earns only the price of the slower service, minus a late penalty.
- **Featured carriers.** Jet Stream flies all air freight (block-space contracts, Express bookings, cold-chain certified, Tailwind on eastbound long-haul). Mile Markers Freight runs all trucking (dedicated-fleet contracts, backhaul credits, a mile marker every 100 km on the map). The Jet-to-Door handover from a Jet Stream flight to a Mile Markers truck takes no extra time. Each carrier rates you from 1 to 5 stars.
- **Distribution centres.** Lease DCs in Duisburg, Kansas City and São Paulo, move stock in early by cheap modes, and fill orders from stock in a day or two.
- **Disruptions.** Ten event types arrive as decision cards with two responses, each with a visible cost and a hidden risk.
- **Scorecard.** On-time in-full (30%), total landed cost (25%), carbon (15%), inventory health (15%) and resilience (15%). Every 13 weeks the CFO, customers, board and CEO grade you and grant a bonus or impose a constraint. If cash is below zero at the end of a week, the game ends.

## Scenarios

| # | Scenario | Weeks | Lesson |
| --- | --- | --- | --- |
| 1 | Tutorial: First Shipment | 8 | What each mode costs and how fast it is |
| 2 | Peak Season | 16 | Forecasting and pre-positioning stock |
| 3 | The Canal Is Blocked | 16 | Agility and intermodal rerouting |
| 4 | Cold Chain | 12 | Speed versus cost on high-value goods |
| 5 | Net Zero by Year End | 26 | Sustainability as a cost driver |
| 6 | Just-in-Time Under Fire | 16 | Lean versus resilient supply chains |
| 7 | Global Network | 52 | Integrated, balanced decisions |

## For facilitators

- **Team code.** Teams that enter the same code on the start screen get the same orders and disruptions, so their scores are comparable.
- **Facilitator controls** (gear icon): change KPI weights, change how often disruptions happen, and trigger a specific disruption next week.
- **Decision log.** Download or copy every booking, response and result as CSV for the debrief. The end screen lists five debrief questions.

## Development

The page is built from `src/`:

```
node build.js            # writes index.html from src/template.html, style.css, engine.js, ui.js
node tests/bot.js        # headless playtest: every scenario, 3 strategies, 12 seeds, invariant checks
python3 tests/ui_test.py # browser playthrough on phone and desktop viewports (needs Playwright)
```

Costs, transit times and emissions are simplified for play and directionally realistic, not market rates. Jet Stream and Mile Markers Freight are the featured carriers; Bluewake Shipping and Ironline Rail are invented, as are all customers.
