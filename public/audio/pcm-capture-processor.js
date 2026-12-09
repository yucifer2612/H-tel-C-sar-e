/**
 * Hôtel Césarée — Real-Time 16kHz PCM Microphone Capture Processor
 * Converts browser Float32 mic frames into 16-bit signed PCM chunks + RMS meter levels.
 */
class CesareePcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._chunkSamples = 640; // ~40ms at 16kHz (Google Live API recommended low-latency cadence)
    this._phase = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) {
      return true;
    }

    const channel = input[0];
    const ratio = sampleRate / 16000;

    let sumSq = 0;
    for (let i = 0; i < channel.length; i++) {
      sumSq += channel[i] * channel[i];
    }
    const rms = Math.sqrt(sumSq / channel.length);

    if (ratio <= 1.01) {
      for (let i = 0; i < channel.length; i++) {
        const clamped = Math.max(-1, Math.min(1, channel[i]));
        this._buffer.push(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
      }
    } else {
      // Exact phase-accumulator downsampler: zero drift at 48kHz, 44.1kHz, or 32kHz hardware rates
      let pos = this._phase;
      while (pos < channel.length) {
        const start = Math.floor(pos);
        const end = Math.min(channel.length, Math.max(start + 1, Math.floor(pos + ratio)));
        let acc = 0;
        let count = 0;
        for (let j = start; j < end; j++) {
          acc += channel[j];
          count++;
        }
        const sample = count > 0 ? acc / count : channel[start];
        const clamped = Math.max(-1, Math.min(1, sample));
        this._buffer.push(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
        pos += ratio;
      }
      this._phase = pos - channel.length;
    }

    if (this._buffer.length >= this._chunkSamples) {
      const pcm16 = new Int16Array(this._buffer.splice(0, this._chunkSamples));
      this.port.postMessage({ type: 'audio', pcm16: pcm16.buffer, rms }, [pcm16.buffer]);
    } else {
      this.port.postMessage({ type: 'level', rms });
    }

    return true;
  }
}

registerProcessor('cesaree-pcm-capture', CesareePcmCaptureProcessor);
