export function hit(ctx, sound, at) {
  const gain = ctx.createGain(); gain.connect(ctx.destination)
  if (sound === 'kick') {
    const osc = ctx.createOscillator(); osc.connect(gain); osc.frequency.setValueAtTime(150, at); osc.frequency.exponentialRampToValueAtTime(45, at + .13); gain.gain.setValueAtTime(.9, at); gain.gain.exponentialRampToValueAtTime(.001, at + .18); osc.start(at); osc.stop(at + .2)
  } else {
    const size = ctx.sampleRate * .12; const buffer = ctx.createBuffer(1, size, ctx.sampleRate); const data = buffer.getChannelData(0)
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource(); const filter = ctx.createBiquadFilter(); source.buffer = buffer; filter.type = sound === 'hat' ? 'highpass' : 'bandpass'; filter.frequency.value = sound === 'hat' ? 6500 : 1300; source.connect(filter); filter.connect(gain); gain.gain.setValueAtTime(sound === 'clap' ? .42 : .55, at); gain.gain.exponentialRampToValueAtTime(.001, at + (sound === 'hat' ? .07 : .16)); source.start(at)
  }
}
