// Generate short, reusable mono textures at startup. The audio clock handles
// individual syllables and heel/toe transients independently of the render loop.
function buildMix(ctx: AudioContext) {
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const forest = ctx.createGain();
  forest.connect(master);
  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  function noise(seconds: number, smooth: number) {
    const buf = ctx.createBuffer(1, Math.floor(seconds * 24000), 24000),
      a = buf.getChannelData(0);
    let n = 0;
    for (let i = 0; i < a.length; i++) {
      n = smooth * n + (1 - smooth) * rand(-1, 1);
      a[i] = n / Math.sqrt(1 - smooth);
    }
    // Remove the discontinuity where the buffer loops.
    for (let i = 0; i < 240; i++)
      a[i] = a[a.length - 1] * (1 - i / 240) + (a[i] * i) / 240;
    return buf;
  }
  const grit = noise(1, 0.22);
  function layer(duration: number, freq: number, pan: number, smooth: number) {
    const loop = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      stereo = ctx.createStereoPanner(),
      gain = ctx.createGain();
    loop.buffer = noise(duration, smooth);
    loop.loop = true;
    filter.type = "bandpass";
    filter.Q.value = 0.72;
    filter.frequency.value = freq;
    stereo.pan.value = pan;
    gain.gain.value = 0;
    loop.connect(filter).connect(gain).connect(stereo).connect(forest);
    loop.start();
    return { filter, pan: stereo.pan, volume: gain.gain };
  }
  const wind = layer(6.7, 320, -0.38, 0.975),
    branches = layer(8.3, 1800, 0.52, 0.86),
    water = layer(5.1, 1150, 0, 0.73);
  function burst(
    t: number,
    seconds: number,
    frequency: number,
    vol: number,
    pan: number,
    q: number,
  ) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      amp = ctx.createGain(),
      p = ctx.createStereoPanner();
    source.buffer = grit;
    source.playbackRate.value = rand(0.86, 1.13);
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = q;
    p.pan.value = pan;
    amp.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(vol, t + 0.004)
      .exponentialRampToValueAtTime(0.0001, t + seconds);
    source.connect(filter).connect(amp).connect(p).connect(master);
    source.start(t, rand(0, 0.4));
    source.stop(t + seconds + 0.005);
  }
  function voice(
    t: number,
    duration: number,
    notes: number[],
    volume: number,
    pan: number,
    ambient = false,
  ) {
    const tone = ctx.createOscillator(),
      amp = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    notes.forEach((freq, i) =>
      tone.frequency.linearRampToValueAtTime(
        freq,
        t + (duration * i) / (notes.length - 1),
      ),
    );
    amp.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(volume, t + Math.min(0.012, duration * 0.17));
    if (ambient)
      amp.gain.linearRampToValueAtTime(volume * 0.63, t + duration * 0.64);
    amp.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    tone
      .connect(amp)
      .connect(stereo)
      .connect(ambient ? forest : master);
    tone.start(t);
    tone.stop(t + duration + 0.01);
  }
  let left = false,
    distance = 0;
  function step(metres: number, x: number, z: number, run: boolean) {
    distance += metres;
    if (distance < (run ? 1.62 : 1.26)) return;
    distance = 0;
    left = !left;
    const t = ctx.currentTime,
      p = left ? -0.145 : 0.145,
      gain = run ? 1.15 : 0.92;
    const gravel =
      (z > 3 && Math.abs(x) > 2) ||
      (z < -12 && z > -34 && Math.abs(x) > 11.5) ||
      (z < -34 && x < 0);
    voice(t, 0.128, [rand(135, 170), 79, 53], 0.064 * gain, p);
    burst(t, 0.19, rand(260, 420), 0.51 * gain, p, 1.1);
    burst(t + 0.01, 0.095, rand(1400, 2350), gravel ? 0.105 : 0.15, p, 0.86);
    burst(
      t + 0.063,
      0.145,
      gravel ? 3100 : 910,
      gravel ? 0.15 : 0.105,
      p,
      0.67,
    );
    if (gravel)
      for (let i = 0; i < 9; i++)
        burst(
          t + rand(0.005, 0.12),
          0.054,
          rand(1500, 6200),
          rand(0.039, 0.108),
          p,
          1.7,
        );
  }
  function bird(t: number) {
    const pan = rand(-0.86, 0.86),
      base = rand(1370, 2260),
      gain = rand(0.009, 0.026);
    const phrase =
      Math.random() < 0.5
        ? [
            [1, 1.1, 1.06, 1.14],
            [1.24, 1.69, 1.31],
            [1.46, 1.23, 0.91],
          ]
        : [
            [1.44, 1.26, 1.1],
            [1.44, 1.34, 1.1],
            [0.93, 1.28, 1.72, 1.57],
          ];
    for (const [i, shape] of phrase.entries()) {
      const length = i === 0 ? 0.27 : rand(0.104, 0.18);
      const notes = shape.map((v) => v * base);
      voice(t, length, notes, gain, pan, true);
      voice(
        t,
        length,
        notes.map((f) => f * 2),
        gain * 0.098,
        pan,
        true,
      );
      voice(t + 0.11, length, notes, gain * 0.103, -pan * 0.6, true);
      t += length + rand(0.042, 0.1);
    }
  }
  let nextCall = 0,
    nextCricket = 0,
    last = -1;
  function update(
    x: number,
    z: number,
    yaw: number,
    day: number,
    breeze: number,
    reading: boolean,
  ) {
    const t = ctx.currentTime;
    if (t - last < 0.09) return;
    last = t;
    const shelter =
      (z < -34 && z > -74 && x > 0) || (z < -78 && z > -84 && x > 2);
    forest.gain.setTargetAtTime(reading ? 0.46 : shelter ? 0.65 : 1, t, 0.36);
    wind.volume.setTargetAtTime(0.105 + 0.074 * breeze, t, 0.36);
    wind.filter.frequency.setTargetAtTime(196 + 158 * breeze, t, 0.35);
    branches.volume.setTargetAtTime(0.018 + 0.042 * breeze, t, 0.24);
    branches.filter.frequency.setTargetAtTime(1160 + 1400 * breeze, t, 0.33);
    const dx = -14.8 - x,
      dz = -27 - z,
      d = Math.hypot(dx, dz);
    water.volume.setTargetAtTime(0.119 * Math.max(0, 1 - d / 14), t, 0.27);
    water.pan.setTargetAtTime(
      (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, d),
      t,
      0.2,
    );
    if (t > nextCall && day > 0.27) {
      bird(t + 0.025);
      nextCall = t + rand(3.6, 9.4);
    }
    if (t > nextCricket && day < 0.5) {
      const pan = rand(-0.91, 0.91),
        freq = rand(3450, 4350);
      for (let i = 0; i < 4; i++)
        voice(
          t + 0.03 + i * 0.073,
          0.055,
          [freq, freq * 1.04, freq],
          0.006 * (1 - day),
          pan,
          true,
        );
      nextCricket = t + rand(0.65, 2.6);
    }
  }
  return {
    ctx,
    master,
    step,
    update,
    note(key: number) {
      const f = [262, 294, 330, 349, 392, 440][key];
      voice(ctx.currentTime, 0.71, [f, f], 0.15, 0);
    },
    ring() {
      for (const f of [220, 447, 661, 1180])
        voice(ctx.currentTime, 4, [f, f], (0.093 * 220) / f, 0);
    },
  };
}
export function makeSound() {
  let mix: ReturnType<typeof buildMix> | undefined;
  let volume = 0.68;
  const apply = () => {
    if (!mix) return;
    const { ctx, master } = mix;
    if (document.hidden) {
      void ctx.suspend();
      return;
    }
    if (volume > 0 && ctx.state !== "running") void ctx.resume();
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
  };
  document.addEventListener("visibilitychange", apply);
  return {
    start(value: number) {
      volume = value;
      if (value > 0 && !mix && window.AudioContext)
        mix = buildMix(new AudioContext());
      apply();
    },
    step(...args: Parameters<ReturnType<typeof buildMix>["step"]>) {
      if (volume) mix?.step(...args);
    },
    update(...args: Parameters<ReturnType<typeof buildMix>["update"]>) {
      if (volume) mix?.update(...args);
    },
    note(key: number) {
      if (volume) mix?.note(key);
    },
    ring() {
      if (volume) mix?.ring();
    },
    dispose() {
      document.removeEventListener("visibilitychange", apply);
      void mix?.ctx.close();
    },
  };
}
