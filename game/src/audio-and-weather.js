// audio-and-weather.js — procedural WebAudio (footsteps, water, the beacon
// bell, a soft ambient chord loop) with a mute toggle, plus the valley's
// day cycle and passing rain that slicks the dirt roads. No audio files:
// every sound is synthesized, so the game loads nothing from the network.

export class ValleyAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.ambientTimer = 0;
    this.chordIndex = 0;
  }

  // Browsers only allow audio after a gesture; the Start button calls this.
  unlock() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(frequency, seconds, type, volume, slideTo) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  noise(seconds, volume, filterFrequency) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const frames = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, frames, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFrequency;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
  }

  footstep(onRoad) {
    this.noise(0.07, onRoad ? 0.05 : 0.035, onRoad ? 900 : 520);
  }

  splash() {
    this.noise(0.28, 0.09, 1400);
    this.tone(320, 0.22, "sine", 0.03, 180);
  }

  boardVehicle() {
    this.tone(196, 0.16, "triangle", 0.08);
    this.tone(294, 0.2, "triangle", 0.06);
  }

  pageTaken() {
    this.tone(880, 0.12, "sine", 0.06);
    this.tone(1318, 0.18, "sine", 0.05);
  }

  // The beacon bell: a struck tone with a long, bright tail.
  beaconBell() {
    this.tone(659, 1.6, "sine", 0.14);
    this.tone(988, 1.2, "sine", 0.07);
    this.tone(1318, 0.9, "triangle", 0.05);
    this.tone(440, 0.5, "triangle", 0.05);
  }

  winFanfare() {
    [523, 659, 784, 1046].forEach((note, index) => {
      window.setTimeout(() => this.tone(note, 0.7, "triangle", 0.09), index * 170);
    });
  }

  // A slow four-chord loop under everything, one soft pad every few seconds.
  updateAmbient(deltaSeconds, raining) {
    if (!this.context || this.muted) return;
    this.ambientTimer -= deltaSeconds;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 4.2;
    const chords = [
      [262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294],
    ];
    const chord = chords[this.chordIndex % chords.length];
    this.chordIndex += 1;
    for (const note of chord) this.tone(note, 4.4, "sine", 0.018);
    if (raining) this.noise(3.8, 0.016, 2400);
  }
}

// ---------------------------------------------------------------- day & rain
// One full day lasts four minutes. timeOfDay runs 0..1 with 0.30 as a bright
// morning, 0.55 as afternoon, 0.72 as dusk and the rest as night, when
// Wren's lantern and the lit beacons carry the scene.
export const DAY_SECONDS = 240;

export function daylightAt(timeOfDay) {
  // Smooth daylight curve peaking late morning, dark through the night.
  const sun = Math.sin(((timeOfDay - 0.22) / 0.56) * Math.PI);
  return Math.max(0, Math.min(1, sun));
}

export function dayPhaseName(timeOfDay) {
  if (timeOfDay < 0.26) return "dawn";
  if (timeOfDay < 0.5) return "morning";
  if (timeOfDay < 0.66) return "afternoon";
  if (timeOfDay < 0.78) return "dusk";
  return "night";
}

// Rain arrives in passing fronts: dry, a warning grey, a shower that slows
// dirt roads, then clear again. Deterministic from elapsed time.
export function weatherAt(elapsedSeconds) {
  const cycle = elapsedSeconds % 95;
  if (cycle > 58 && cycle <= 76) return { kind: "rain", strength: Math.min(1, (cycle - 58) / 3, (76 - cycle) / 3) };
  if (cycle > 52 && cycle <= 58) return { kind: "grey", strength: (cycle - 52) / 6 };
  return { kind: "clear", strength: 0 };
}

export function roadSpeedFactor(weather) {
  // Wet dirt is slow going on foot and under sail alike.
  return weather.kind === "rain" ? 0.72 : 1;
}
