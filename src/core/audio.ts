import type {RoomId} from '../rooms/room'
/** Local Web Audio synthesis. The first user click unlocks audio. */
export class IslandAudio {
  private ctx?: AudioContext
  private master!: GainNode
  private surf?:GainNode
  private room?:RoomId
  inside(id?:RoomId){
    this.room=id
    if(this.surf&&this.ctx)this.surf.gain.setTargetAtTime(!id?1:id==='wreck'?.7:id==='mill'?.23:.04,this.ctx.currentTime,.14)
  }
  private noise!: AudioBuffer
  private enabled = false
  private gullTimer?: number
  private muteTimer?: number
  private readonly weather: GainNode[] = []
  private readonly levels = [0, 0, 0]
  private nextRoll = 0

  toggle(): boolean {
    try {
      if (!this.ctx) this.setup()
      this.enabled = !this.enabled
      this.sync()
    } catch {
      this.enabled = false
    }
    return this.enabled
  }

  private setup() {
    const ctx = new AudioContext()
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    this.noise = ctx.createBuffer(1, 24000 * 5, 24000)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

    // Two overlapping swells, with different periods for the surf and the foam.
    const swell = (cutoff: number, period: number, level: number, dest = this.master) => {
      const source = ctx.createBufferSource()
      source.buffer = this.noise
      source.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = cutoff
      filter.Q.value = -4
      const gain = ctx.createGain()
      gain.gain.value = level
      source.connect(filter).connect(gain).connect(dest)
      const tide = ctx.createOscillator()
      const depth = ctx.createGain()
      tide.frequency.value = 1 / period
      depth.gain.value = level * 0.65
      tide.connect(depth).connect(gain.gain)
      source.start(0, Math.random() * this.noise.duration)
      tide.start()
    }
    this.surf=ctx.createGain()
    this.surf.connect(this.master)
    swell(430, 8.2, 0.095,this.surf)
    swell(1750, 5.6, 0.028,this.surf)
    for (let i = 0; i < 3; i++) {
      const bus = ctx.createGain()
      bus.gain.value = 0
      bus.connect(this.master)
      this.weather.push(bus)
    }
    const [rain, wind] = this.weather
    // Soft, irregular impacts over a diffuse wash. Synthesize once, not per frame.
    const drops = ctx.createBuffer(1, 24000 * 11, 24000)
    const layer = drops.getChannelData(0)
    for (let i = 0; i < 660; i++) {
      const offset = Math.floor(Math.random() * (layer.length - 1000))
      const length = 150 + Math.random() * 850
      const level = 0.025 + Math.random() ** 3 * 0.115
      for (let j = 0; j < length; j++) {
        const envelope = Math.min(j / 24, 1) * (1 - j / length) ** 3
        layer[offset + j] += data[j + i * 101] * envelope * level
      }
    }
    const spray = ctx.createBufferSource()
    spray.buffer = drops
    spray.loop = true
    const soften = ctx.createBiquadFilter()
    soften.frequency.value = 4600
    soften.Q.value = -3
    spray.connect(soften).connect(rain)
    spray.start()
    swell(3500, 13.7, 0.038, rain)
    swell(235, 7.8, 0.18, wind)
    swell(745, 3.7, 0.054, wind)
    this.ctx = ctx
    this.inside(this.room)
    document.addEventListener('visibilitychange', this.sync)
  }

  /** Called each frame. All three intensities are in [0, 1]. */
  setWeather(rain: number, wind: number, storm: number) {
    const ctx = this.ctx
    if (!ctx || !this.enabled) return
    const t = ctx.currentTime
    for (let i = 0; i < 3; i++) {
      const input = i === 0 ? rain : i === 1 ? wind : storm
      const level = Math.round(Math.max(0, Math.min(1, input || 0)) * 100) / 100
      if (level === this.levels[i]) continue
      this.levels[i] = level
      this.weather[i].gain.setTargetAtTime(level, t, level ? 0.36 : 0.09)
    }
    if (!this.levels[2] || document.hidden) this.nextRoll = 0
    else if (!this.nextRoll) this.nextRoll = t + 0.7 + Math.random() * 1.4
    else if (t >= this.nextRoll) {
      this.nextRoll = t + 8 + Math.random() * 11
      this.thunder(ctx, t)
    }
  }

  private thunder(ctx: AudioContext, t: number) {
    // Staggered low-pass noise gives the rumble a softer, more distant echo.
    for (let i = 0; i < 3; i++) {
      const start = t + i * (0.55 + Math.random() * 0.48)
      const length = 2.5 + i * 0.65
      const roll = ctx.createBufferSource()
      roll.buffer = this.noise
      const low = ctx.createBiquadFilter()
      low.frequency.setValueAtTime(220 / (1 + i * 0.42), start)
      low.frequency.exponentialRampToValueAtTime(62, start + length)
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.62 / (1 + i * 0.45), start + 0.14 + i * 0.13)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
      roll.connect(low).connect(gain).connect(this.weather[2])
      roll.start(start, Math.random() * (this.noise.duration - length), length)
    }
  }

  private sync = () => {
    const ctx = this.ctx
    if (!ctx) return
    window.clearTimeout(this.gullTimer)
    window.clearTimeout(this.muteTimer)
    const audible = this.enabled && !document.hidden
    this.master.gain.setTargetAtTime(audible ? 0.6 : 0, ctx.currentTime, 0.012)
    if (audible) {
      void ctx.resume().catch(() => {})
      this.scheduleGull()
    } else {
      this.muteTimer = window.setTimeout(() => void ctx.suspend().catch(() => {}), 80)
    }
  }

  private scheduleGull() {
    this.gullTimer = window.setTimeout(() => {
      if (!this.enabled || document.hidden) return
      if(this.room){this.scheduleGull();return}
      const freq = 720 + Math.random() * 230
      this.tone(freq, freq * 0.65, 0.49, 0.009, 0, 0.08)
      this.tone(freq * 0.93, freq * 0.72, 0.37, 0.006, 0.34, 0.07)
      this.scheduleGull()
    }, 12000 + Math.random() * 19000)
  }

  private tone(from: number, to: number, duration: number, volume: number, delay = 0, attack = 0.009) {
    const ctx = this.ctx
    if (!ctx || !this.enabled || document.hidden) return
    const t = ctx.currentTime + delay
    const note = ctx.createOscillator()
    const gain = ctx.createGain()
    note.frequency.setValueAtTime(from, t)
    note.frequency.exponentialRampToValueAtTime(to, t + duration * 0.7)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    note.connect(gain).connect(this.master)
    note.start(t)
    note.stop(t + duration)
  }

  hit(material: 'wood'|'stone'|'plant'|'build'|'food'){
    if (material==='stone'){
      this.tone(1422,1010,.24,.075)
      this.tone(730,410,.09,.1)
    }else if(material==='wood'||material==='build'){
      this.tone(218,66,.136,.32)
      this.tone(490,255,.081,.096)
      if(material==='build')this.tone(360,140,.15,.25,.14)
    }else{
      this.tone(360,517,.11,.1)
      this.tone(440,682,.09,.1,.082)
    }
    this.footfall(.12,.16)
  }

  pickup(count: number) {
    const notes = count === 5 ? [523, 659, 784, 1047, 1319] : [659, 988]
    notes.forEach((hz, i) => {
      this.tone(hz, hz, 0.68, 0.135, i * 0.105)
      this.tone(hz * 2, hz * 2, 0.28, 0.023, i * 0.105)
    })
  }

  jump() { this.tone(240, 580, 0.21, 0.09) }
  land() { this.footfall(0.32, 0.21) }
  step() { this.footfall(0.16, 0.12) }

  private footfall(volume: number, duration: number) {
    const ctx = this.ctx
    if (!ctx || !this.enabled || document.hidden) return
    const t = ctx.currentTime
    const grit = ctx.createBufferSource()
    grit.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 700 + Math.random() * 350
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    grit.connect(filter).connect(gain).connect(this.master)
    grit.start(t, Math.random() * 4, duration)
    this.tone(120 + Math.random() * 25, 68, duration, volume * 0.44)
  }
}
