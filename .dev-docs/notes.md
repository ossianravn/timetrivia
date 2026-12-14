
> **Project Overview**
> Build a mobile-first, responsive web application for a chronological history game (similar to *Timeline* or *Wikitrivia*). Players place historical events, inventions, and cultural milestones onto a growing timeline in the correct chronological order.

> **Core Gameplay Loop**
> * **Setup:** Each round begins with 1 revealed anchor card on the timeline showing the event title and year.
> * **Turn Mechanics:** The player is dealt a hidden-year card showing the title, category badge, and a brief 1-sentence clue. They choose where to place it (before, between, or after existing timeline cards).
> * **Resolution:**
> * *Correct:* The year reveals with a subtle celebration animation, the card locks into place, and the player's streak increments.
> * *Incorrect:* The player loses 1 of 3 lives, the card highlights in red, and it smoothly animates into its true chronological position so the player learns from the mistake.
> * *Same-Year Rule:* If two events occurred in the same year, placing the card on either side counts as correct.
> 
> 
> 
> 
> **Categories & Game Modes**
> * **Categories:** Include a selectable mix of at least 5 categories (e.g., *Inventions*, *Science & Space*, *World History*, *Art & Culture*, *Everyday Objects*) plus an *All Mixed* mode, seeded with ~60–100 well-verified starter cards.
> * **Solo Streak Mode:** Endless survival mode tracking the current streak and saving the personal best in `localStorage`.
> * **Multiplayer Mode:** Start with **[choose one: local Pass-and-Play on one device / a shareable Daily Challenge using a seeded deck / real-time online rooms via WebSockets or Firebase]**, keeping game state cleanly separated from UI components so online multiplayer can be expanded easily.
> 
> 
> **Visual Design & Mobile-First UX**
> * **Aesthetic Direction:** Design an artistic, tactile "curated museum archive" aesthetic—warm off-white/parchment surfaces, rich charcoal ink typography (pairing an expressive serif for titles/years with a clean sans-serif for UI), subtle card elevation, and a muted, distinct accent color per category.
> * **Responsive Layout & Controls:**
> * *Mobile:* Use a vertical scrolling timeline with clear, tappable **"Place Here (+)"** insertion slots between cards (in addition to optional drag-and-drop) so thumb scrolling never conflicts with card placement. Keep the active card pinned neatly in a bottom dock.
> * *Desktop:* Expand into a spacious horizontal timeline with smooth panning/scrolling and hover-expanded insertion zones.
> 
> 
> 
> 
> **Data Structure & Future Image Readiness**
> * Store cards in a clean JSON schema: `{ id, title, year, displayDate, category, clue, imageUrl: null, imagePrompt: "" }`.
> * For Phase 1, render cards as refined typographic/editorial cards using category motifs or minimal iconography. Structure the card layout with a modular media container so AI-generated illustrations can be dropped into `imageUrl` later without breaking the visual hierarchy.
> 
> 
> **Technical Preferences**
> * **[Optional: Specify stack, e.g., React + Tailwind CSS + Framer Motion, or single-file HTML/JS prototype]**
> * Prioritize smooth transitions, clear visual feedback, and zero layout shift when cards reveal or slide into place.
> 
> 
