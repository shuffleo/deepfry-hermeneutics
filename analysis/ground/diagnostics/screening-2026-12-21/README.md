# December 21, 2026 — grouped DINO screening (NOT production data)

The current taxonomy contains 132 detector targets in 11 research categories.
The pinned Grounding DINO base checkpoint was verified and exercised with both
token-budget prompt groups, a 0.35 detection confidence floor, and a 0.20 text
threshold. The exact parameters and the taxonomy SHA-256 are in `run.json`;
each completed frame records the image SHA-256 and raw candidate boxes.

13 of the 50 available Nano Banana frames completed before screening was stopped.
The candidate crops from the first nine frames were inspected (38 proposals).
The higher confidence threshold did not solve systematic group-prompt confusion:
a green minibus was returned as a tram (0.614), a tram as a double-decker bus
(0.514), a taxi as a minibus (0.381), and an ordinary sign as a pawnshop sign.
Some visible neon signs and lanterns were also missed. These are examples of
why score alone cannot stand in for a visual audit.

The RAM++ setup failed while fetching its pinned code (TLS), and available model
cache space was insufficient for the checkpoint. No GPU was available. The
isolated-prompt, per-target production run requires significantly more compute
than the grouped screening. GPT Image and Krea source frames were not supplied.

These 13 checkpoints are **unreviewed diagnostics**, not new audited annotations.
Do not load them in the app, interpret them as research counts, or compare them
with the existing reviewed dataset. The site's previously reviewed BBOX data
remains unchanged. Next: run the pinned per-target pipeline, then audit crops
and ambiguous/low-confidence labels before replacing the production counts.
