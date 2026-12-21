# Sample-crowd pictures (dev site only)

AI-generated pictures for `application/players-network-sim.ts` (owner 21 Dec 2026). Made on CPU with SD-Turbo
(ONNX, `ykeee/sd-turbo-onnx-fp32` from Hugging Face, one step, about 10 s a picture): `sd.py` is the pipeline,
`batch.py` the prompts (122 portraits, 48 scenes; plain shirts, no logos, no real people), `towebp.py` shrinks them
into `public/network/sim/`. The model files are not in the repo; download them to /tmp/sdt first.
Avatar ranges by group are listed in `AV` in players-network-sim.ts and must match `batch.py`'s group order.
