// Resample from the output device clock. Preserve phase across render quanta.
class BunnyCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Int16Array(512);
    this.offset = 0;
    this.phase = 0;
    this.sum = 0;
    this.count = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel)
      for (const value of channel) {
        this.sum += value;
        this.count++;
        this.phase += 16000;
        if (this.phase < sampleRate) continue;
        this.phase -= sampleRate;
        this.samples[this.offset++] = Math.round(Math.max(-1, Math.min(1, this.sum / this.count)) * 32767);
        this.sum = 0;
        this.count = 0;
        if (this.offset === 512) {
          this.port.postMessage(this.samples, [this.samples.buffer]);
          this.samples = new Int16Array(512);
          this.offset = 0;
        }
      }
    return true;
  }
}
registerProcessor('bunny-capture', BunnyCapture);