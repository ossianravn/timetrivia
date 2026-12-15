# TimeTrivia

TimeTrivia is a history game for the phone. You are handed one card at a time (an invention, an event, a work of art) with its year hidden, and you put it where it belongs on a growing timeline. A right placement shows the year and stays. A wrong one costs a life and slides to its true place.

Time is one glowing plant, and every card you place is a flower on it. Endless can be played: six decks, three lives, and the best kept on your device. The Daily, with a result to compare with friends, is not built yet. There are 40 cards so far. "TimeTrivia" is a working name.

- [Product requirements for the MVP](.dev-docs/PRD.md): the game, its two modes (Endless and the Daily), the cards, the experience, the milestones, and the decisions that are waiting.
- [The design brief for the play screen](.dev-docs/design/visual-direction.md): the bloom, the four directions it was chosen over, and what the choice settles.
- [The notes the requirements started from](.dev-docs/notes.md)

## Running it

It needs Node 24.

```sh
npm install
npm run dev
```

The game is then on port 4831, also for a phone on the same network. Add `#fps` to the address to see the frame rate. `npm test` checks the rules and the cards, and `npm run typecheck` the types. `npm run build` and `npm start` run the built game on port 4832, and the `Dockerfile` does the same in a container.

- `shared/`: the rules of the game and the checks on a card.
- `app/`: the game. `src/garden/` draws the plant, `src/play/` joins it to the rules and the sound, and `src/views/` holds what lies over it.
- `server/`: hands out the built game.
- `content/cards.jsonl`: the cards, one a line.

## Trying the prototypes

These are the five directions the look was chosen from.

The prototypes are static pages with 40 cards and no build step. They need Python 3.

```sh
python prototypes/serve.py
```

The script prints two addresses on port 4833: one for this computer and one for a phone on the same network. The three dots in the top left corner open the switches: direction, mode (Endless or the Daily), language, timeline length, sound and movement.
