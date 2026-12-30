# nimbi-tts-voicevox

Speech synthesis through a VOICEVOX-compatible engine: AivisSpeech and VOICEVOX.

```toml
[tts.providers.aivis]
preset = "aivisspeech"      # or "voicevox"
```

The voice is the persona's (`voice.aivisspeech` or `voice.voicevox` in its `persona.json`: a voice id, and those for some moves).

A speech engine of nimbi. It adds itself to [nimbi-tts](https://github.com/arklight-cc/nimbi-tts); list both in `[kernel] packages`. During
development `../nimbi-kernel` and `../nimbi-tts` are expected next to this folder.

```
pnpm install
pnpm test
```

## License

nimbi-tts-voicevox is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General
Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option)
any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the
implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See [LICENSE](LICENSE).

If you run a changed version for others to use over a network (a bot, a service), you must offer them its source
(the license's section 13).
