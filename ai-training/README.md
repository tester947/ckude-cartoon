# ToonMaker AI — zero-cost training workspace

This workspace is designed for GitHub Free and CPU-only development. It does not download a foundation model, use paid APIs, require a GPU, or store model weights in Git.

## What this first version does

1. Stores Telugu/English story-to-animation examples as JSONL.
2. Validates examples against a small, explicit schema.
3. Prepares deterministic training/evaluation splits.
4. Builds a lightweight local retrieval baseline from approved examples.
5. Runs regression tests in a manually triggered GitHub Actions workflow.

**Important:** this is Phase 0 dataset preparation and retrieval-baseline training, not neural-network fine-tuning. GitHub-hosted standard runners have no GPU and are ephemeral. Do not claim that this workflow fine-tunes Qwen or creates a new foundation model.

## Directory layout

- `datasets/examples.jsonl` — starter examples; add one JSON object per line.
- `configs/dataset.json` — schema/version and split settings.
- `scripts/validate.py` — validates examples and duplicate IDs.
- `scripts/prepare.py` — creates deterministic train/eval JSONL files.
- `scripts/train.py` — builds a small retrieval index from training examples.
- `scripts/evaluate.py` — runs basic retrieval regression checks.
- `.github/workflows/toonmaker-ai-cpu.yml` — manual-only CPU workflow.

## Example record

Each record has:
- `id`: stable unique ID
- `language`: `te`, `en`, or `te-en`
- `task`: `create_story`, `add_scene`, `change_action`, or `edit_project`
- `prompt`: user request
- `target`: structured intent, not rendered pixels
- `tags`: searchable concepts

Keep targets aligned with the app's real project schema. The eventual adapter must validate and map target actions to existing project-model functions; the model must never directly execute arbitrary code.

## Run locally (Python 3.11+, standard library only)

```bash
python ai-training/scripts/validate.py
python ai-training/scripts/prepare.py
python ai-training/scripts/train.py
python ai-training/scripts/evaluate.py
```

Outputs are written under `ai-training/build/` and are intentionally git-ignored.

## Zero-cost rules

- Use only GitHub Free standard runners and manual `workflow_dispatch`.
- No GPU runners, paid larger runners, paid APIs, cloud model endpoints or paid storage.
- Do not commit model weights, checkpoints, APKs, generated videos or large binary datasets.
- Keep Git LFS disabled for this workflow; model distribution needs a separately reviewed hosting plan.
- Keep Actions artifacts small and short-lived. Workflow uploads only a compact evaluation report.
- Check GitHub account billing/budget settings before enabling Actions. Free-plan allowances and policies can change.

## Next phases

1. Expand reviewed Telugu/English examples and test edge cases.
2. Connect a safe intent parser to the existing animation project builder.
3. Benchmark a small quantized on-device model on real 6 GB Android devices.
4. Consider LoRA only after dataset quality and mobile benchmarks justify it. CPU-only fine-tuning is not promised by this starter.
