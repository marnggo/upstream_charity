// River sound, made in the browser from filtered noise so there is no audio file to load.
let ctx, out;

function build() {
  ctx = new AudioContext();
  const len = ctx.sampleRate * 6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let last = 0;
    for (let i = 0; i < len; i++) d[i] = (last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 3.5;
    const fade = ctx.sampleRate / 2; // blend the ends so the loop has no click
    for (let i = 0; i < fade; i++) d[i] = d[i] * (i / fade) + d[len - fade + i] * (1 - i / fade);
  }
  out = new GainNode(ctx, { gain: 0 });
  out.connect(ctx.destination);
  const layer = (type, frequency, Q, gain, rate, sway) => {
    const src = new AudioBufferSourceNode(ctx, { buffer: buf, loop: true, loopEnd: 5.5, playbackRate: rate });
    const filter = new BiquadFilterNode(ctx, { type, frequency, Q });
    const level = new GainNode(ctx, { gain });
    const lfo = new OscillatorNode(ctx, { frequency: sway });
    lfo.connect(new GainNode(ctx, { gain: gain * 0.45 })).connect(level.gain);
    src.connect(filter).connect(level).connect(out);
    src.start();
    lfo.start();
  };
  layer('lowpass', 420, 0.4, 0.7, 1, 0.11);
  layer('bandpass', 1300, 1.2, 0.9, 1.6, 0.23);
}

export async function river(on) {
  if (!ctx) build();
  if (on) await ctx.resume();
  out.gain.cancelScheduledValues(ctx.currentTime);
  out.gain.setTargetAtTime(on ? 0.35 : 0, ctx.currentTime, on ? 0.8 : 0.25);
}
