/**
 * Pure TypeScript Web Audio API synthesizer for Seba's Mental Wellness & Sound Therapy mode.
 * Generates soothing 432Hz / 528Hz sine-wave harmonic pads and soft filtered rain noise
 * with zero external audio dependencies.
 */

interface AudioWindow {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfoOsc: OscillatorNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private isPlaying = false;
  private currentVolume = 0.35;

  private getAudioContextCtor(): (typeof AudioContext) | null {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as AudioWindow;
    return w.AudioContext || w.webkitAudioContext || null;
  }

  public start(volume = 0.35): boolean {
    try {
      this.currentVolume = Math.max(0, Math.min(1, volume));
      const Ctor = this.getAudioContextCtor();
      if (!Ctor) return false;

      if (this.isPlaying && this.ctx) {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
        this.setVolume(this.currentVolume);
        return true;
      }

      const ctx = new Ctor();
      this.ctx = ctx;

      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(
        this.currentVolume * 0.45,
        ctx.currentTime + 1.6
      );
      master.connect(ctx.destination);
      this.masterGain = master;

      // Soft harmonic sine pads: warm 216Hz sub-base, 432Hz natural calm, 528Hz soothing solfeggio, 648Hz fifth
      const padVoices: Array<{ freq: number; gain: number }> = [
        { freq: 216, gain: 0.14 },
        { freq: 432, gain: 0.2 },
        { freq: 528, gain: 0.11 },
        { freq: 648, gain: 0.05 },
      ];

      const padBus = ctx.createGain();
      padBus.gain.setValueAtTime(0.85, ctx.currentTime);
      padBus.connect(master);

      // Slow breathing LFO (0.08 Hz ~ 12.5s cycle) gently modulates the harmonic pad volume
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
      lfoGain.gain.setValueAtTime(0.18, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(padBus.gain);
      lfo.start();
      this.lfoOsc = lfo;

      this.oscillators = padVoices.map((voice) => {
        const osc = ctx.createOscillator();
        const vGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(voice.freq, ctx.currentTime);
        vGain.gain.setValueAtTime(voice.gain, ctx.currentTime);
        osc.connect(vGain);
        vGain.connect(padBus);
        osc.start();
        return osc;
      });

      // Soft filtered pink-ish rain/breeze noise loop (2.5s seamless buffer)
      const sampleRate = ctx.sampleRate || 44100;
      const bufferLength = Math.floor(sampleRate * 2.5);
      const noiseBuffer = ctx.createBuffer(1, bufferLength, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferLength; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.04) * 0.16;
      }

      const noiseNode = ctx.createBufferSource();
      noiseNode.buffer = noiseBuffer;
      noiseNode.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.setValueAtTime(720, ctx.currentTime);
      rainFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(0.28, ctx.currentTime);

      noiseNode.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      noiseNode.start();
      this.noiseSource = noiseNode;

      this.isPlaying = true;
      return true;
    } catch {
      this.cleanupNodes();
      return false;
    }
  }

  public setVolume(volume: number): void {
    try {
      this.currentVolume = Math.max(0, Math.min(1, volume));
      if (this.ctx && this.masterGain && this.isPlaying) {
        this.masterGain.gain.setTargetAtTime(
          this.currentVolume * 0.45,
          this.ctx.currentTime,
          0.08
        );
      }
    } catch {
      // Ignore Web Audio gain adjustment errors
    }
  }

  public stop(): void {
    try {
      if (!this.ctx || !this.masterGain) {
        this.cleanupNodes();
        return;
      }
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);

      const ctxToClose = this.ctx;
      const oscsToStop = [...this.oscillators];
      const lfoToStop = this.lfoOsc;
      const noiseToStop = this.noiseSource;

      this.oscillators = [];
      this.lfoOsc = null;
      this.noiseSource = null;
      this.masterGain = null;
      this.ctx = null;
      this.isPlaying = false;

      setTimeout(() => {
        try {
          oscsToStop.forEach((o) => {
            try {
              o.stop();
              o.disconnect();
            } catch {
              // ignore
            }
          });
          if (lfoToStop) {
            try {
              lfoToStop.stop();
              lfoToStop.disconnect();
            } catch {
              // ignore
            }
          }
          if (noiseToStop) {
            try {
              noiseToStop.stop();
              noiseToStop.disconnect();
            } catch {
              // ignore
            }
          }
          if (ctxToClose.state !== 'closed') {
            void ctxToClose.close();
          }
        } catch {
          // ignore cleanup errors
        }
      }, 380);
    } catch {
      this.cleanupNodes();
    }
  }

  private cleanupNodes(): void {
    try {
      this.oscillators.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      });
      if (this.lfoOsc) {
        try {
          this.lfoOsc.stop();
          this.lfoOsc.disconnect();
        } catch {
          // ignore
        }
      }
      if (this.noiseSource) {
        try {
          this.noiseSource.stop();
          this.noiseSource.disconnect();
        } catch {
          // ignore
        }
      }
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // ignore
    } finally {
      this.oscillators = [];
      this.lfoOsc = null;
      this.noiseSource = null;
      this.masterGain = null;
      this.ctx = null;
      this.isPlaying = false;
    }
  }
}

export const ambientSoundEngine = new AmbientSoundEngine();
