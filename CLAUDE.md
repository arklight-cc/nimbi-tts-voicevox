# Working in this repository

- This is one speech engine of nimbi: it adds itself to `nimbi-tts`. The project-wide handoff and design live in the kernel repository:
  read `../nimbi-kernel/docs/HANDOFF.md` first, then `../nimbi-kernel/docs/DESIGN.md`.
- When a commit changes the state of the project, update that HANDOFF in the same change.
- Depend only on `@arklight/nimbi-kernel`, `@arklight/nimbi-tts` (the part every engine shares) and outside libraries.
- Never commit or display secrets or the owner's private information. Never use `--no-verify`.
- English for code, comments and docs.
