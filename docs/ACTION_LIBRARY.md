# Action library

ToonMaker draws everything in code, so the 1,000-action library is **metadata plus reusable motions**, not image or animation files. It adds nothing to download and works offline.

## How it fits together

| Layer | File | What it holds |
| --- | --- | --- |
| Names | `src/library/action-names.ts` | The 1,000 action names in 20 categories of 50, in fixed order. ACT_001 is the first name, ACT_1000 the last. Only add new names at the end. |
| Records | `src/library/actions.ts` | Builds one record per name: id, name, category, motion, body kinds that can play it, fallbacks for the rest, character kind it was written for (dog, tomato), seconds, loop, speed, travels, expression, props, sound, and whether it needs a partner. |
| Motions | `src/motions.ts` | 255 motions, each a small function that bends the skeleton every character shares. The original 26 poses are kept unchanged. |

A record picks its motion with ordered word rules (`RULES` in `actions.ts`); the first matching rule wins and each category has a default. Expression, props and sound come from similar word tables.

## Character compatibility

Bodies are grouped as human, animal, bird, insect, food (fruits and vegetables), creature (robot, ghost, alien, monster) and thing (props).

- A motion may need **hands** (typing, playing guitar) or to be a **rider** (cycling, driving, rowing, skating).
- Birds lack hands; food, insects and birds can't ride. They play the motion's fallback instead: food rolls or hops, birds peck, flap or fly.
- Things (a car, a chair) only spin, shake, bounce or switch on.

`motionFor(motion, group)` returns what a body really plays, and every record lists it per group in `fallbacks`.

## How the AI uses it

- New action `act {target, action, to?, seconds?, times?}` in `src/ai/actions.ts`. `action` may be a name, a close wording ("brushes her teeth"), an id (`ACT_201`) or a motion name.
- The model is shown only the 6 to 12 actions closest to the request, so small models keep their room.
- If a model writes a library action as an `animate` pose, it is read as `act`.
- The phrase rules understand plain requests without a model (`Ravi brushes his teeth`, `Tomato rides a bicycle to the right`, `Arjun lies down`).
- Whole-cartoon scene beats may use library actions as their pose.

Held positions (sitting, lying down, driving) stay until something else happens, unless a length is given.

## Milestones

1. ✅ All 1,000 metadata records.
2. ✅ Core motions (255, more than the 100 planned).
3. ✅ Reusable animation engine: motions plug into the existing skeleton and keyframes.
4. ✅ Character compatibility mapping and fallbacks.
5. Not yet: transitions between actions, and combining two actions at once.
6. Not yet: props that appear with an action (a bicycle under a cyclist), a library picker in the editor's Actions tab, and per-species details such as a trunk spraying water.
