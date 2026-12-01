# Project memory

## Product intent & audience

- Karnataka (India) travel destination recommender that fights overtourism by surfacing hidden gems and less-crowded alternatives.
- Travelers select: region, trip length, budget, group size, experiences (with priority), and travel month.
- Ranks 18 real Karnataka destinations against user inputs and presents scored results with explanations.

## Brand personality & voice

- Sustainability-conscious travel guide; encourages分散 tourism and visiting places in-season.
- Explanatory tone: every recommendation shows *why* via score breakdowns, badges, and "Why we recommended this" sections.
- Practical and trustworthy, oriented toward production-quality UX.

## Visual design & UX direction

- Card-based result list; each card shows badges ("Hidden Gem"), crowd-level indicator, and seasonal tag ("In season" / "Off-season in [month]").
- Detail pages include score breakdown bars for each component, best-months listing, and recommendation rationale.
- Top pick prominently displays seasonal score bar.
- Aesthetic must be beautiful and non-cookie-cutter, production-worthy.
- Stack: Vite + React, JSX, Tailwind CSS, Lucide React icons; `@/` alias → `src/`.

## Decisions, constraints & rationale

- Scoring formula components (current weights): hidden-gem 25%, sustainability 15%, seasonal fit 10%, remainder on crowd pressure and quality.
- Seasonal fit scoring: full marks when travel month is in a destination's best months; partial credit for adjacent months; zero for off-season (place drops in rank).
- All 18 destinations already had best-months data in the database; seasonal logic was added to ranking rather than new data.
- Weights were rebalanced from prior values to accommodate the new seasonal component.
- No extra UI/theme packages installed; only lucide-react for icons.
- Build must pass (`vite build`) after every change.

## Open questions & assumptions

- Only 18 destinations currently — scope for expansion unclear.
- Seasonal fit relies on accuracy of the pre-existing best-months field per destination.
- More destinations may need to be added (user flagged "places need to be added").
- Regions, experiences, and budget tiers are assumed predefined; mapping logic not yet detailed in memory.