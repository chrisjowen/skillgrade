# caveman-optimize example

Demonstrates `skillgrade optimize`. One `eval.yaml` holds three tasks tagged with
`group:` — `incident` (train), `onboarding` (validation), `release` (test).

```bash
cd examples/caveman-optimize
ANTHROPIC_API_KEY=... skillgrade optimize --config optimize.yaml
```

The improved skill is written to `.skillgrade/optimize/best.SKILL.md` (and `./best.SKILL.md`).
The original `SKILL.md` is never modified. Promote manually with:

```bash
cp best.SKILL.md SKILL.md
```
