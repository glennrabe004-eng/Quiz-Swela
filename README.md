# FlashDeck

A modern flashcard study app — create decks, flip cards with a smooth 3D animation, mark cards known/unknown, and run focused review sessions on what you haven't learned yet. Built as a card-catalog-inspired index-card UI.

## Stack
- Vite (vanilla JS, no framework)
- Tailwind CSS
- Vanilla JS with `localStorage` persistence (no backend needed)

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL (usually http://localhost:5173).

## Build for production

```bash
npm run build
npm run preview   # to preview the production build locally
```

The production files are output to `dist/`.

## Features
- **Decks** — create, rename (via edit in manage view), and delete decks of cards, shown as a "card catalog" sidebar.
- **Cards** — add a front/back pair, edit, or delete any card from a deck's manage view.
- **Study mode** — click the card (or press Space/Enter) to flip between front and back with a 3D flip animation. Use ← / → or the Prev/Next buttons to move through the deck.
- **Known / unknown** — mark each card "Got it" (known) or "Don't know" (unknown) — press `k` / `u` as shortcuts. Progress is saved per card.
- **Review mode** — toggle "Review mode" to study only the cards you haven't marked known yet.
- **Persistence** — everything is saved to your browser's `localStorage`, so your decks are still there next time you open the app.

## Project structure
```
index.html        entry HTML
src/main.js        app state, rendering, and event handling
src/store.js        localStorage-backed data store for decks/cards
src/style.css       Tailwind + custom card-flip / index-card styling
tailwind.config.js   design tokens (colors, fonts, shadows)
```
