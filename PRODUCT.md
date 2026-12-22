# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
The **narrator (Spielleiter)** of a round of *Die Werwölfe von Düsterwald* with friends. They sit at a table in a dimmed room and hold one phone (sometimes with a Bluetooth speaker). They speak every line themselves. The app tells them which step comes next and plays a fitting sound. Their eyes are mostly on the players, so they only glance at the screen.

## Product Purpose
The app guides the narrator step by step through night and day in the official order and adds atmosphere with sounds. The narrator never forgets a role, and the round feels more immersive. Success means a whole evening runs from start to end without the narrator losing track and without the app getting in the way.

## Positioning
It **supports a human narrator instead of replacing them**. Apps such as wolfrunde.de (AI voices) or werwolf.cool (everyone on their own phone, the app leads) take over the narrator role. This app works offline, needs no account, server or tracking, and follows the real card game, including the *Neumond* expansion.

## Operating Context
- The physical card game: the base set (24 cards) and the *Neumond* expansion (5 characters and 36 event cards drawn as real cards)
- One device, usually a phone added to the home screen. It also runs in tablet, laptop and TV browsers
- A dark room, one hand on the phone, quick taps between spoken lines

## Capabilities and Constraints
- Modes *Basisspiel* and *Mit Neumond*. Setup in four steps: mode, roles, players (optional), sound
- Guided flow: Weiter and Zurück at the bottom. Menu: Nochmal abspielen, Ohne Ton weiter, players, history with undo, mark roles dead, special sounds, volume per layer, help, end the game
- Night order as in the Neumond rulebook, p. 30. The event step only in Neumond and from day 2 on
- **Fixed:** German UI. No speech output, the narrator speaks. Only CC0 sounds (proof in `sounds/LICENSES.md`). Offline, no account. Missing sounds never block the flow (the step shows a muted notice)
- **May change:** the player dashboard and chronicle (built, still evolving). The current dark look and big buttons
- Static HTML/CSS/ES modules, no build step, hosted on GitHub Pages

## Brand Commitments
Name: **Werwolf-Erzähler**. No other brand assets. Do not copy material (art, texts, voices, sounds, layout) from other werewolf apps or from the publisher of the board game.

## Evidence on Hand
- CC0 sounds in `sounds/` with variants and atmo layers, one source entry per file in `sounds/LICENSES.md`
- Design system in `DESIGN.md`, documentation index in `docs/README.md`
- No testimonials, user numbers or press. Do not invent any.

## Product Principles
1. The narrator leads and the app assists. The app never speaks over the narrator or makes a decision for them.
2. The screen can be read with a glance in a dark room.
3. Nothing ever blocks the game: no missing sound, network or reload stops the flow.
4. The app follows the real card game rules instead of inventing its own.
5. No account, no tracking, works offline.
