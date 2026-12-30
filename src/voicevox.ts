import { parseSection, z, type CharacterVoiceService } from '@arklight/nimbi-kernel';
import { DEFAULT_STYLE, parseWav, pcmMs, silence48kStereo, to48kStereo, type TtsClip, TtsError, type TtsProvider, type TtsProviderConfig, type TtsRequest, type TtsVoice } from '@arklight/nimbi-tts';

const PRESETS = {
  aivisspeech: { baseUrl: 'http://127.0.0.1:10101', label: 'AivisSpeech' },
  voicevox: { baseUrl: 'http://127.0.0.1:50021', label: 'VOICEVOX' },
  custom: { baseUrl: '', label: 'VOICEVOX-compatible engine' },
} as const;

const id = z.union([z.string(), z.number()]).transform(String);
/** The persona's voice.aivisspeech (or voice.voicevox): the voice (style) id, and those for some moves. */
export const voicevoxVoiceSchema = z.object({ voice: id.default(''), voices: z.record(id).default({}) }).strict();

/**
 * Talks the VOICEVOX-compatible HTTP API. AivisSpeech and VOICEVOX both run through this one class.
 * Flow: /audio_query builds the reading -> performance values are rewritten -> /synthesis makes audio.
 */
export class VoicevoxProvider implements TtsProvider {
  private readonly baseUrl: string;
  private readonly label: string;
  private voice: string;
  private readonly voices: Record<string, string>;

  constructor(
    readonly name: string,
    private readonly cfg: TtsProviderConfig,
    character?: CharacterVoiceService,
  ) {
    const preset = PRESETS[cfg.preset];
    this.baseUrl = (cfg.baseUrl || preset.baseUrl).replace(/\/+$/, '');
    this.label = preset.label;
    const own = parseSection(voicevoxVoiceSchema, character?.engines[cfg.preset], `the persona's voice.${cfg.preset}`);
    // a voice set on this PC replaces the persona's, with those for the moves (they belong together)
    this.voice = cfg.voice || own.voice;
    this.voices = cfg.voice ? cfg.voices : { ...own.voices, ...cfg.voices };
  }

  async listVoices(signal?: AbortSignal): Promise<TtsVoice[]> {
    const res = await this.http('GET', '/speakers', undefined, signal);
    const speakers: any = await res.json().catch(() => null);
    if (!Array.isArray(speakers)) throw this.err('bad_response', 'could not read the voice list');
    return speakers.flatMap((sp: any) =>
      (Array.isArray(sp?.styles) ? sp.styles : []).map((st: any) => ({
        id: String(st?.id),
        name: `${sp?.name ?? '?'} (${st?.name ?? '?'})`,
      })),
    );
  }

  async synth(req: TtsRequest): Promise<TtsClip> {
    const style = { ...DEFAULT_STYLE, ...req.style };
    const voice = req.voice || (req.move && this.voices[req.move]) || (await this.resolveVoice(req.signal));
    const q = new URLSearchParams({ text: req.text, speaker: voice });

    const queryRes = await this.http('POST', `/audio_query?${q}`, undefined, req.signal);
    const query: any = await queryRes.json().catch(() => null);
    if (!query || typeof query !== 'object') throw this.err('bad_response', 'did not get the reading data');

    // Map the performance onto the engine's values. Engine-specific options go on last.
    query.speedScale = style.speed;
    query.pitchScale = this.cfg.usePitch ? style.pitch : 0;
    query.intonationScale = style.intonation;
    // Pacing dynamics is an AivisSpeech item. Only passed to engines whose reading data has it
    if ('tempoDynamicsScale' in query) query.tempoDynamicsScale = style.dynamics;
    query.volumeScale = 1; // volume is applied here (so the engine never clips)
    query.prePhonemeLength = 0.05; // short margins; pauses come from prePauseMs
    query.postPhonemeLength = 0.05;
    Object.assign(query, this.cfg.options);

    const wavRes = await this.http('POST', `/synthesis?speaker=${encodeURIComponent(voice)}`, query, req.signal);
    let pcm: Buffer;
    try {
      pcm = to48kStereo(parseWav(Buffer.from(await wavRes.arrayBuffer())), style.volume);
    } catch (e) {
      throw this.err('bad_response', `could not read the synthesized audio: ${(e as Error).message}`);
    }
    if (style.prePauseMs > 0) pcm = Buffer.concat([silence48kStereo(style.prePauseMs), pcm]);
    return { pcm48kStereo: pcm, durationMs: pcmMs(pcm) };
  }

  private async resolveVoice(signal?: AbortSignal): Promise<string> {
    if (this.voice) return this.voice;
    const voices = await this.listVoices(signal);
    const first = voices[0];
    if (!first) throw this.err('config', `${this.label} has no voices installed. Add a voice model`);
    return (this.voice = first.id);
  }

  private async http(method: 'GET' | 'POST', path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
    if (!this.baseUrl) throw this.err('config', `tts.providers.${this.name}.baseUrl is not set`);
    const timeout = AbortSignal.timeout(this.cfg.timeoutMs);
    let res: Response;
    try {
      res = await fetch(this.baseUrl + path, {
        method,
        headers: body === undefined ? {} : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (e) {
      if (signal?.aborted) throw e; // cancelled by a barge-in: pass it on
      const why = timeout.aborted ? `no response within ${this.cfg.timeoutMs} ms` : 'cannot connect';
      throw this.err('unavailable', `${why} (${this.baseUrl}). Is ${this.label} running?`);
    }
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 200);
      throw this.err(res.status >= 500 ? 'unavailable' : 'bad_response', `${this.label} returned an error (${res.status}). ${detail}`);
    }
    return res;
  }

  private err(kind: TtsError['kind'], message: string): TtsError {
    return new TtsError(kind, message, this.name);
  }
}
