/**
 * Hôtel Césarée — Real-Time Audio Capture (16kHz PCM) & Playback (24kHz PCM) Engine
 * Supports AudioWorklet capture (with ScriptProcessorNode fallback), gapless scheduled PCM
 * playback with instant barge-in cancellation, RMS metering, and synchronous gesture pre-warming.
 */

export interface CesareeAudioCallbacks {
  onPcmChunk: (base64Pcm16k: string, rms: number) => void;
  onInputLevel: (rms: number) => void;
  onPlaybackState: (isPlaying: boolean, rms: number) => void;
}

export interface CesareeAudioStartOptions {
  micTimeoutMs?: number;
  workletTimeoutMs?: number;
  prewarmedMicPromise?: Promise<MediaStream> | null;
  prewarmedInputCtx?: AudioContext | null;
  prewarmedOutputCtx?: AudioContext | null;
}

/**
 * Acquires the microphone synchronously inside the triggering tap/click event so mobile
 * Chrome and iOS Safari preserve transient user activation across async token fetches.
 */
export function requestMicrophoneStream(): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    const err = new Error('Microphone capture is not supported in this browser.');
    err.name = 'NotSupportedError';
    return Promise.reject(err);
  }

  return navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    .catch((err: any) => {
      const name = String(err?.name || '');
      if (
        name === 'OverconstrainedError' ||
        name === 'ConstraintNotSatisfiedError' ||
        name === 'NotReadableError' ||
        name === 'AbortError'
      ) {
        return navigator.mediaDevices.getUserMedia({ audio: true });
      }
      throw err;
    });
}

export function createSafeAudioContext(preferredSampleRate?: number): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  if (preferredSampleRate) {
    try {
      return new AudioCtx({ sampleRate: preferredSampleRate });
    } catch {
      // Fall back to native device hardware sample rate
    }
  }
  try {
    return new AudioCtx();
  } catch {
    return null;
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToInt16(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
}

function withTimeout<T>(promise: Promise<T>, ms: number, errName: string, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      const err = new Error(message);
      err.name = errName;
      reject(err);
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function safeResumeContext(ctx: AudioContext, timeoutMs = 1500): Promise<void> {
  if (ctx.state !== 'suspended') return;
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // Non-fatal; playback attempts resume again when PCM chunks arrive
  }
}

export class CesareeAudioEngine {
  private callbacks: CesareeAudioCallbacks;
  private stream: MediaStream | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private outputGain: GainNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private silentGain: GainNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private micMuted = false;
  private speakerMuted = false;
  private running = false;
  private aborted = false;

  constructor(callbacks: CesareeAudioCallbacks) {
    this.callbacks = callbacks;
  }

  async start(options: CesareeAudioStartOptions = {}): Promise<void> {
    this.aborted = false;
    const micTimeoutMs = options.micTimeoutMs ?? 15_000;
    const workletTimeoutMs = options.workletTimeoutMs ?? 4_000;

    const micPromise = options.prewarmedMicPromise ?? requestMicrophoneStream();
    const acquiredStream = await withTimeout(
      micPromise,
      micTimeoutMs,
      'TimeoutError',
      'Microphone permission request timed out.'
    );

    if (this.aborted) {
      acquiredStream.getTracks().forEach((tr) => tr.stop());
      return;
    }

    this.stream = acquiredStream;
    this.inputCtx = options.prewarmedInputCtx ?? createSafeAudioContext();
    this.outputCtx = options.prewarmedOutputCtx ?? createSafeAudioContext(24000);

    if (!this.inputCtx || !this.outputCtx) {
      const err = new Error('Web Audio API is unavailable in this browser.');
      err.name = 'NotSupportedError';
      throw err;
    }

    await safeResumeContext(this.inputCtx);
    await safeResumeContext(this.outputCtx);

    if (this.aborted) {
      this.stop();
      return;
    }

    this.outputGain = this.outputCtx.createGain();
    this.outputGain.gain.value = this.speakerMuted ? 0 : 1;
    this.outputGain.connect(this.outputCtx.destination);

    this.sourceNode = this.inputCtx.createMediaStreamSource(this.stream);
    this.silentGain = this.inputCtx.createGain();
    this.silentGain.gain.value = 0;

    let workletReady = false;
    if (this.inputCtx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      try {
        await withTimeout(
          this.inputCtx.audioWorklet.addModule('/audio/pcm-capture-processor.js'),
          workletTimeoutMs,
          'WorkletTimeoutError',
          'Audio worklet failed to load in time.'
        );
        if (this.aborted) {
          this.stop();
          return;
        }
        this.workletNode = new AudioWorkletNode(this.inputCtx, 'cesaree-pcm-capture');
        this.workletNode.port.onmessage = (event: MessageEvent) => {
          if (!this.running) return;
          const msg = event.data;
          if (!msg) return;
          if (this.micMuted) {
            this.callbacks.onInputLevel(0);
            return;
          }
          if (msg.type === 'audio' && msg.pcm16 instanceof ArrayBuffer) {
            this.callbacks.onPcmChunk(arrayBufferToBase64(msg.pcm16), Number(msg.rms || 0));
          } else if (msg.type === 'level') {
            this.callbacks.onInputLevel(Number(msg.rms || 0));
          }
        };
        this.sourceNode.connect(this.workletNode);
        this.workletNode.connect(this.silentGain);
        this.silentGain.connect(this.inputCtx.destination);
        workletReady = true;
      } catch {
        workletReady = false;
      }
    }

    if (!workletReady && !this.aborted && typeof this.inputCtx.createScriptProcessor === 'function') {
      const processor = this.inputCtx.createScriptProcessor(1024, 1, 1);
      const sampleRate = this.inputCtx.sampleRate || 16000;
      const ratio = sampleRate / 16000;
      processor.onaudioprocess = (e) => {
        if (!this.running) return;
        if (this.micMuted) {
          this.callbacks.onInputLevel(0);
          return;
        }
        const channel = e.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < channel.length; i++) sumSq += channel[i] * channel[i];
        const rms = Math.sqrt(sumSq / channel.length);

        const outLen = ratio <= 1.01 ? channel.length : Math.max(1, Math.floor(channel.length / ratio));
        const pcm16 = new Int16Array(outLen);
        for (let i = 0; i < outLen; i++) {
          const sample = channel[Math.min(channel.length - 1, Math.floor(i * ratio))];
          const clamped = Math.max(-1, Math.min(1, sample));
          pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
        }
        this.callbacks.onPcmChunk(arrayBufferToBase64(pcm16.buffer), rms);
      };
      this.scriptNode = processor;
      this.sourceNode.connect(processor);
      processor.connect(this.silentGain);
      this.silentGain.connect(this.inputCtx.destination);
    }

    this.running = true;
  }

  setMicMuted(muted: boolean): void {
    this.micMuted = muted;
    if (this.stream) {
      this.stream.getAudioTracks().forEach((tr) => {
        tr.enabled = !muted;
      });
    }
    if (muted) this.callbacks.onInputLevel(0);
  }

  setSpeakerMuted(muted: boolean): void {
    this.speakerMuted = muted;
    if (this.outputGain && this.outputCtx) {
      this.outputGain.gain.setValueAtTime(muted ? 0 : 1, this.outputCtx.currentTime);
    }
  }

  enqueuePcm24k(base64Pcm: string, playbackRate = 1.0): void {
    if (!this.outputCtx || !this.outputGain || !this.running) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume().catch(() => {});
    }

    const int16 = base64ToInt16(base64Pcm);
    if (int16.length === 0) return;

    const float32 = new Float32Array(int16.length);
    let sumSq = 0;
    for (let i = 0; i < int16.length; i++) {
      const sample = int16[i] / 32768;
      float32[i] = sample;
      sumSq += sample * sample;
    }
    const rms = this.speakerMuted ? 0 : Math.sqrt(sumSq / int16.length);

    const buffer = this.outputCtx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = this.outputCtx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Math.min(1.3, Math.max(0.8, playbackRate));
    source.connect(this.outputGain);

    const now = this.outputCtx.currentTime;
    const startAt = Math.max(now + 0.008, this.nextStartTime);
    this.nextStartTime = startAt + buffer.duration / source.playbackRate.value;

    this.activeSources.add(source);
    this.callbacks.onPlaybackState(true, rms);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.callbacks.onPlaybackState(false, 0);
      }
    };

    source.start(startAt);
  }

  stopPlayback(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
    this.callbacks.onPlaybackState(false, 0);
  }

  playSoftChime(): void {
    if (!this.outputCtx || !this.outputGain || this.speakerMuted) return;
    try {
      const osc = this.outputCtx.createOscillator();
      const gain = this.outputCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, this.outputCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, this.outputCtx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.0001, this.outputCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.055, this.outputCtx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.outputCtx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(this.outputGain);
      osc.start();
      osc.stop(this.outputCtx.currentTime + 0.24);
    } catch {
      // Non-critical chime
    }
  }

  stop(): void {
    this.aborted = true;
    this.running = false;
    this.stopPlayback();
    try {
      this.workletNode?.disconnect();
      this.scriptNode?.disconnect();
      this.sourceNode?.disconnect();
      this.silentGain?.disconnect();
      this.outputGain?.disconnect();
    } catch {
      // Ignore disconnect errors during teardown
    }
    this.workletNode = null;
    this.scriptNode = null;
    this.sourceNode = null;
    this.silentGain = null;
    this.outputGain = null;
    if (this.stream) {
      this.stream.getTracks().forEach((tr) => tr.stop());
      this.stream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
    }
  }
}
