export type DrumVoice = 'Kick' | 'Snare' | 'Hat' | 'OpenHat'

type AudioEngineState = {
  context: AudioContext
  master: GainNode
  timer: number | null
  step: number
  nextStepAt: number
  bpm: number
  pattern: Record<DrumVoice, number[]>
}

let engine: AudioEngineState | null = null

const defaultPattern: Record<DrumVoice, number[]> = {
  Kick: [0, 8],
  Snare: [4, 12],
  Hat: [0, 2, 4, 6, 8, 10, 12, 14],
  OpenHat: [7, 15],
}

function getEngine(): AudioEngineState {
  if (engine) return engine
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0.72
  master.connect(context.destination)
  engine = { context, master, timer: null, step: 0, nextStepAt: 0, bpm: 120, pattern: defaultPattern }
  return engine
}

function voice(type: OscillatorType, frequency: number, start: number, duration: number, gain: number, waveGain = 0.001) {
  const e = getEngine()
  const osc = e.context.createOscillator()
  const amp = e.context.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  amp.gain.setValueAtTime(waveGain, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012)
  amp.gain.exponentialRampToValueAtTime(0.001, start + duration)
  osc.connect(amp)
  amp.connect(e.master)
  osc.start(start)
  osc.stop(start + duration + 0.025)
}

export async function resumeAudio() {
  const e = getEngine()
  if (e.context.state !== 'running') await e.context.resume()
}

export async function playNote(midi: number, duration = 0.32, velocity = 0.72, waveform: OscillatorType = 'triangle') {
  await resumeAudio()
  const e = getEngine()
  const now = e.context.currentTime
  const frequency = 440 * Math.pow(2, (midi - 69) / 12)
  voice(waveform, frequency, now, duration, Math.max(0.02, Math.min(1, velocity)) * 0.24)
}

export async function triggerDrum(kind: DrumVoice, velocity = 0.85) {
  await resumeAudio()
  const e = getEngine()
  const now = e.context.currentTime
  const level = Math.max(0.05, Math.min(1, velocity))
  if (kind === 'Kick') {
    const osc = e.context.createOscillator()
    const amp = e.context.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(145, now)
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.13)
    amp.gain.setValueAtTime(level * 0.9, now)
    amp.gain.exponentialRampToValueAtTime(0.001, now + 0.34)
    osc.connect(amp); amp.connect(e.master); osc.start(now); osc.stop(now + 0.36)
    return
  }
  const length = e.context.sampleRate * (kind === 'Snare' ? 0.19 : kind === 'OpenHat' ? 0.34 : 0.055)
  const buffer = e.context.createBuffer(1, length, e.context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length)
  const source = e.context.createBufferSource()
  const filter = e.context.createBiquadFilter()
  const amp = e.context.createGain()
  source.buffer = buffer
  filter.type = 'highpass'
  filter.frequency.value = kind === 'Snare' ? 900 : 6500
  amp.gain.setValueAtTime(level * (kind === 'Snare' ? 0.48 : 0.24), now)
  amp.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'Snare' ? 0.2 : kind === 'OpenHat' ? 0.34 : 0.06))
  source.connect(filter); filter.connect(amp); amp.connect(e.master)
  source.start(now)
}

export async function startBeatTransport(bpm: number, pattern: Record<DrumVoice, number[]>, onStep?: (step: number) => void) {
  await resumeAudio()
  stopTransport()
  const e = getEngine()
  e.bpm = Math.max(40, Math.min(240, bpm))
  e.pattern = pattern
  e.step = 0
  e.nextStepAt = e.context.currentTime + 0.06
  const schedule = () => {
    const current = getEngine()
    while (current.nextStepAt < current.context.currentTime + 0.12) {
      const step = current.step
      ;(['Kick', 'Snare', 'Hat', 'OpenHat'] as DrumVoice[]).forEach(kind => {
        if (current.pattern[kind].includes(step)) {
          const delay = Math.max(0, current.nextStepAt - current.context.currentTime)
          window.setTimeout(() => { void triggerDrum(kind) }, delay * 1000)
        }
      })
      onStep?.(step)
      current.step = (step + 1) % 16
      current.nextStepAt += 60 / current.bpm / 4
    }
  }
  e.timer = window.setInterval(schedule, 25)
}

export function stopTransport() {
  if (!engine) return
  if (engine.timer !== null) window.clearInterval(engine.timer)
  engine.timer = null
}

export async function startMelodyLoop(notes: number[], bpm: number) {
  await resumeAudio()
  stopTransport()
  const e = getEngine()
  const sequence = notes.length ? notes : [60, 64, 67, 64]
  const stepMs = (60 / Math.max(40, Math.min(240, bpm)) / 4) * 1000
  let index = 0
  void playNote(sequence[index])
  index = (index + 1) % sequence.length
  e.timer = window.setInterval(() => {
    void playNote(sequence[index])
    index = (index + 1) % sequence.length
  }, stepMs)
}

export function setMasterVolume(value: number) {
  const e = getEngine()
  const normalized = Math.max(0, Math.min(1, value))
  e.master.gain.setTargetAtTime(normalized, e.context.currentTime, 0.025)
}

export async function playAudioFile(file: File) {
  await resumeAudio()
  const e = getEngine()
  const decoded = await e.context.decodeAudioData(await file.arrayBuffer())
  const source = e.context.createBufferSource()
  source.buffer = decoded
  source.connect(e.master)
  source.start()
}

export async function renderBeatPatternWav(bpm:number, pattern:Record<DrumVoice,number[]>) {
  const rate=44100
  const safeBpm=Math.max(40,Math.min(240,bpm))
  const duration=60/safeBpm*4
  const offline=new OfflineAudioContext(2,Math.ceil(duration*rate),rate)
  const output=offline.createGain()
  output.gain.value=0.82
  output.connect(offline.destination)
  const noiseBuffer=offline.createBuffer(1,Math.ceil(rate*0.4),rate)
  const noise=noiseBuffer.getChannelData(0)
  for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1
  const beatTime=60/safeBpm/4
  for(const kind of ['Kick','Snare','Hat','OpenHat'] as DrumVoice[]) {
    for(const step of pattern[kind]) {
      const at=step*beatTime
      if(kind==='Kick') {
        const osc=offline.createOscillator();const amp=offline.createGain()
        osc.type='sine';osc.frequency.setValueAtTime(145,at);osc.frequency.exponentialRampToValueAtTime(42,at+0.13)
        amp.gain.setValueAtTime(0.82,at);amp.gain.exponentialRampToValueAtTime(0.001,at+0.34)
        osc.connect(amp);amp.connect(output);osc.start(at);osc.stop(at+0.36)
      } else {
        const source=offline.createBufferSource();const filter=offline.createBiquadFilter();const amp=offline.createGain()
        source.buffer=noiseBuffer;filter.type='highpass';filter.frequency.value=kind==='Snare'?900:6500
        const length=kind==='Snare'?0.2:kind==='OpenHat'?0.34:0.06
        amp.gain.setValueAtTime(kind==='Snare'?0.42:0.22,at);amp.gain.exponentialRampToValueAtTime(0.001,at+length)
        source.connect(filter);filter.connect(amp);amp.connect(output);source.start(at);source.stop(at+length+0.01)
      }
    }
  }
  const rendered=await offline.startRendering()
  const channels=rendered.numberOfChannels, frames=rendered.length, bytes=2, size=frames*channels*bytes
  const array=new ArrayBuffer(44+size), view=new DataView(array)
  const write=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i))}
  write(0,'RIFF');view.setUint32(4,36+size,true);write(8,'WAVE');write(12,'fmt ')
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,rate,true)
  view.setUint32(28,rate*channels*bytes,true);view.setUint16(32,channels*bytes,true);view.setUint16(34,16,true);write(36,'data');view.setUint32(40,size,true)
  const data=Array.from({length:channels},(_,channel)=>rendered.getChannelData(channel))
  let offset=44
  for(let frame=0;frame<frames;frame++)for(let channel=0;channel<channels;channel++){
    const sample=Math.max(-1,Math.min(1,data[channel][frame]))
    view.setInt16(offset,sample<0?sample*32768:sample*32767,true);offset+=2
  }
  return new Blob([array],{type:'audio/wav'})
}
