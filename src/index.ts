import type { ModuleCatalog } from '@arklight/nimbi-kernel';
import { registerTtsAdapter } from '@arklight/nimbi-tts';
import { VoicevoxProvider } from './voicevox.ts';

export * from './voicevox.ts';

registerTtsAdapter('voicevox', (name, cfg, character) => new VoicevoxProvider(name, cfg, character));

/** Listed in [kernel] packages like a module, it only adds itself to nimbi-tts. */
export const nimbiModules: ModuleCatalog = {};
