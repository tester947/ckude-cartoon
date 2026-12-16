# ToonMaker AI: examples and model testing

The AI helper turns an English request into steps the editor already knows (add a character, animate, say, new scene…).
This folder holds the examples that teach it, and the test prompts used to compare models. Everything here is free:
no GPU, no paid API, no model files in Git.

The AI is **English only**. (The app's built-in phrase rules still understand some Telugu, but the model, its
examples and its tests are English.)

## What is here

| Path | What it is | Used by |
|---|---|---|
| `datasets/edits.json` | Requests that change the current scene, with the exact steps expected | Shown to the model as examples (the closest one to three per request) |
| `datasets/stories.json` | Story plans and single-scene beats | Shown to the model when it makes a whole cartoon |
| `bench/prompts.json` | 30 edit requests and 11 story requests with what a right answer must contain | **Test this model on this phone** in the app's AI model settings |
| `scripts/check.ts` | Checks every example with the app's own code, and that prompts fit the small model | `npm run ai:check`, `npm test`, the *Check AI examples* workflow |

The app imports these files directly, so a new example takes effect in the next build.

## Adding an example

One JSON object per line, in the right file:

```json
{"id":"edit_021","task":"edit","prompt":"The owl blinks and looks confused","scene":{"characters":["Owl"]},"target":[{"do":"animate","target":"Owl","pose":"blink"},{"do":"set_face","target":"Owl","face":"confused"}]}
```

- `scene` lists what is already in the scene, so the check can carry the steps out.
- `target` uses only the actions in `src/ai/actions.ts` and the names in the app (characters, backgrounds, poses, faces, tunes).
- Keep prompts short and in plain English. Quality matters more than number: 300 good examples is plenty for now.

Then run `npm run ai:check`. It fails on any unknown action, character, pose or background, and if a prompt grows
too big for the small model (1,280 tokens for question and answer together).

## How a whole cartoon is made

**First, the user's own words.** `src/ai/intent.ts` reads the request without the model: who is in it, what each of
them does (an action from the 1,000-action library), where, where to, and any words in quotes to say. Everyday words
are turned into library names first ("drives a bike" is *riding motorcycle*, "cycles" is *riding bicycle*).
When every part is understood, the story is built straight from it (`literalStory` in `src/ai/story.ts`): nothing is
added that was not asked for, apart from what film grammar needs (a journey "to school" is shown on the way, then
arriving). This needs no model, so it is fast and works without one.

**Otherwise the model plans it**, held to the request. A 0.6B model cannot write a 2-minute story in one answer, so it works in steps:

1. **Plan**: title, cast, music and one line per scene, e.g.
   `{"title":"…","cast":["Tomato","Brinjal"],"music":"funny tune","scenes":[{"summary":"…","background":"garden","seconds":15}]}`.
   The prompt says to tell only the story asked for; the cast is fixed to the characters the request names.
2. **Scene beats**, one answer per scene: `{"cast":[{"name":"Tomato","at":"left"}],"beats":[{"who":"Tomato","pose":"walk","face":"happy","say":"Hello!"}]}`.
   The prompt lists what the scene **must show** from the request, and tells the model to act it out, not talk about it.
   With audio and captions both off it is told not to write lines at all.
3. **Keep the request's actions**: any action the request named that no scene shows is put back (`keepEvents`).
4. **Compile and direct**: plain code turns beats into editor steps and directs the camera (`compileStory`):
   a wide shot to open each scene, the camera follows a character across the stage, moves in on whoever speaks or has
   a big feeling, and goes back to wide at the end. Two characters who stay put face each other.

**Props come with actions.** An action from the library brings its things (`props` in `src/library/actions.ts`):
riding a motorcycle brings a motorcycle that moves with the rider, who sits on it; a car is drawn around its driver;
reading brings a book. See `bring()` in `src/ai/apply.ts`.

**Audio and Captions switches** in the chat: Audio off leaves out voices, music and sound effects; Captions off hides
speech bubbles and titles (lines are still spoken). Both off makes an action-only cartoon.

Unknown characters, poses and faces are dropped; an unusable answer is sent back once, then the user is asked to rephrase.

## What makes a good example

- **Follow the request.** No extra characters, places or events. "A rabbit going to school" is the rabbit on the way and
  arriving, not a teacher and a classroom lesson.
- **Act, don't talk.** If the request says someone does something, a beat shows them doing it (`"pose": "riding motorcycle"`).
- **Some scenes with no `say` at all**, so the model learns action-only scenes. End the prompt with `no talking`.
- Scene prompts may end with `Must show: <who>: <action>` exactly as the app writes it.

## Testing a model on a phone

In the app: ✨ AI helper → *AI model* → download a model → **Test … on this phone**. It runs the 30 edit requests and
2 stories offline and shows how many were right and how long each took. The pass mark is 24 of 30.

## Models

| Model | Download | Licence | Notes |
|---|---|---|---|
| Qwen3 0.6B int4, no-think build | ~350 MB | Apache 2.0 | Default small model, English. 1,280-token limit. Needs LiteRT-LM 0.17.x (newer versions need a custom chat template for this file). |
| Gemma 4 E2B | ~2.6 GB | Apache 2.0 | Better understanding, 6 GB+ phones |
| Your own `.litertlm` file | – | Check its licence | e.g. Gemma 3 1B |

Model files are downloaded by the app from Hugging Face, pinned to one exact version and checked with SHA-256.

## Later, only if tests show it is needed

Fine-tuning (LoRA) on a free Google Colab GPU using these examples. For now the faithfulness and film-making come from
the rules above (reading the request, fixed cast, must-show actions, directed camera), which work the same on every
phone and need no training. Fine-tuning becomes worth it once there are a few hundred checked examples. GitHub's free runners have no GPU, so training does
not run here. Converting a fine-tuned model to `.litertlm` must be proved before relying on it.
