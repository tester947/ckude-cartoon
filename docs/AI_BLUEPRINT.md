# ToonMaker AI: on-device assistant blueprint

> **16 December 2026:** the AI is now English only, with Qwen3 0.6B as the small default model and whole-cartoon planning (`src/ai/story.ts`). See [ai-training/README.md](../ai-training/README.md). The rest of this page is the earlier plan.

> **Status on `new-feature-ai`:** the first version is built. See "AI helper" in the README for what works and what still needs testing on a phone. The text below is the original plan.

12 December 2026. Based on the implementation plan and the `android-app-updates` branch at `46659d7` (9 tests and the web build pass; its APK build passed).

## 1. Answer
Yes, this can be added to the existing app. The editor, renderer, audio and export stay as they are. The assistant is a new layer that produces a list of editor actions.

The one unproven part is whether a model small enough for a 6 GB phone understands Telugu well enough. Test that on a real phone before building the rest.

## 2. Runs only on your phone
| Task | Where | Internet |
|---|---|---|
| Understanding instructions | Model on the phone (LiteRT-LM) | No |
| Editing, animation, export | Existing app | No |
| Speech | Android's text-to-speech with an installed voice | No, after the voice is installed |
| Model download | GitHub Releases | Once |

No paid API, no server, no account. Instructions and projects never leave the phone.

## 3. Changes to the plan after checking it
| Plan says | What I found | Blueprint does |
|---|---|---|
| "Create a rabbit... in a garden", dance | This branch has no rabbit, garden or dance | Add them, or take the rabbit from `new-future` (see 4) |
| 1B–2B models | Gemma 3 1B is a 529 MB file using about 1 GB of memory on a Galaxy S24 Ultra. Gemma 4 E2B is 2.58 GB, about 0.7–1.7 GB on a Galaxy S26 Ultra. Both figures are from flagship phones | Test Gemma 3 1B first, then Gemma 4 E2B |
| Qwen small models (not named in plan) | Qwen3 0.6B lists English only | Excluded |
| All tools exposed to the model | A 2,048-token context cannot hold every tool description plus the project | Send only the tool group the request needs |
| Telugu quality | No source confirms it for either model at this size | Benchmark before committing |
| Latest LiteRT-LM | Recent versions need Kotlin 2.3 or newer | Pin one version and set Kotlin in the build |

## 4. Decision needed: starting branch
`android-app-updates` (named in the plan) has 10 characters. `new-future` has 24 characters including a rabbit, a full Character Studio and a sideways-only lock for landscape videos. The two have diverged and do not merge cleanly.

**Recommendation:** stay on `android-app-updates`, since it has your latest commits, and bring over from `new-future` only what you want.

## 5. Design
```mermaid
flowchart TD
  U[Telugu or English text] --> R{Simple command?}
  R -- yes --> P[Built-in phrase rules]
  R -- no --> K[Kotlin plugin: LiteRT-LM]
  P --> A[Action list]
  K --> A
  A --> V[Validator: names, ids, limits]
  V --> C[Apply to a copy of the project]
  C --> S[Show summary, then Apply]
  S --> H[History, autosave, redraw]
```

- **One request = one undo step.** If any action is invalid, nothing changes.
- **The model never edits project data directly.** It can only name actions from a fixed list.
- **Ask before** deleting, recording, sharing or replacing a project.
- **Works without a model:** phrase rules cover common commands, so low-memory phones still get something.
- **Old projects open unchanged.** Any new fields are optional.

Example output for "make Ravi jump three times and look happy":

```json
[
  {"do": "set_face", "actor": "Ravi", "face": "happy"},
  {"do": "animate", "actor": "Ravi", "pose": "jump", "times": 3, "start": 0}
]
```

## 6. Actions, in the order to build them
1. **Stage:** add, remove, move, resize, flip character or prop; set background; face; pose.
2. **Story:** add, copy, reorder, delete scene; duration; transition; speech bubble, caption, title; camera.
3. **Sound:** built-in effects and tune; assign speaker; generate spoken dialogue.
4. **Project and output:** new, rename, duplicate; preview; export 720p or 1080p.

## 7. Model delivery through GitHub
- Attach model files to a **GitHub Release**, not to the repository itself. Each file must be under 2 GiB; GitHub states no bandwidth limit.
- Gemma 3 1B fits in one file. Gemma 4 E2B must be split into two parts and joined on the phone.
- The app downloads over Wi-Fi by default, resumes after a break, checks free space and verifies SHA-256.
- **Licences:** Gemma 4 is Apache 2.0. Gemma 3 has Google's Gemma terms, which you must accept and pass on with any copy you host.

## 8. Voice
- Android `TextToSpeech.synthesizeToFile` produces an audio file that goes into the existing sound timeline, so mouth movement works as it does now.
- Check that a Telugu voice is installed and works offline. If not, show how to install it, or let the user record.
- Downloadable neural voices are a later option, after checking each licence.
- Mouth movement still follows loudness, not the sounds spoken.

## 9. Files
```
src/ai/actions.ts      action list and validation
src/ai/apply.ts        applies actions to a project (testable without a phone)
src/ai/rules.ts        Telugu and English phrase rules
src/ai/assistant.ts    chat panel, confirm and undo
src/ai/engine.ts       talks to the plugin
packages/capacitor-local-ai/   Kotlin: model download, check, load, generate
tests/ai-*.test.ts
```
The plugin is a local package in `package.json`, so it survives CI running `npx cap add android`.

## 10. Phases
| Phase | Work | Done when | Needs your phone |
|---|---|---|---|
| 1 | Action list, validator, apply, phrase rules, chat panel | Unit tests pass; "add Ravi and make him jump" works and undoes | To try it |
| 2 | Plugin, download, load model, 30-prompt benchmark | At least 24 of 30 prompts give correct actions, offline, no crash | Yes |
| 3 | Model drives all actions | Stage and story actions work from plain language | Yes |
| 4 | Telugu and English speech | Spoken lines play, move mouths and export | Yes |
| 5 | Whole story from one request | Editable multi-scene video | Yes |
| 6 | Memory, heat, low-end phones, signed release | No data loss when Android closes the app | Yes |

The 24 of 30 pass mark is a proposal. Write the 30 prompts in Telugu script, English and Telugu typed in English letters.

## 11. Risks
| Risk | Response |
|---|---|
| Telugu understanding is poor | Try the larger model; keep phrase rules; offer buttons for common requests |
| Android closes the app for memory | Unload the model before export; save before loading |
| Debug signing key lost (CI cache expires after 7 unused days), forcing a reinstall that erases projects and model | Store a release key in GitHub Secrets before Phase 2 |
| Model output is not valid JSON | Validate, retry once, then ask the user to rephrase |

## 12. What I can and cannot verify
I can write the code, run unit and browser tests, and build the APK on GitHub. I cannot run the model on a phone here, so speed, memory and Telugu quality need your tests.

## Sources
- [LiteRT-LM Kotlin guide](https://github.com/google-ai-edge/LiteRT-LM/blob/main/docs/api/kotlin/getting_started.md)
- [Gemma 4 E2B model files and benchmarks](https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm)
- [Gemma 4 model card](https://ai.google.dev/gemma/docs/core/model_card_4)
- [Gemma 3 1B model files](https://huggingface.co/litert-community/Gemma3-1B-IT)
- [Qwen3 0.6B model files](https://huggingface.co/litert-community/Qwen3-0.6B)
- [GitHub release limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)
