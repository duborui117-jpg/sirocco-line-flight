# sirocco-line-flight

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/duborui117-jpg/sirocco-line-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/duborui117-jpg/sirocco-line-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# SIROCCO LINE

**24 sorties · 6 aircraft · 36 refits · 48 feats · 5 dust fronts**

The canyon mail run, flown against the wall. Thread the gate rings down a
desert canyon, mind the crosswind and the rock pillars, and put the post
down at the oasis strip before the dust front closes it. Mid-route the
wall forces the old decision: **divert** to the near field for safe points,
or **press on** through bonus gates at ×1.6 while the wind rises.

Every number on the title card is a real generated table: 24 sorties in
four chapters with lengthening gate lines and strengthening fronts, 6
airframes with distinct flight models, 36 refits that genuinely change
tank, burn, climb, turn, hull and stall, 48 feats checked against your
flight record, and 5 named dust fronts that set gust spread and wall speed.

## How to fly

- **← → / A D** — bank and turn (the crosswind drifts you; correct for it)
- **↑ ↓ / W S** — climb and descend
- **Shift / Ctrl** (or **+ / −**, mouse wheel) — throttle
- **F** — flaps (up / take-off / landing; lowers the stall, adds drag)
- **G** — landing gear · **Space** — air brake · **L** — lamps
- **Mouse drag** — steer · **1 / 2** — divert or press on when the card appears
- **H** — hangar (aircraft + refits) · **B** — feats · **P** — pause · **M** — mute

## The flight

- **Gates**: clean through the centre builds a streak and pays more;
  clipping a ring rattles a wing; missing costs points and the streak.
- **Wind**: shown on the rose and as X-WIND; gusts grow with the front.
- **Damage** is per part — wings pull, a hurt engine loses power and burns
  more, a hurt tail turns sluggish, jammed flaps and gear stay jammed.
  Rock pillars, bird flocks, dust devils and hard landings all sign the
  airframe.
- **Fuel** burns with throttle; BINGO at 18%. The front ETA is the real
  clock — when it reaches zero the wall takes the strip, and you with it.
- **Landing**: gear down, flaps out, PAPI two white two red, threshold
  slow and centred. Smooth pays 420; go-arounds cost 80 and the wall does
  not wait.

Score banks as credits between sorties: buy refits, unlock faster
airframes, chase the 48 feats. Progress saves in the browser.

## Running it

Static files, no network, no build step:

```sh
node serve.ts          # http://localhost:8080
```

Screenshot states: `?shot=play|title|win|loss&seed=7` render real
simulation states for the dossier. Hand in with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed. All art is canvas; all sound is synthesised Web Audio
(engine hum, wind, wooden gate chimes — no beeps).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
