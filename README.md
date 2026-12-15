# TimeTrivia

TimeTrivia is a history game for the phone. You are handed one card at a time (an invention, an event, a work of art) with its year hidden, and you put it where it belongs on a growing timeline. A right placement shows the year and stays. A wrong one costs a life and slides to its true place.

Status: choosing the look and feel. Two playable worlds, the bloom and the shell, are up for choosing; three earlier prototypes were turned down. The game itself is not built yet. "TimeTrivia" is a working name.

- [Product requirements for the MVP](.dev-docs/PRD.md): the game, its two modes (Endless and the Daily), the cards, the experience, the milestones, and the decisions that are waiting.
- [The design brief for the play screen](.dev-docs/design/visual-direction.md): the two directions in play (the bloom, the shell), the three turned down before them (the rail, the wall, the reel), and how they are judged.
- [The notes the requirements started from](.dev-docs/notes.md)

## Trying the prototypes

The prototypes are static pages with 40 cards and no build step. They need Python 3.

```sh
python prototypes/serve.py
```

The script prints two addresses on port 4833: one for this computer and one for a phone on the same network. The three dots in the top left corner open the switches: direction, mode (Endless or the Daily), language, timeline length, sound and movement.
