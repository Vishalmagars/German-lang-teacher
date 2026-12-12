export type SoundEffectType = "tap" | "flip" | "success" | "error" | "celebrate";

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as WindowWithWebkitAudio).webkitAudioContext;

  if (!AudioCtx) {
    return null;
  }

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }

  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay resume rejection before user gesture
    });
  }

  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    freqStart: number;
    freqEnd?: number;
    duration: number;
    delay?: number;
    gainPeak: number;
    type?: OscillatorType;
  }
): void {
  const startAt = ctx.currentTime + (options.delay ?? 0);
  const stopAt = startAt + options.duration;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type ?? "sine";
  osc.frequency.setValueAtTime(options.freqStart, startAt);
  if (options.freqEnd && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, options.freqEnd),
      stopAt
    );
  }

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(options.gainPeak, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(stopAt + 0.02);
}

/**
 * Plays crisp synthesized micro-sound effects using the Web Audio API.
 * Never uses voiceover, TTS, or external audio files.
 */
export function playSound(type: SoundEffectType, enabled = true): void {
  if (!enabled || typeof window === "undefined") {
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (type) {
      case "tap": {
        // Soft marimba-like wooden tap
        scheduleTone(ctx, {
          freqStart: 620,
          freqEnd: 460,
          duration: 0.055,
          gainPeak: 0.08,
          type: "triangle",
        });
        break;
      }

      case "flip": {
        // Light airy two-step card flip
        scheduleTone(ctx, {
          freqStart: 340,
          freqEnd: 520,
          duration: 0.065,
          gainPeak: 0.06,
          type: "sine",
        });
        scheduleTone(ctx, {
          freqStart: 540,
          freqEnd: 680,
          duration: 0.055,
          delay: 0.035,
          gainPeak: 0.045,
          type: "triangle",
        });
        break;
      }

      case "success": {
        // Bright two-note pleasant chime (C5 -> E5)
        scheduleTone(ctx, {
          freqStart: 523.25,
          duration: 0.13,
          gainPeak: 0.09,
          type: "triangle",
        });
        scheduleTone(ctx, {
          freqStart: 659.25,
          duration: 0.22,
          delay: 0.085,
          gainPeak: 0.11,
          type: "sine",
        });
        break;
      }

      case "error": {
        // Gentle non-harsh low double pulse
        scheduleTone(ctx, {
          freqStart: 210,
          freqEnd: 165,
          duration: 0.11,
          gainPeak: 0.075,
          type: "triangle",
        });
        scheduleTone(ctx, {
          freqStart: 170,
          freqEnd: 138,
          duration: 0.14,
          delay: 0.08,
          gainPeak: 0.065,
          type: "sine",
        });
        break;
      }

      case "celebrate": {
        // Warm celebratory ascending arpeggio (C5 -> E5 -> G5 -> C6)
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          scheduleTone(ctx, {
            freqStart: freq,
            duration: idx === notes.length - 1 ? 0.34 : 0.16,
            delay: idx * 0.075,
            gainPeak: idx === notes.length - 1 ? 0.115 : 0.085,
            type: idx % 2 === 0 ? "triangle" : "sine",
          });
        });
        break;
      }
    }
  } catch {
    // Gracefully ignore audio context errors in restricted environments
  }
}
