# TimeTrivia: product requirements for the MVP

TimeTrivia is a history game for the phone. You are handed one card at a time (an invention, an event, a work of art) with its year hidden, and you put it where it belongs on a growing timeline. A right placement shows the year and stays. A wrong one costs a life and slides to its true place, so you see what it came after and before.

Status, 2026-12-15: **draft 0.5.** The first milestone (M0, the feel) is done: after turning down three prototypes of the play screen, Ossian picked **the bloom**, where time is one glowing plant (8.1). The second (M1, Endless) is under way: the game is built on the 40 prototype cards and is not online yet; the card script, the cards page and the 100 cards are missing. Ossian has ruled on the five decisions that shape the game: the Daily with result links as the multiplayer, the rules running in the app, a Daily of ten cards with no lives, the Endless score, and English with Danish. Section 15 records them, with five smaller proposals and four open questions that can wait.

Source: [the notes](notes.md). The approach follows the sibling apps Wassup, Sevens and What Player wherever it fits: the stack, the hosting, prototypes before features, and a card bank that is written by a model and read by the founder.

Requirements carry an id and a priority: **Must** (in the MVP), **Should** (in the MVP if time allows), **Could** (after the MVP unless it is cheap). "TimeTrivia" is a working name (O1).

## 1. Summary

- A mobile-first web game, installable to the home screen and laid out properly on a desktop too.
- Two ways to play on one card bank. **Endless**: place cards until the third miss, in one category or all mixed, and beat your own best. **Daily**: ten cards, the same for everyone that day, ending in a result you can paste into a chat.
- A Daily result is a link. Whoever opens it plays the same ten cards and sees the two results side by side. This is the MVP's multiplayer (P1).
- The cards are the product: about 400 at the end of the MVP, each with a year that has a source and has been read by the founder.
- It feels like a game: the timeline is a thing you handle, right and wrong are events, and sound and movement say the same thing at the same instant.
- Same stack, repository layout and hosting as Wassup, Sevens and What Player.

## 2. Goals and success criteria

| Id | Goal | Measured by |
| - | - | - |
| G1 | **Play in five seconds.** A first-time visitor from any link has a card in hand with no account, install or instructions. | Time from page interactive to the first card in hand ≤ 5 s; share of link recipients who finish unaided |
| G2 | **Every placement teaches.** A wrong card travels to its true place and the year stays readable, so a miss leaves you knowing more. | Unprompted "I didn't know that" in testing; a card missed once is placed right more often the next time |
| G3 | **Every year can be trusted.** One wrong year ends the trust in all of them. | Cards found wrong after release under 2% |
| G4 | **A reason to come back, and to send it.** The Daily ends cleanly and its result is worth pasting. | Dailies played per person per week; results shared per Daily played |
| G5 | **Nothing in the way.** No ads, shop, currency or pop-ups; nothing interrupts a run. | A review of every screen between Play and the result |
| G6 | **It feels like a game.** With the name covered, a screenshot is recognisably this app and could sit beside Wordle and Threes. | The eight tests in Sevens' design brief, applied to the play screen |

**The MVP is complete** when ten people from Ossian's network can play for two weeks without hitting a wall: a Daily every day, each other's results to beat, and Endless runs in any category, without meeting a wrong year or an order that is open to argument.

**Pilot signals.** Starting thresholds to learn from; the pilot may move them.

| Signal | Pass |
| - | - |
| Link recipients who finish their first Daily unaided | 6 of 10 |
| Testers who play the Daily on 8 of the 14 days | 5 of 10 |
| Daily results shared, of Dailies played | 1 in 4 |
| Cards reported or found wrong | Under 2% |
| Endless runs per visit | Recorded, no target |

**Outside the MVP**

- Pass-and-play on one phone, and live rooms (section 15, Later).
- Accounts, an Everyone leaderboard, notifications.
- Illustrated cards. The fields for them are there from the start (CARD-6).
- A timer, points for speed, day streaks.
- Native apps.

## 3. Players

**The wedge: adults who like knowing things and have someone they like beating.** The same people Sevens is for, on a quieter game: no clock, a few minutes, something learnt.

| Player | Arrives by | Needs |
| - | - | - |
| The solo player | Their own habit | Two minutes with a clean end (the Daily), or one more run (Endless) |
| The invitee | A result link in a chat, with no account | To be placing a card within five seconds, and to know who sent it |
| The sender | Having finished a Daily | A result that says how it went without giving the cards away |
| The operator | The cards page | To read, keep, fix and drop cards, and to see which cards people get wrong (Ossian at first) |

## 4. Glossary

| Term | Meaning |
| - | - |
| Card | One dated thing: a title, what the year marks, a clue, a category and a year |
| Bank | Every card with status `kept` |
| Timeline | The placed cards of a run, in order of year, each showing its year. On screen it is the plant, and each card is a flower on its stem |
| Anchor | The one card already on the timeline when a run starts |
| Hand card | The card waiting to be placed; its year is hidden. On screen it is the bud |
| Gap | A place a card can go: before the first card, between two neighbours, or after the last |
| Lock | Committing the hand card to a gap, by holding the bud; it cannot be changed |
| Resolve | What follows a lock: the year appears, and the card stays or travels |
| Miss | A wrong placement |
| Run | One game from the anchor to its end |
| Deck | What a run draws from: one category or All mixed |
| Dealer | The rule that picks the next card |
| Margin | How many years a "circa" date may be off; 0 for an exact year |
| Endless | A run that ends on the third miss |
| Daily | The day's run of ten cards, the same for everyone, played once |
| Result link | A Daily result as an address that others can play against |
| Operator | The person who reads, keeps and monitors cards |

## 5. How it plays

**J1. A first run.** Someone opens the site. One card sits on the timeline, "Eiffel Tower · opened · 1889", and one is in hand: "Telephone · patented", with a line about its first words being a call for an assistant. There are two gaps, earlier and later. They tap below the flower and hold the bud. It opens on the stem, the year 1876 writes itself, and the card stays. The next card arrives, and now there are three gaps.

**J2. A miss.** The player puts a card after 1889. It belongs before 1876. The card is marked, one of three lives goes, and the card travels down the stem to its place while the view follows it. The year stays on it.

**J3. The Daily.** Home shows today's Daily with one button. Ten cards, each placed and resolved, with no lives: all ten are played. The result is a row of ten squares, the count, and Share.

**J4. Beating a result.** Jonas taps Mette's link in a chat: "Mette placed 8 of 10 on TimeTrivia #14". Play. He gets the same ten cards in the same order. At the end both rows of squares are side by side, and each card shows where each of them put it.

**J5. Endless.** The player picks Inventions and plays until the third miss. The end shows how many they placed, their best, and the plant they grew, which they can go into and look back through. Play again is the main button.

## 6. Functional requirements

### 6.1 Placing a card (PLAY)

| Id | Requirement | Priority |
| - | - | - |
| PLAY-1 | A run starts with the anchor on the timeline, showing its title and year, and the first card in hand. | Must |
| PLAY-2 | The hand card shows its title, what the year marks, its category and its clue. Nothing on it hints at the year. | Must |
| PLAY-3 | Every gap can be chosen: before the first card, between any two neighbours, after the last. Dragging anywhere moves along the plant and the chosen gap follows; a tap above or below steps to a later or an earlier gap. The chosen gap always stands at the same height on the screen, opened up, with the bud's tendril reaching into it. | Must |
| PLAY-4 | **Choose, then hold.** Choosing a gap costs nothing and can be changed freely. Holding the bud for 0.6 seconds locks the card; letting go early places nothing. A slipped thumb costs nothing. | Must |
| PLAY-5 | The hand card stays in view while the player moves through time. | Must |
| PLAY-6 | A placement is right when the card's year is no earlier than the card before the gap and no later than the card after it. Two cards with the same year are right in either order. | Must |
| PLAY-7 | The first placement of a first visit has two gaps and needs no instructions. The game has no tutorial screen. | Must |
| PLAY-8 | A timeline of 40 cards stays usable on a phone: one hard flick carries about ten cards, the view pulls back while it flies so the way ahead can be seen, and either end is reached from the middle in two flicks. | Must |
| PLAY-9 | Dropped with the list. The hand card was also to be dragged to a gap; in the bloom the tendril reaches there by itself. | – |
| PLAY-10 | On a keyboard: arrow keys move between gaps, Enter locks. After a run, arrow keys walk along the plant and Escape shows the whole of it. | Should |
| PLAY-11 | A placed card's fact can be read again. After a run this is looking back (END-4); during a run it is not offered, so nothing competes with the card in hand. | Should |

### 6.2 The resolve (REV)

| Id | Requirement | Priority |
| - | - | - |
| REV-1 | After a lock the year begins to write itself on the stem within one second, across from its flower. | Must |
| REV-2 | Right: the bud opens into its flower and light runs along the stem, with sound and vibration. | Must |
| REV-3 | Wrong: the flower opens pale where it was put, then travels along the stem to its true gap while the view follows it. It stays pale, as a miss, for the rest of the run. | Must |
| REV-4 | What the player is reading does not move: once a title, a fact or a year has appeared, it stays where it is until the next card. | Must |
| REV-5 | The next card is dealt when the resolve has finished. A tap during the resolve skips to its end. | Must |
| REV-6 | Right and wrong are told apart by shape and position as well as colour. | Must |
| REV-7 | The card's fact (one line about the thing) is shown with the year. | Should |

### 6.3 Endless (END)

| Id | Requirement | Priority |
| - | - | - |
| END-1 | The player chooses a deck: All mixed or one of the five categories. The last choice is remembered. | Must |
| END-2 | A run has three lives, drawn as three fireflies round the bud. A miss takes one. The run ends on the third miss. | Must |
| END-3 | The run's score is the number of cards placed right (P4). The current number in a row is shown while it is three or more. | Must |
| END-4 | The end shows the score, the best for that deck, and the whole plant as it was grown. Play again is the main action and starts a new run in one tap. | Must |
| END-5 | The best score for each deck is kept on the device. A new best gets a larger moment than an ordinary end. | Must |
| END-6 | A run that is left is still there on return, until it is finished or a new one is started. Each deck keeps its own, so choosing another deck loses nothing. | Must |
| END-7 | A player who places every card of a deck has finished it, and the run ends with its own moment. | Must |
| END-8 | Endless works without a connection once the app and the deck have loaded. | Should |
| END-9 | **Beat my run.** A finished run can be shared as a link. The recipient gets the same cards in the same order and sees how far the sender got. | Should |
| END-10 | A deck mixed from several chosen categories. | Could |
| END-11 | **Looking back.** Touching the whole plant goes in to the flower under the finger. From there the player moves along the plant as during play, and each flower shows its year, title and fact. One button leads out to the whole plant and the score. A tap meant to skip the last card never lands on the end screen. The same holds at the end of a Daily. | Must |

### 6.4 Daily (DLY)

| Id | Requirement | Priority |
| - | - | - |
| DLY-1 | Each date has one Daily: an anchor and ten cards in a fixed order, from All mixed, the same for every player and in every language. Dailies are numbered from launch ("TimeTrivia #14"). | Must |
| DLY-2 | A Daily opens at midnight local time and is current until the next local midnight. | Must |
| DLY-3 | All ten cards are played. A miss costs no life (P3). The score is the number placed right. | Must |
| DLY-4 | One attempt per player. Each lock is recorded by the service as it is made, so a reload resumes at the next card and a second visit shows the result. | Must |
| DLY-5 | Play starts from Home in one tap, with no name or account asked for. | Must |
| DLY-6 | The result shows ten squares in deck order (right or miss), the count, and Share as the main action. | Must |
| DLY-7 | The result lists the ten cards with their years, and where the player put each one. | Must |
| DLY-8 | A square for a miss one gap away from the right one is drawn as a near miss. It does not change the count. | Should |
| DLY-9 | A past Daily can be played only through a result link (LINK-4). | Must |
| DLY-10 | A card found wrong after a Daily has been played is pulled, and its square counts as right for everyone. | Should |

### 6.5 Result links (LINK)

| Id | Requirement | Priority |
| - | - | - |
| LINK-1 | Share gives a text for any chat: the game's name, the Daily's number, the count, the squares and a link. It names no card and no year. | Must |
| LINK-2 | The player's name is asked for at the first share and can be changed later. | Must |
| LINK-3 | Opening a result link shows the sender's name and count ("Mette placed 8 of 10 on TimeTrivia #14") and Play. It needs no account. | Must |
| LINK-4 | The recipient plays the same anchor and ten cards. If the Daily is today's, the run is the recipient's own attempt at it; if it is a past one, it counts for the comparison only. | Must |
| LINK-5 | The comparison shows both rows of squares, both counts, and for each card where each player put it. The main action is to share one's own result. | Must |
| LINK-6 | A recipient who has already played that Daily goes straight to the comparison. | Must |
| LINK-7 | A link never shows an error page: an unknown or old link offers today's Daily. | Must |
| LINK-8 | During play through a link, each resolve also shows where the sender put that card. | Should |
| LINK-9 | A result link keeps a small table of everyone who played through it ("4 played Mette's Daily"), which gives a group chat one table with no setup. | Should |

### 6.6 Home and settings (HOME, SET)

| Id | Requirement | Priority |
| - | - | - |
| HOME-1 | Home shows today's Daily (Play, or my result with Share) and Endless (the deck choice, my best, Play). | Must |
| HOME-2 | A first-time visitor can start either in one tap. Parts with nothing to show are absent. | Must |
| SET-1 | Sound, vibration and movement each have a switch. Sound is off until first turned on. | Must |
| SET-2 | Interface language, English or Danish (P6). A new browser starts in its own language. | Must |
| SET-3 | The app has one look, the bloom's: dark at the roots, dawn at the top. It does not follow the phone's light or dark setting. | Should |

### 6.7 Dealing (DEAL)

| Id | Requirement | Priority |
| - | - | - |
| DEAL-1 | The dealer is a pure rule: the same seed, deck and bank give the same cards in the same order. A Daily is dealt once and stored as a fixed list. | Must |
| DEAL-2 | **An order is never open to argument.** Two cards never share a timeline when either has a margin and their years lie within the combined margins. The wheel (c. 3500 BC) and writing (c. 3200 BC) never meet. | Must |
| DEAL-3 | The anchor is a well-known card with an exact year. | Must |
| DEAL-4 | A run starts easy and gets harder: the first cards are well known and far apart in time, and tiers 2 and 3 enter as the timeline grows. Filling the gaps does the rest. | Must |
| DEAL-5 | A Daily draws from at least four categories and uses no card from the Dailies of the last 30 days. | Must |
| DEAL-6 | An ordinary Endless run prefers cards this device has not been dealt lately. | Should |

### 6.8 Constants

Listed once here; tuned in M0 and M1.

| Constant | Value |
| - | - |
| Lives in Endless | 3 |
| Cards in a Daily | 1 anchor and 10 to place |
| Holding the bud to lock | 0.6 seconds |
| Title | At most 40 characters; a word over 18 letters carries a soft hyphen where it may break |
| What the year marks | At most 24 characters |
| Clue | One sentence, at most 110 characters |
| Fact | At most 20 words |
| Days before a Daily card may return | 30 |

## 7. Cards

The cards are the product, and a wrong year is the worst thing that can happen to it (G3).

### 7.1 The card (CARD)

| Id | Requirement | Priority |
| - | - | - |
| CARD-1 | A card holds: `id`, `factKey`, `category`, `year` (a whole number; negative for BC), `margin`, `tier` (1 well known, 2, 3 for those who know the field), `source`, `status`, `imageUrl`, `imagePrompt`, and in each language `title`, `marks`, `clue`, `fact` and an optional `displayDate`. This is the notes' schema with the fields the rules below need. | Must |
| CARD-2 | **The card says what its year marks.** "Telephone · patented", "Eiffel Tower · opened". A thing with several defensible years (the zip has at least three) gets a card for one named moment or gets no card. | Must |
| CARD-3 | The year is one that a general reference states plainly, and `source` links to where it does. An ancient or uncertain date carries a margin and is shown with "c.". | Must |
| CARD-4 | The clue describes the thing and helps a player who has never heard of it. It contains no digit, year, decade or century, and does not date the card by naming a ruler, a war or a neighbour in time. | Must |
| CARD-5 | Only cards with status `kept` are dealt. A card is kept by the operator after reading it in every language it ships in. | Must |
| CARD-6 | Each card is drawn as a flower: the species and colour come from its category, the exact shape from the card, so a card always looks the same. `imageUrl` and `imagePrompt` stay in the schema, empty. Where an image would stand in the bloom is designed when images are (section 15, Later). | Must |
| CARD-7 | Each card belongs to one category. A fact appears once in the bank (`factKey`). | Must |
| CARD-8 | A card whose fact only lands in one country carries a culture tag and is dealt only to players in that language. | Could |

### 7.2 Categories (CAT)

Five categories from the notes, plus All mixed: **Inventions**, **Science and space**, **World history**, **Art and culture**, **Everyday objects**. Each has a colour of light and a flower species of its own: gold, blue, coral, violet and jade, in that order. Inventions are machines and technologies; Everyday objects are things found in a home or a pocket. World history covers the world: no more than half of its cards come from Europe and North America.

### 7.3 Writing and checking (PIPE)

The same small pipeline Sevens settled on after its first, heavier design was turned down: a script writes, code checks, a second reading flags, and the founder decides.

| Id | Requirement | Priority |
| - | - | - |
| PIPE-1 | A script asks a model for a batch of cards in one category and sub-topic, in English and Danish together, given the cards the bank already holds. | Must |
| PIPE-2 | Code checks each card: the lengths in 6.8, the clue rule in CARD-4, a whole-number year, a source link, both languages present, no repeated `factKey` or title. A card that fails is dropped. | Must |
| PIPE-3 | A second reading by a model flags a card when the year looks wrong, the year could mark a different moment than the card says, the clue gives the date away, or the Danish differs from the English. A flag changes nothing. | Must |
| PIPE-4 | Where a card names a Wikidata item, code compares the card's year with Wikidata's and flags a difference. A year is a fact that can be looked up for free, which most quiz questions are not (P8). | Should |
| PIPE-5 | The bank is one file in the repository, so Git is its backup and shows what changed (P11, O2). | Must |

### 7.4 Operator tools (OPS)

| Id | Requirement | Priority |
| - | - | - |
| OPS-1 | A cards page: one card per row, English beside Danish, with year, what it marks and the source link; flagged cards first with the note. Keep, Fix and Drop on each row. On the operator's computer only until accounts exist. | Must |
| OPS-2 | Per card: times dealt, share placed right, and the gaps it was wrongly put in. Cards that nearly everyone gets right or wrong are listed for a second look, and their tier follows what players do. | Should |
| OPS-3 | "Something wrong with this card" on any resolved card, with three reasons. Reports are listed on the cards page. | Should |
| OPS-4 | The next 14 Dailies can be looked through and a card swapped. | Should |

### 7.5 Volume

A played card can be dealt again: a card here is a memory to test, where a quiz question is spent once seen. The bank still has to outlast a month of Dailies (11 cards a day, 330 in 30 days).

| When | Kept cards | For |
| - | - | - |
| M0 | 40, checked by hand | The prototypes |
| M1 | 100, 20 a category (the notes' starter set) | Endless |
| M2 | 250 | Three weeks of Dailies without a repeat |
| End of the MVP | 400, 80 a category | The pilot |

## 8. Experience

### 8.1 Direction

**The play screen is a world, not a page.** The notes' look, a curated museum archive in off-white, ink and serif, was built three ways (the rail, the wall, the reel) and Ossian turned all three down on 2026-12-15: the colours and typefaces were wrong, nothing in them gave awe, and they looked like mobile web pages. The bar he set is beautiful, connected and organic, with the potential to win a design award.

**The game is the bloom**, Ossian's pick the same day over a second world, the shell. Time is one glowing plant in a night garden, rooted in the ancient and reaching into today's dawn, and the air changes colour on the way up. The stem is woven from five threads of light, one a category. Every card is a flower on it. The card in hand is a bud whose tendril reaches the gap you choose, and holding the bud lets it grow there. At the end of a run the view pulls back to the whole plant you grew.

What that means for every screen:

- **One living thing.** The timeline is the plant, and the card in hand belongs to it. Home, the Daily's result and the comparison are places in the same garden, with no panels, cards in boxes or rows of buttons.
- **Light means something.** Colour is the category. A pale flower is a miss. Light along the stem is a right answer.
- **The charm comes from drawing and from the objects themselves.** The only number on a card is its year, drawn in the game's own one-line numerals. Accession numbers, stamps and catalogue codes stay out.
- **The familiar is the risk.** Glowing flowers in the dark have been seen before. What makes this one ours is that the plant is the player's own run: every flower is a card they placed, and every pale one is a miss they can go back to.
- **Every view passes the eight tests** Sevens' design brief sets (three-skin, side-by-side, name-off, squint, across-the-room, thumb, eyes-closed, worst-case).

The bloom plays whole runs in `prototypes/visual-directions`. The [design brief](design/visual-direction.md) has the five prototypes, why three were turned down, and what the pick settles.

### 8.2 Views

| View | What it is |
| - | - |
| Home | A plant with a flower for each deck; touching one chooses it, and the button plays it. The Daily joins it in M2 |
| Play | The plant, the bud and the words of the card in hand; nothing else |
| Daily result | The squares, the count, Share, the ten cards |
| Comparison | Two results side by side |
| Endless end | The score, the best, the whole plant to look back through, Play again |
| Result link | Who sent it, how they did, Play |
| Settings | In a narrow column |
| Cards page | The operator's |

Play has no tab bar, menu or header beyond the lives and a way out.

### 8.3 Layout (LAY)

| Id | Requirement | Priority |
| - | - | - |
| LAY-1 | Phone: time runs upward, from the roots to the newest flower, and is dragged by the thumb from anywhere on the screen. The words of the hand card stand low on the screen with the bud under them, within reach of the thumb. | Must |
| LAY-2 | A wide window is playable and well proportioned from the first release: the garden fills the window, and the plant and the words keep to a column of about phone width. | Must |
| LAY-3 | Desktop: more of the plant in view at once. Time still runs upward. This replaces the notes' horizontal timeline. | Should |

LAY-3 comes after the Daily (M3): the phone is where the game is played and shared.

### 8.4 Platform baseline (EXP)

| Id | Requirement | Priority |
| - | - | - |
| EXP-1 | The phone baseline: safe areas, no tap highlight, no pull-to-refresh during play, no text selected by a long press, the page never zooms. | Must |
| EXP-2 | A touch is answered when the finger lands, within a tenth of a second. Movement follows the finger and can be interrupted. | Must |
| EXP-3 | Installable to the home screen with its own icon and no browser chrome. | Should |
| EXP-4 | Opening the app shows Home at once from what the device already holds. | Should |

### 8.5 Movement, sound and vibration (FEEL)

| Id | Requirement | Priority |
| - | - | - |
| FEEL-1 | Each moment has its own movement and sound: a card dealt, a preview in a gap, the lock, right, wrong and the journey to the true place, a life lost, the last life, a new best, a Daily finished. | Must |
| FEEL-2 | Colour, movement, sound and vibration say the same thing at the same instant. | Must |
| FEEL-3 | Small rewards every time, large ones rarely: a right card is short; a new best and a ten-of-ten Daily get more. | Must |
| FEEL-4 | Sound is synthesised in the browser, with no audio files, after Sevens' synth. | Must |
| FEEL-5 | "Reduce motion" on the phone is respected: cards cross-fade to their places. | Must |

Vibration works on Android and not in an iPhone's browser, so on an iPhone sound and movement carry it.

### 8.6 Copy

Short, adult and dry. Sentence case. English and Danish (P6). No exclamation marks from the system. A miss is stated, never scolded.

### 8.7 Accessibility and worst cases

Text contrast at AA. Controls at least 44 points. Everything can be done without dragging. A screen reader hears the timeline as a list and each gap as "between Telephone, 1876, and Eiffel Tower, 1889".

Tested with: the longest Danish title and a clue at its limit; a timeline of 40 cards; three neighbours with the same year; a card from 3500 BC beside one from 2020; a "c." date; a one-letter player name and a forty-letter one; 360×640 and a wide window; both languages.

## 9. Non-functional requirements

| Id | Requirement |
| - | - |
| NFR-1 | A cold visitor on a mid-range phone on 4G has a card in hand within 5 seconds of opening any link. |
| NFR-2 | A lock resolves at once and never waits for the network (P2). |
| NFR-3 | Movement holds 60 frames a second on a mid-range phone with 40 cards on the timeline. |
| NFR-4 | No recorded Daily placement is lost: it is stored before it is acknowledged, and one made without a connection is sent when there is one. |
| NFR-5 | Privacy: the service stores a guest id, a chosen name, language, Daily runs and play events. Measurement is first-party, with no trackers and only the cookie the service needs, so no consent banner stands before the first card. |
| NFR-6 | Hosting and backups are in the EU. The database is backed up hourly off the server, and a restore has been tried once before the pilot. |
| NFR-7 | Secrets come from the environment and are never in the repository. |

## 10. Technical approach

The same as Wassup, Sevens and What Player, so their code and deployment notes carry over.

| Part | Choice |
| - | - |
| Repository | npm workspaces: `shared`, `server`, `app`; `prototypes/` for the direction prototypes; `content/` for the bank; `.dev-docs/` for these documents |
| Rules | A pure module in `shared`: is a placement right, the dealer, the margin rule, a Daily's result. Given the seed and the bank it always gives the same answer, which is what makes it testable and lets the app and the service share it |
| Client | React 19, Vite, TypeScript, wouter; CSS variables in one token file |
| Server | Hono on Node 24, running TypeScript directly; it serves the app, the API and the cards page |
| Cards | One file, `content/cards.jsonl`, a card a line. It is the bank, not an export: the card script and the cards page write to it, and Git keeps its history. The build puts the cards to be dealt into the app, with only what a run needs, so a run never waits for the network. A new card reaches players with the next deploy |
| Data | None on the server in M1. SQLite (better-sqlite3, WAL) with hand-written migrations from M2, when there are guests and Dailies to store |
| Players | Better Auth's anonymous guests from the first Daily. Passkeys and email links later, as in Sevens |
| Card writing | A script in `server`, on the AI SDK with Claude (Sonnet for writing and for the second reading), prompts as files. The game itself uses no model |
| Play screen | One canvas, drawn by our own code as in the prototype: flowers and years are painted once and kept as pictures, and springs and gestures are our own. The words of the card in hand are HTML over it. React holds the views round it |
| Movement elsewhere | CSS transitions and the Web Animations API |
| Tests | `node --test` on the rules; screenshots at 390×844 and 360×640; a worst-case page |
| Hosting | One Docker image through `docker-compose.yml`, deployed by Dokploy from `main` to the server the sibling apps run on, behind Cloudflare, data on a named volume, `/api/health`, hourly backup to R2 |
| Development ports | App 4831, service 4832, prototypes 4833 |

**Where the rules run (P2).** The app decides each placement itself, from a deck that includes the years, so a resolve is instant and Endless works offline. The service deals the Daily, records each Daily lock as it is made, and works the result out again with the same rules before it stores it. Years therefore reach the browser, as Wordle's answers did, and a result link is a comparison between friends. An Everyone leaderboard would need the service to hold the years until each lock; because the rules are one shared module, that is a change of transport.

**Data, in outline:** card statistics, daily (date, number, its fixed list), run and placement (the gap chosen for each card), result link, guest profile (name, language), report, event.

**The service's calls, in outline:** today's Daily and my state in it; record a lock; a result link for any visitor; the comparison once the visitor has played; batched events; the cards page; health.

## 11. Measurement

First-party events, as in the sibling apps: run started (mode, deck), card locked (card, gap chosen, right gap, timeline length, years to the nearest neighbour, right or miss), run ended, share tapped, link opened, link played, card reported. Card statistics (OPS-2) and the pilot signals (section 2) are built from these.

## 12. How the project skills apply

| Skill | Used for |
| - | - |
| `prototype` | The direction prototypes |
| `animate`, `review-animations`, `apple-design` | Every moment in FEEL-1; dragging and springs |
| `mobile-native` | EXP-1 and EXP-2 |
| `emil-design-eng`, `golden-ratio-ux` | Polish, type and spacing |
| `break-ui` | The worst cases in 8.7 |
| `claude-api`, `system-prompt-optimizer` | The card-writing prompts and calls |
| `proportional-verification` | What gets a lasting test: the rules in `shared` |
| `image-generation` | The app icon, the category motifs, later the card images |
| `passkeys` | Accounts, after the MVP |

## 13. Milestones

Feel first, then the smallest thing that can be played, online after each slice.

| Milestone | What exists at the end | Done when |
| - | - | - |
| M0 Feel | A short design brief, then working prototypes of the play screen (place, lock, right, wrong, the end of a run) with movement and sound, on 40 hand-checked cards | **Done 2026-12-15:** five were built and Ossian picked the bloom |
| M1 Endless | The app online: Endless in six decks, three lives, the best kept on the device, in the chosen direction, on 100 kept cards; the card script and the cards page | Ossian plays runs on his phone, and someone sent the address plays one unaided |
| M2 Daily | Guests, the Daily, its result and share text, result links and the comparison, events recorded, backups; 250 cards | Two phones give the expected comparison, and a result pasted into a chat brings someone in |
| M3 Reach | The wide layout, card statistics and reports, Beat my run, Endless offline, install, the Wikidata check; 400 cards | Every Must is met and a restore from backup has been tried |
| M4 Pilot | Ten people for 14 days | The signals in section 2 are measured, and the next step is chosen: pass-and-play, live rooms, accounts and a leaderboard, or card images |

## 14. Risks

| Risk | Why it matters | What is done about it |
| - | - | - |
| A wrong year | One is enough to doubt all of them | A source on every card, a second reading, the Wikidata check, the founder reads every card, reports, DLY-10 |
| A year that can be argued | "The zip" has three years; "c. 3500 BC" is a guess | The card names what the year marks (CARD-2); margins and DEAL-2 |
| It reads as a web page | The first three prototypes did, and Home and the results still can | The bloom for play; every other view is a place in the same garden (8.1); the eight tests |
| It runs slowly on an ordinary phone | The bloom is painted afresh sixty times a second | Pictures kept instead of redrawn; a phone that falls behind gets a lower resolution; measured on real phones early in M1 (NFR-3) |
| A long timeline on a phone | Success makes the game harder to handle, and the bloom shows two to four years at a time | Long flicks, and a view that pulls back in flight (PLAY-8); tried with 39 cards |
| A slip costs a life | A stray touch while moving through time | Choose, then hold (PLAY-4) |
| The bank runs thin | A keen player sees 100 cards in a day | Cards can be dealt again; unseen first (DEAL-6); card writing at a few cents a batch; 400 by the pilot |
| A result is copied | Years reach the browser (P2) | Comparison between friends only; the path to hidden years is kept open |
| History told from one corner | A "world" timeline that is Europe and the United States | The rule in 7.2; counted on the cards page |
| The name and the genre | "Timeline" is a published card game, and Wikitrivia is a well-known web version | Our own name, cards, look and rules (appendix A); the name and its address are checked before the public launch (O1) |
| Images of real people and works | Later card images carry rights and likeness questions | Typographic cards in the MVP; decided when images are (Later) |

## 15. Decisions

**Decided**

| # | Decision | Outcome |
| - | - | - |
| D1 | The game | Cards placed on a growing timeline: one anchor, a hand card with its year hidden, a miss travels to its true place, the same year is right on either side (the notes). |
| D2 | Endless | Three lives, the best kept on the device (the notes' Solo Streak Mode). |
| D3 | Categories | Inventions, Science and space, World history, Art and culture, Everyday objects, and All mixed (the notes). |
| D4 | The card | The notes' fields, with `imageUrl` and `imagePrompt` empty. The notes' fixed place for an image went with the archive look; in the bloom a card is drawn as its flower (CARD-6). |
| D5 | The play screen | **The bloom** (Ossian, 2026-12-15), over the shell, a nautilus turned like a dial. The notes' vertical list with a docked card was turned down with the first three prototypes the same day (8.1). |
| D6 | The approach | The sibling apps' stack, hosting and way of working, as far as it fits (Ossian, 2026-12-14). |
| P1 | The multiplayer of the MVP | The Daily with result links (Ossian, 2026-12-14), chosen over pass-and-play on one phone and live rooms, which the notes also offered. Nobody has to be online at the same time, it needs no live connection, and the result in a chat is how the game spreads. Pass-and-play and live rooms come after the pilot. |
| P2 | Where the rules run | In the app (Ossian, 2026-12-14): a year shows the instant a card is locked, and Endless works offline. The service records each Daily lock and works the result out again (section 10). Years therefore reach the browser, and results are for comparing with friends. The two ways turned down: the service holding every year until the lock, and a mix where only the Daily waits for the service. Either comes back with an Everyone leaderboard. |
| P3 | Lives in the Daily | None (Ossian, 2026-12-14): all ten cards are played and the result is the count. Everyone sees the same ten cards, so every card can be compared. |
| P4 | The score in Endless | Every card placed right before the third miss (Ossian, 2026-12-14), with "in a row" as a flourish. A run of 12 right, a miss, 3 right, a miss and 8 right scores 23. The longest streak was turned down: after the first miss, the rest of a run would count only if it beat that streak. The mode is called Endless for that reason. |
| P5 | Choose, then hold | Two steps for every placement: drag or tap to choose a gap, then hold the bud for 0.6 seconds. It came with the bloom (2026-12-15). |
| P6 | Languages | English and Danish from the first batch of cards, written together as in Sevens (Ossian, 2026-12-14). |

**Proposed, waiting for Ossian**

| # | Decision | Proposal |
| - | - | - |
| P7 | The clock | None. Knowing beats tapping fast, and the game stays calm. |
| P8 | Checking years against Wikidata | As a flag on the cards page, never a gate (PIPE-4). |
| P9 | The wide layout | Phone first; the bloom in a wide window in M3 (LAY-3). |
| P10 | The PRD as one file | Split it as Sevens did only if it grows. |
| P11 | Where the cards live | In one file in the repository, built into the app, with no database before the Daily (section 10). Built this way in M1. The price: a corrected card needs a deploy to reach players. |

**Open**

| # | Question |
| - | - |
| O1 | The name and the address. "TimeTrivia" is the working name; is there a domain, as with wassup.life and playsevens.app? |
| O2 | The GitHub repository is public. That suits these documents. Should the card bank and the deployment notes live in it too, or does the repository go private before they arrive? |
| O3 | A sixth category for film, music and games, where people have the strongest feel for dates? |
| O5 | Ten cards in a Daily: right, or is seven enough? To be felt in the bloom's Daily. |

**Later, after the pilot**

- Pass-and-play on one phone: each player a hand, one shared timeline. The rules module already allows it.
- Live rooms with a host screen, on What Player's socket layer.
- Accounts (passkey or email link), an Everyone leaderboard with the service holding the years, a daily reminder.
- Card images from `imagePrompt`, in one drawn style.
- More packs: a country's history, a decade, a subject.

## Appendix A: what comes from Timeline and Wikitrivia

Timeline is a card game published by Asmodee in which players place dated cards in order. Wikitrivia is a web game on the same idea whose cards come straight from Wikidata. TimeTrivia takes the mechanic, which is a genre: put dated cards in order. It takes no card, text, artwork, name or code from either. Every card is written new and read by the founder.

What TimeTrivia does differently: cards that are curated and say what their year marks; an order that is never open to argument; a Daily whose result is a link to play against; a phone layout built for the thumb; and movement and sound as part of the game.
