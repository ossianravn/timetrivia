# TimeTrivia: the play screen, three directions

The brief for milestone M0 of [the PRD](../PRD.md): three working prototypes of the play screen, on a phone, with movement and sound, from which Ossian picks one. The play screen is the whole game: a timeline, a card in hand, the lock, and what happens when the year shows.

Status, 2026-12-14: the three directions are built as prototypes in `prototypes/visual-directions/`. Section 7 is for the outcome.

## 1. Where it starts

The notes give the look: a curated museum archive. Warm off-white, charcoal ink, an expressive serif for titles and years, a plain sans for the interface, one muted colour per category.

Two things are already known about that look, from the sibling apps:

- **Cream cards on a cream page read as a web page.** Sevens' design brief lists it among the reasons What Player's first designs looked like a booking form: white or cream cards, hairlines, grey secondary text, nothing big, nothing to play with.
- **Three skins of one layout are one direction.** What Player's first three directions differed in colour and typeface only.

So the three directions here keep the archive's ground and differ in structure: how the timeline is held, how a card gets into it, and what the wrong answer looks like.

## 2. What all three share

**The ground.** Paper `#f3eee4`, ink `#1e1b18`, and five muted category colours: brass for Inventions, slate blue for Science and space, rust for World history, plum for Art and culture, sage for Everyday objects. Right and wrong are brighter than any category colour and always come with a shape (a tick, a cross).

**The year is the biggest type on the screen.** It is what the game is about, so it carries the voice. The only number on a card is its year: no catalogue numbers, stamps or plate marks.

**State is drawn.** Lives are three marks. A Daily is ten squares filling in. The score is a number, with no label where the place makes it clear.

**The moments.** Every direction answers the same moments, each with its own movement and sound:

| Moment | What happens in the rules | What the player must see |
| - | - | - |
| A card is dealt | The next card arrives in hand | Title, what the year marks, category, clue, and an empty place for the year |
| A gap is chosen | The card is shown in a gap; nothing is decided | Where it would go, between which two cards |
| Lock | The choice is committed | A clear, separate act within reach of the thumb |
| Right | The card stays | The year appears in its place; a short reward that climbs with each one in a row |
| Wrong | The card belongs elsewhere | It is marked, then travels to its true place while the view follows; a life goes |
| The run ends | Third miss, tenth Daily card, or the deck is out | The score, the best or the ten squares, the timeline to look back through, Play again |

**The first card teaches the game.** One card on the timeline, one in hand, two gaps named Earlier and Later. There is no instruction screen.

**The shared code.** `shared/engine.js` holds the rules and the dealer, `shared/cards.js` forty cards in English and Danish, `shared/sound.js` the synth, `shared/spring.js` springs and movement helpers, `shared/text.js` the interface texts. A direction is two files in `variants/` and brings a voice for the synth.

## 3. The three directions

### A, the rail

The notes' layout, built as print. **The timeline is a ruled vertical list; the gaps are the buttons.**

- **Structure.** Paper edge to edge. A thin ink rail runs down the screen. Each placed card is one row on it: the year in large serif numerals, the title beside it, a dot in the category's colour on the rail. No boxes around anything. The hand card is the one object on the screen: an ink-black card docked at the bottom.
- **Placing.** Every boundary between two rows is a gap with a mark on the rail. Tapping near a boundary opens it and shows the hand card there as a slip with an empty year. Tapping elsewhere moves it. Lock is a button in the dock.
- **Right.** The Lock button turns into a tick on green and the slip becomes a printed row: the year sets itself in.
- **Wrong.** The Lock button turns into a cross on red, the slip is marked, then it runs along the rail to its true gap while the list scrolls with it.
- **A long timeline.** From twelve cards the rows tighten to 44 points, so forty rows are three screens; a flick or two reaches any gap.
- **Type and voice.** Newsreader for years and titles. Sound is paper and wood: soft, dry, low.
- **What carries it.** Typography and restraint, as in NYT Games.
- **Its weakness.** It is the closest to a document. It has to earn "game" through the size of the years, the black card and the movement.

### B, the wall

A gallery wall. **The timeline is a row of plates you pan sideways; the card is carried to its place.**

- **Structure.** One deep, muted colour edge to edge: the colour of the hand card's category, so the wall changes with every card. The timeline runs left to right as paper plates hung from a rail, each with its year large on top. The hand card is a larger plate at the bottom.
- **Placing.** Pick the plate up and carry it to the row; the plates part under it and the row scrolls when it nears an edge. Letting go hangs it there as a preview. Tapping a hook between two plates does the same without dragging. Lock is a button where the plate was.
- **Right.** The year prints onto the plate and it settles on its hook with a small swing.
- **Wrong.** The plate drops askew, marked, then slides along the rail to its true hook while the row pans with it.
- **A long timeline.** Plates narrow as the row grows, and a strip across the top shows the whole timeline as ticks with the visible part marked; dragging on it jumps.
- **Type and voice.** Instrument Serif for years and titles. Sound is glass and bell: clear, bright.
- **What carries it.** Colour and objects, and time running the way people draw it. It is also the notes' desktop layout, so it is the one direction with a wide-window form.
- **Its weakness.** A phone is narrow: three or four plates show at once, and a long row needs the strip.

### C, the reel

A reel behind a fixed card. **Scrolling the timeline is choosing; the card always sits in a gap.**

- **Structure.** The screen is three bands. The top band is the card before the gap, the bottom band the card after it, each filling the width in its category's colour with its year very large. Between them sits the hand card on paper. A slim strip down the right edge shows every card as a tick and where the hand card is.
- **Placing.** Drag the timeline up or down behind the hand card; it snaps so the card always sits in a gap. A flick runs several steps. Tapping the top band steps earlier, the bottom band later. Dragging on the strip jumps. Lock is the wide button under the hand card.
- **Right.** The year rolls in on the hand card, which takes its colour and becomes a band of the reel.
- **Wrong.** The card is marked and the reel runs to where it belongs, the years passing like an odometer, and the card drops in there.
- **A long timeline.** A flick covers many bands; the strip reaches any gap in one drag.
- **Type and voice.** Source Serif 4, heavy, for the years. Sound is a ratchet and marimba: a click for every step.
- **What carries it.** Scale and movement. Nothing can be tapped by mistake, and both neighbours are always large enough to read.
- **Its weakness.** Only two neighbours show at a time; the whole timeline is the strip.

## 4. The bar a prototype must clear before Ossian sees it

The eight tests from Sevens' brief, for this game:

1. **Three-skin test.** No direction can be turned into another by swapping colours and typefaces.
2. **Side-by-side test.** A screenshot beside Wordle, Threes and Duolingo looks like it belongs with them, and not with a settings page.
3. **Name-off test.** With the name covered, a screenshot is recognisably this game.
4. **Squint test.** With eyes half closed, the timeline, the hand card and the lock are still clear.
5. **Across-the-room test.** Right and wrong can be told apart at three metres.
6. **Thumb test.** On a real phone in one hand, choosing and locking are within reach, and a touch is answered within a tenth of a second.
7. **Eyes-closed test.** With sound on and eyes shut, a run still makes sense: a step, a lock, right or wrong, the end.
8. **Worst-case test.** The longest Danish title and clue, a year like "ca. 2600 f.Kr.", three cards of the same year together, and a timeline of 39 cards on a 360×640 screen.

## 5. Trying them

```
python prototypes/serve.py
```

Port 4833. The dark line at the top of the screen opens the prototype's switches: direction, Endless or Daily, English or Danish, a timeline that starts with 1, 13 or 39 cards, sound, and reduced movement. The same switches are in the address: `?variant=B&mode=daily&lang=da&fill=38&sound=1`.

## 6. What building them showed

All three are built and play a whole Endless run and a whole Daily, in English and Danish. Each was driven with real taps and drags in a phone-sized headless browser at 390×844 and 360×640, with 39 cards on the timeline and with reduced movement, and B also in a 1280×800 window. The screenshots were read against the tests above.

| | Timeline cards in view on a phone | Reaching a far gap | What showed up |
| - | - | - | - |
| A, the rail | About nine rows; six on a 360×640 screen | Scroll the list, then tap | The docked card takes 262 points, which is 43% of the smallest screen. From twelve cards the rows drop what the year marks |
| B, the wall | Three to four plates | Pan the row, or drag the strip | Most placements after the first few need a pan. A carried plate must pass a neighbour's centre before the gap moves. The smallest plates drop what the year marks |
| C, the reel | The two neighbours | Flick, or drag the strip | The card always sits in a gap, so Lock is live before the player has chosen. Only the first card says that the timeline can be dragged |

Three things a headless browser cannot settle are left for the phone: how each direction sounds, how it feels under a thumb, and iOS Safari. Three cards of the same year together were not tried either; the 40 cards hold one such pair (1989).

Two findings that belong to the game whichever direction wins:

- **A tap just after a flick loses its click.** Chromium drops the click of a tap that follows a quick drag or a flick, so a Lock that waited for a click did nothing after the timeline had been flicked. A's gaps had the same fault: the first tap after a flick chose nothing, even four seconds later. In all three prototypes every control the player taps now answers the finger lifting (`shared/tap.js`); the real build does the same.
- **The category colours are stand-ins.** Sage was lightened so ink text reads on it (4.9:1), and every colour now takes either ink or paper text at 4.5:1 or better. Ochre is still too light to be a mark on paper (2.8:1, where 3:1 is the floor). The palette is chosen with the direction.

## 7. Outcome

To be written when Ossian has tried them on his phone.
