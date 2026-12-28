# Jade's World as one game center

**Why:** the games feel like separate apps. A kid should feel they're building something up across all of them: every game opens, pauses and ends the same way, and what they do in one counts toward something shared.

## Goals
1. **Same menus everywhere.** One pause menu (Carry on, Start again, Sound, How to play, Games) in every game. Games with rounds share one results screen: score, best, tickets, quests, then Play again or another game to try. Havoc Lab joins in with quests and tickets.
2. **Loading and moving around.** A tapped tile grows into a loading screen with the game's art and logo, then the game appears. Reduced motion: a simple fade.
3. **Profile and trophies.** The kid's name on the home opens their page: character, level, trophies by game, best scores, favorite game. Bests and trophies save to the account, so they match on every device.
4. **Level.** Every game feeds one level; trophies give it a big boost; new levels unlock profile frames and titles. Results screens show it filling. It only goes up.

Each is its own PR, in this order.

## Non-goals
- Practice never feeds the level or trophies. Its badges and stars sit in their own section of the profile.
- No public leaderboards; friends don't see profiles.
- No daily streak for play, and nothing lost by a day off.

## Constraints
- The colour laws, coed copy, reduced motion, 44pt targets and safe areas in `DESIGN.md` and `AGENTS.md` hold.
- Free games pay no tickets. A parent's limits still close games.
- Rounds stay playable offline; what they earn is sent later, once.

## Approaches
| Approach | Trade-off |
|---|---|
| Level only | A shared point for every game, but needs balancing |
| Trophies only | Simple and rewards skill, but an ordinary go gains little |
| **Both, trophies boosting the level (picked)** | More to build; every go counts and skill still shows |

## Left to the builder
Trophy lists, level curve, ticket and quest amounts for Havoc Lab, and exact layouts.
