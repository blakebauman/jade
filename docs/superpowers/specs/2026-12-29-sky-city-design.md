# Roxy's sky city: design

Status: approved 2026-12-29. Replaces Roxy's town in place.

## Why

A kid can walk one character round the town, tap things and collect finds. They can't pick anything up, so there is no
story to make. This turns Roxy's world into an open-ended digital dollhouse: put anyone anywhere, hand them things, and
find it all as you left it.

**Goals:** drag everything; several characters at once; a world that stays put; a futuristic look; premium art, effects
and sound.

**Non-goals:** scores, timers, levels, chat, sharing, real money, anything built on schoolwork.

**It has failed if** a kid drops something and it vanishes, a finger can't pick up what it touched, or it stutters on an
iPhone.

## Approaches

1. **Replace the town in place (picked).** Looks, pets, home, finds and tickets carry over, with one Roxy world to keep.
2. A separate game. The town stays untouched, but there are two overlapping Roxy games.

The code stays in `apps/web` beside the studio it shares its character with, rather than in a new `apps/` package.

## What the kid meets

- **Setting:** a floating city at golden hour. Glass domes, hover-trams, holograms, glossy toy materials.
- **Play:** drag anything with a finger or a mouse. Characters hold, wear, eat, sit, sleep and ride. What's put down stays.
- **Cast:** up to eight characters in a place, from the kid's current look, their saved looks and new townspeople. Pets too.
- **Places:** sky loft (the home), sky park, robot pet shop, star school, café with a food maker, tram station with a
  parcel drop.
- **Surprises:** each place has a secret room and a machine that combines things (fruit in the blender makes a glowing
  smoothie). The 15 finds stay.
- **Effects and sound:** teleport beams, hologram flicker, potion fizz, and a sound for every object.

## Rules

- No chat, no real money, no schoolwork in the machines or secrets.
- Everything works offline; the world is kept on the device and sent when there's a connection.
- Every drag has a tap and a keyboard way to do the same thing. Without 3D the finds can still be collected.
- Reduced motion: things move straight to where they go.
- The character is called **Jade** until the kid picks a name, and the town is **Jade’s Sky City** (decided 2026-12-29). Ids, routes and
  tables keep `roxy`. New copy takes the name from `characterName`.
- Never name an outside game this was modelled on.

## Build order

The café is finished first, with its art, effects and sound. The other five are then built to that standard.

## Left to the builder

Object lists, recipes, townspeople, secret rooms, and how a world is stored.
