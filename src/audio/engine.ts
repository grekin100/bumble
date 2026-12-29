export type DrumVoice = 'Kick' | 'Snare' | 'Hat' | 'OpenHat' | 'Clap' | 'Rim' | 'Perc' | 'Shaker'

type AudioEngineState = {
  context: AudioContext
  master: GainNode
  timer: number | null
  step: number
  nextStepAt: number
  bpm: number
  pattern: Record<DrumVoice, number[]>
  reverbSend: GainNode
  delaySend: GainNode
  delay: DelayNode
  fileSource: AudioBufferSourceNode | null
  buses: Record<string, GainNode>
  panners: Record<string, StereoPannerNode>
  clipSources: AudioBufferSourceNode[]
  uiTimers: number[]
}

let engine: AudioEngineState | null = null
const loadedInstrumentSamples = new Map<string, AudioBuffer>()

const defaultPattern: Record<DrumVoice, number[]> = {
  Kick: [0, 8],
  Snare: [4, 12],
  Hat: [0, 2, 4, 6, 8, 10, 12, 14],
  OpenHat: [7, 15],
  Clap: [4, 12],
  Rim: [],
  Perc: [3, 11],
  Shaker: [2, 6, 10, 14],
}

function getEngine(): AudioEngineState {
  if (engine) return engine
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0.72
  master.connect(context.destination)
  const reverbSend=context.createGain(); reverbSend.gain.value=.24
  const convolver=context.createConvolver()
  const impulse=context.createBuffer(2,Math.floor(context.sampleRate*2.6),context.sampleRate)
  for(let channel=0;channel<2;channel++){const samples=impulse.getChannelData(channel);for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,2.7)}
  convolver.buffer=impulse
  const reverbReturn=context.createGain();reverbReturn.gain.value=.42
  reverbSend.connect(convolver);convolver.connect(reverbReturn);reverbReturn.connect(master)
  const delaySend=context.createGain();delaySend.gain.value=.16
  const delay=context.createDelay(1.5);delay.delayTime.value=.34
  const feedback=context.createGain();feedback.gain.value=.28
  const delayReturn=context.createGain();delayReturn.gain.value=.36
  delaySend.connect(delay);delay.connect(feedback);feedback.connect(delay);delay.connect(delayReturn);delayReturn.connect(master)
  const buses:Record<string,GainNode>={};const panners:Record<string,StereoPannerNode>={};for(const name of ['drums','instruments','samples','vocals']){const gain=context.createGain();const pan=context.createStereoPanner();gain.gain.value=1;pan.pan.value=0;gain.connect(pan);pan.connect(master);buses[name]=gain;panners[name]=pan}
  engine = { context, master, reverbSend, delaySend, delay, fileSource: null, buses, panners, clipSources: [], uiTimers: [], timer: null, step: 0, nextStepAt: 0, bpm: 120, pattern: defaultPattern }
  return engine
}

function getBus(name:string) { const e=getEngine();return e.buses[name]??e.master }
export function setTempoDelay(bpm:number){const e=getEngine();e.delay.delayTime.setTargetAtTime(Math.max(.08,Math.min(1.2,60/Math.max(40,Math.min(240,bpm))*.75)),e.context.currentTime,.05)}
export function setEffectSends(reverb:number,delay:number){const e=getEngine();e.reverbSend.gain.setTargetAtTime(Math.max(0,Math.min(1,reverb)),e.context.currentTime,.03);e.delaySend.gain.setTargetAtTime(Math.max(0,Math.min(1,delay)),e.context.currentTime,.03)}
export function setMixerChannel(name:'drums'|'instruments'|'samples'|'vocals',volume:number,pan:number,muted=false) { const e=getEngine();e.buses[name].gain.setTargetAtTime(muted?0:Math.max(0,Math.min(1.5,volume)),e.context.currentTime,.025);e.panners[name].pan.setTargetAtTime(Math.max(-1,Math.min(1,pan)),e.context.currentTime,.025) }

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
  amp.connect(getBus('instruments'))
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

export async function triggerDrum(kind: DrumVoice, velocity = 0.85, scheduledAt?:number) {
  await resumeAudio()
  const e = getEngine()
  const now = Math.max(e.context.currentTime,scheduledAt??e.context.currentTime)
  const level = Math.max(0.05, Math.min(1, velocity))
  if (kind === 'Kick') {
    const osc = e.context.createOscillator()
    const amp = e.context.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(145, now)
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.13)
    amp.gain.setValueAtTime(level * 0.9, now)
    amp.gain.exponentialRampToValueAtTime(0.001, now + 0.34)
    osc.connect(amp); amp.connect(getBus('drums')); amp.connect(e.reverbSend); osc.start(now); osc.stop(now + 0.36)
    return
  }
  if(kind==='Rim'||kind==='Perc'){
    const osc=e.context.createOscillator();const amp=e.context.createGain();const filter=e.context.createBiquadFilter()
    osc.type=kind==='Rim'?'triangle':'sine';osc.frequency.setValueAtTime(kind==='Rim'?1850:520,now);osc.frequency.exponentialRampToValueAtTime(kind==='Rim'?620:145,now+(kind==='Rim'?.045:.14))
    filter.type='bandpass';filter.frequency.value=kind==='Rim'?1750:760;filter.Q.value=kind==='Rim'?5:1.4
    const tail=kind==='Rim'?.075:.19;amp.gain.setValueAtTime(level*(kind==='Rim'?.52:.62),now);amp.gain.exponentialRampToValueAtTime(.001,now+tail)
    osc.connect(filter);filter.connect(amp);amp.connect(getBus('drums'));amp.connect(e.reverbSend);osc.start(now);osc.stop(now+tail+.02);return
  }
  const length = e.context.sampleRate * (kind === 'Snare' ? 0.19 : kind === 'OpenHat' ? 0.34 : kind==='Clap' ? .22 : kind==='Shaker' ? .13 : 0.055)
  const buffer = e.context.createBuffer(1, length, e.context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length)
  const source = e.context.createBufferSource()
  const filter = e.context.createBiquadFilter()
  const amp = e.context.createGain()
  source.buffer = buffer
  filter.type = kind==='Clap'?'bandpass':'highpass'
  filter.frequency.value = kind === 'Snare' ? 900 : kind==='Clap'?1450:kind==='Shaker'?7800:6500
  amp.gain.setValueAtTime(level * (kind === 'Snare' ? 0.48 : kind==='Clap'?.42:kind==='Shaker'?.19:0.24), now)
  amp.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'Snare' ? 0.2 : kind === 'OpenHat' ? 0.34 : kind==='Clap'?.22:kind==='Shaker'?.13:0.06))
  source.connect(filter); filter.connect(amp); amp.connect(getBus('drums')); amp.connect(e.reverbSend); amp.connect(e.delaySend)
  source.start(now)
}

export async function startBeatTransport(bpm: number, pattern: Record<DrumVoice, number[]>, onStep?: (step: number) => void, swing = 0, melody?:{notes:number[];steps:number[];presetId:string;brightness?:number;release?:number;velocity?:number;duration?:number;noteVelocities?:number[];noteGates?:number[]}, sampleClips?:{sampleId:string;bars:number[];volume?:number;pan?:number;muted?:boolean;trimStart?:number;trimEnd?:number}[], patternClips?:{bar:number;kind:'Melody'|'Drums';presetId?:string;notes?:number[];steps?:number[];drumVoice?:DrumVoice;drumSteps?:number[];drumPattern?:Record<DrumVoice,number[]>;velocity?:number;brightness?:number;release?:number}[]) {
  await resumeAudio()
  stopTransport()
  const e = getEngine()
  e.bpm = Math.max(40, Math.min(240, bpm))
  e.pattern = {...defaultPattern,...pattern}
  e.step = 0
  let barIndex=0
  e.nextStepAt = e.context.currentTime + 0.06
  const schedule = () => {
    const current = getEngine()
    while (current.nextStepAt < current.context.currentTime + 0.12) {
      const step = current.step
      if(step===0&&sampleClips?.length){sampleClips.forEach(clip=>{if(clip.bars.includes(barIndex))scheduleSampleClip(clip.sampleId,current.nextStepAt,clip.volume??1,clip.pan??0,clip.muted??false,clip.trimStart??0,clip.trimEnd??1)})}
      ;(['Kick', 'Snare', 'Hat', 'OpenHat', 'Clap', 'Rim', 'Perc', 'Shaker'] as DrumVoice[]).forEach(kind => {
        if ((current.pattern[kind]??[]).includes(step)) {
          const stepDuration = 60 / current.bpm / 4
          const swungAt = current.nextStepAt + (step % 2 ? stepDuration * Math.max(0, Math.min(.7, swing)) * .5 : 0)
          void triggerDrum(kind,.85,swungAt)
        }
      })
      if(melody){melody.notes.forEach((midi,index)=>{if(Math.max(0,Math.min(15,Math.floor(melody.steps[index]??index)))===step){const noteVelocity=melody.noteVelocities?.[index]??melody.velocity??.72;const baseStep=60/current.bpm/4;const noteDuration=baseStep*(melody.noteGates?.[index]??(melody.duration??.48)/baseStep);void playInstrumentNote(midi,melody.presetId,noteVelocity,noteDuration,{brightness:melody.brightness,release:melody.release},current.nextStepAt)}})}
      patternClips?.filter(clip=>clip.bar===barIndex).forEach(clip=>{if(clip.kind==='Drums'&&clip.drumPattern)(Object.keys(clip.drumPattern) as DrumVoice[]).forEach(voice=>{if((clip.drumPattern?.[voice]??[]).includes(step))void triggerDrum(voice,clip.velocity??.85,current.nextStepAt)});if(clip.kind==='Drums'&&clip.drumVoice&&(clip.drumSteps??[]).includes(step))void triggerDrum(clip.drumVoice,clip.velocity??.85,current.nextStepAt);if(clip.kind==='Melody')clip.notes?.forEach((midi,index)=>{if((clip.steps??[])[index]===step)void playInstrumentNote(midi,clip.presetId??'felt-grand',clip.velocity??.76,60/current.bpm/4*.8,{brightness:clip.brightness,release:clip.release},current.nextStepAt)})})
      const uiDelay=Math.max(0,(current.nextStepAt-current.context.currentTime)*1000)
      if(onStep){let uiTimer=0;uiTimer=window.setTimeout(()=>{onStep(step);current.uiTimers=current.uiTimers.filter(id=>id!==uiTimer)},uiDelay);current.uiTimers.push(uiTimer)}
      current.step = (step + 1) % 16
      if(current.step===0)barIndex=(barIndex+1)%16
      current.nextStepAt += 60 / current.bpm / 4
    }
  }
  e.timer = window.setInterval(schedule, 25)
}

export function stopTransport() {
  if (!engine) return
  if (engine.timer !== null) window.clearInterval(engine.timer)
  engine.timer = null
  engine.uiTimers.forEach(id=>window.clearTimeout(id));engine.uiTimers=[]
  if (engine.fileSource) { try { engine.fileSource.stop() } catch { /* source may have ended */ }; engine.fileSource = null }
  engine.clipSources.forEach(source=>{try{source.stop()}catch{/* source may have ended */}});engine.clipSources=[]
}

export async function startMelodyLoop(notes: number[], bpm: number, presetId='felt-grand', controls:{brightness?:number;release?:number;velocity?:number;duration?:number;noteVelocities?:number[];noteGates?:number[]}={}, noteSteps:number[] = []) {
  await resumeAudio()
  stopTransport()
  const e = getEngine()
  const sequence = notes.length ? notes : [60, 64, 67, 64]
  const positions = sequence.map((_,index)=>Math.max(0,Math.min(15,Math.floor(noteSteps[index]??index))))
  const stepMs = (60 / Math.max(40, Math.min(240, bpm)) / 4) * 1000
  const playStep = (step:number) => sequence.forEach((midi,index)=>{if(positions[index]===step){const baseStep=60/Math.max(40,Math.min(240,bpm))/4;const noteVelocity=controls.noteVelocities?.[index]??controls.velocity??.72;const noteDuration=baseStep*(controls.noteGates?.[index]??(controls.duration??.48)/baseStep);void playInstrumentNote(midi,presetId,noteVelocity,noteDuration,controls)}})
  let step = 0
  playStep(step)
  e.timer = window.setInterval(() => { step=(step+1)%16;playStep(step) }, stepMs)
}

export function setMasterVolume(value: number) {
  const e = getEngine()
  const normalized = Math.max(0, Math.min(1, value))
  e.master.gain.setTargetAtTime(normalized, e.context.currentTime, 0.025)
}

export async function playAudioFile(file: File, bus:'samples'|'vocals'='samples') {
  await resumeAudio()
  const e = getEngine()
  const decoded = await e.context.decodeAudioData(await file.arrayBuffer())
  if (e.fileSource) { try { e.fileSource.stop() } catch { /* source may have ended */ } }
  const source = e.context.createBufferSource()
  source.buffer = decoded
  source.connect(getBus(bus));source.connect(e.reverbSend);source.connect(e.delaySend)
  e.fileSource = source
  source.onended = () => { if (e.fileSource === source) e.fileSource = null }
  source.start()
}

export async function renderBeatPatternWav(bpm:number, pattern:Record<DrumVoice,number[]>, swing=0) {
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
  for(const kind of ['Kick','Snare','Hat','OpenHat','Clap','Rim','Perc','Shaker'] as DrumVoice[]) {
    for(const step of (pattern[kind]??[])) {
      const at=step*beatTime+(step%2?beatTime*Math.max(0,Math.min(.7,swing))*.5:0)
      if(kind==='Kick') {
        const osc=offline.createOscillator();const amp=offline.createGain()
        osc.type='sine';osc.frequency.setValueAtTime(145,at);osc.frequency.exponentialRampToValueAtTime(42,at+0.13)
        amp.gain.setValueAtTime(0.82,at);amp.gain.exponentialRampToValueAtTime(0.001,at+0.34)
        osc.connect(amp);amp.connect(output);osc.start(at);osc.stop(at+0.36)
      } else if(kind==='Rim'||kind==='Perc') {
        const osc=offline.createOscillator();const filter=offline.createBiquadFilter();const amp=offline.createGain()
        osc.type=kind==='Rim'?'triangle':'sine';osc.frequency.setValueAtTime(kind==='Rim'?1850:520,at);osc.frequency.exponentialRampToValueAtTime(kind==='Rim'?620:145,at+(kind==='Rim'?.045:.14));filter.type='bandpass';filter.frequency.value=kind==='Rim'?1750:760;filter.Q.value=kind==='Rim'?5:1.4
        const tail=kind==='Rim'?.075:.19;amp.gain.setValueAtTime(kind==='Rim'?.52:.62,at);amp.gain.exponentialRampToValueAtTime(.001,at+tail);osc.connect(filter);filter.connect(amp);amp.connect(output);osc.start(at);osc.stop(at+tail+.02)
      } else {
        const source=offline.createBufferSource();const filter=offline.createBiquadFilter();const amp=offline.createGain()
        source.buffer=noiseBuffer;filter.type=kind==='Clap'?'bandpass':'highpass';filter.frequency.value=kind==='Snare'?900:kind==='Clap'?1450:kind==='Shaker'?7800:6500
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

export async function renderSongWav(bpm:number,pattern:Record<DrumVoice,number[]>,swing:number,melody:{notes:number[];steps:number[];presetId:string;velocity:number;gate:number;brightness:number;release:number;noteVelocities?:number[];noteGates?:number[]},sampleClips:{sampleId:string;bars:number[];volume?:number;pan?:number;muted?:boolean;trimStart?:number;trimEnd?:number}[],effects:{reverb:number;delay:number}={reverb:.24,delay:.16},patternClips?:{bar:number;kind:'Melody'|'Drums';presetId?:string;notes?:number[];steps?:number[];drumVoice?:DrumVoice;drumSteps?:number[];drumPattern?:Record<DrumVoice,number[]>;velocity?:number;brightness?:number;release?:number}[]) {
  const rate=44100
  const safeBpm=Math.max(40,Math.min(240,bpm))
  const stepTime=60/safeBpm/4
  const barTime=stepTime*16
  const duration=barTime*16+3.2
  const offline=new OfflineAudioContext(2,Math.ceil(duration*rate),rate)
  const output=offline.createGain();output.gain.value=.86;output.connect(offline.destination)
  const reverbSend=offline.createGain();reverbSend.gain.value=Math.max(0,Math.min(1,effects.reverb));const convolver=offline.createConvolver();const impulse=offline.createBuffer(2,Math.floor(rate*1.8),rate);for(let channel=0;channel<2;channel++){const data=impulse.getChannelData(channel);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2.8)}convolver.buffer=impulse;const reverbReturn=offline.createGain();reverbReturn.gain.value=.28;reverbSend.connect(convolver);convolver.connect(reverbReturn);reverbReturn.connect(output)
  const delaySend=offline.createGain();delaySend.gain.value=Math.max(0,Math.min(1,effects.delay));const delay=offline.createDelay(1.5);delay.delayTime.value=60/safeBpm*.75;const feedback=offline.createGain();feedback.gain.value=.24;const delayReturn=offline.createGain();delayReturn.gain.value=.3;delaySend.connect(delay);delay.connect(feedback);feedback.connect(delay);delay.connect(delayReturn);delayReturn.connect(output)
  const noiseBuffer=offline.createBuffer(1,Math.ceil(rate*.4),rate)
  const noise=noiseBuffer.getChannelData(0);for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1
  for(let bar=0;bar<16;bar++){
    if(!patternClips?.some(clip=>clip.kind==='Drums'))for(const kind of ['Kick','Snare','Hat','OpenHat','Clap','Rim','Perc','Shaker'] as DrumVoice[]){
      for(const step of (pattern[kind]??[])){
        const at=bar*barTime+step*stepTime+(step%2?stepTime*Math.max(0,Math.min(.7,swing))*.5:0)
        if(kind==='Kick'){
          const osc=offline.createOscillator();const amp=offline.createGain();osc.type='sine';osc.frequency.setValueAtTime(145,at);osc.frequency.exponentialRampToValueAtTime(42,at+.13);amp.gain.setValueAtTime(.82,at);amp.gain.exponentialRampToValueAtTime(.001,at+.34);osc.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);osc.start(at);osc.stop(at+.36)
        }else if(kind==='Rim'||kind==='Perc'){
          const osc=offline.createOscillator();const filter=offline.createBiquadFilter();const amp=offline.createGain();osc.type=kind==='Rim'?'triangle':'sine';osc.frequency.setValueAtTime(kind==='Rim'?1850:520,at);osc.frequency.exponentialRampToValueAtTime(kind==='Rim'?620:145,at+(kind==='Rim'?.045:.14));filter.type='bandpass';filter.frequency.value=kind==='Rim'?1750:760;filter.Q.value=kind==='Rim'?5:1.4;const tail=kind==='Rim'?.075:.19;amp.gain.setValueAtTime(kind==='Rim'?.52:.62,at);amp.gain.exponentialRampToValueAtTime(.001,at+tail);osc.connect(filter);filter.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);osc.start(at);osc.stop(at+tail+.02)
        }else{
          const source=offline.createBufferSource();const filter=offline.createBiquadFilter();const amp=offline.createGain();source.buffer=noiseBuffer;filter.type=kind==='Clap'?'bandpass':'highpass';filter.frequency.value=kind==='Snare'?900:kind==='Clap'?1450:kind==='Shaker'?7800:6500;const length=kind==='Snare'?.2:kind==='OpenHat'?.34:kind==='Clap'?.22:kind==='Shaker'?.13:.06;amp.gain.setValueAtTime(kind==='Snare'?.42:kind==='Clap'?.38:kind==='Shaker'?.18:.22,at);amp.gain.exponentialRampToValueAtTime(.001,at+length);source.connect(filter);filter.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);source.start(at);source.stop(at+length+.01)
        }
      }
    }
    if(!patternClips?.some(clip=>clip.kind==='Melody'))melody.notes.forEach((midi,index)=>{
      const step=Math.max(0,Math.min(15,Math.floor(melody.steps[index]??index)))
      const at=bar*barTime+step*stepTime+(step%2?stepTime*Math.max(0,Math.min(.7,swing))*.5:0)
      const noteGate=melody.noteGates?.[index]??melody.gate;const noteVelocity=melody.noteVelocities?.[index]??melody.velocity;const noteDuration=Math.max(.025,Math.min(3,stepTime*Math.max(.08,Math.min(1.5,noteGate))))
      const sample=melody.presetId.startsWith('sample:')?loadedInstrumentSamples.get(melody.presetId.slice(7)):undefined
      if(sample){
        const source=offline.createBufferSource();const amp=offline.createGain();source.buffer=sample;source.playbackRate.value=Math.pow(2,(midi-60)/12);amp.gain.value=Math.max(.01,Math.min(1,noteVelocity))*.24;source.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);source.start(at);source.stop(Math.min(duration,at+noteDuration+1))
      }else{
        const preset=INSTRUMENT_PRESETS.find(item=>item.id===melody.presetId)??INSTRUMENT_PRESETS[0]
        const osc=offline.createOscillator();const filter=offline.createBiquadFilter();const amp=offline.createGain();const frequency=440*Math.pow(2,(midi-69)/12);const peak=Math.max(.015,Math.min(1,noteVelocity))*.22
        osc.type=preset.wave;osc.frequency.setValueAtTime(frequency,at);filter.type='lowpass';filter.frequency.value=preset.cutoff*(.35+Math.max(0,Math.min(1,melody.brightness))*1.45);filter.Q.value=preset.resonance
        amp.gain.setValueAtTime(.0001,at);amp.gain.linearRampToValueAtTime(peak,at+preset.attack);amp.gain.linearRampToValueAtTime(Math.max(.0001,peak*preset.sustain),at+preset.attack+preset.decay);amp.gain.setTargetAtTime(.0001,at+Math.max(noteDuration,preset.attack+preset.decay),Math.max(.025,melody.release/4))
        osc.connect(filter);filter.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);osc.start(at);osc.stop(Math.min(duration,at+noteDuration+melody.release*2))
        if(preset.fmDepth){const mod=offline.createOscillator();const modGain=offline.createGain();mod.type='sine';mod.frequency.value=frequency*(preset.fmRatio??2);modGain.gain.setValueAtTime(preset.fmDepth,at);modGain.gain.exponentialRampToValueAtTime(.1,at+Math.max(.08,noteDuration));mod.connect(modGain);modGain.connect(osc.frequency);mod.start(at);mod.stop(Math.min(duration,at+noteDuration+melody.release*2))}
        if(preset.unison){for(let voiceIndex=0;voiceIndex<preset.unison;voiceIndex++){const layer=offline.createOscillator();const layerGain=offline.createGain();const pan=offline.createStereoPanner();layer.type=preset.wave;layer.frequency.setValueAtTime(frequency,at);layer.detune.value=(voiceIndex-(preset.unison-1)/2)*(preset.detune??9);layerGain.gain.value=.24;pan.pan.value=(voiceIndex-(preset.unison-1)/2)*2*(preset.stereo??.5);layer.connect(layerGain);layerGain.connect(pan);pan.connect(filter);layer.start(at);layer.stop(Math.min(duration,at+noteDuration+melody.release*2))}}
        if(preset.noise){const noiseLength=Math.max(128,Math.floor(rate*.055));const noiseBuffer=offline.createBuffer(1,noiseLength,rate);const noiseData=noiseBuffer.getChannelData(0);for(let i=0;i<noiseLength;i++)noiseData[i]=(Math.random()*2-1)*(1-i/noiseLength);const noiseSource=offline.createBufferSource();const noiseGain=offline.createGain();noiseSource.buffer=noiseBuffer;noiseGain.gain.setValueAtTime(peak*preset.noise,at);noiseGain.gain.exponentialRampToValueAtTime(.0001,at+.05);noiseSource.connect(noiseGain);noiseGain.connect(filter);noiseSource.start(at)}
      }
    })
  }
  const schedulePatternDrum=(kind:DrumVoice,at:number)=>{
    if(kind==='Kick'){const osc=offline.createOscillator();const amp=offline.createGain();osc.type='sine';osc.frequency.setValueAtTime(145,at);osc.frequency.exponentialRampToValueAtTime(42,at+.13);amp.gain.setValueAtTime(.72,at);amp.gain.exponentialRampToValueAtTime(.001,at+.3);osc.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);osc.start(at);osc.stop(at+.32);return}
    if(kind==='Rim'||kind==='Perc'){const osc=offline.createOscillator();const filter=offline.createBiquadFilter();const amp=offline.createGain();osc.type=kind==='Rim'?'triangle':'sine';osc.frequency.setValueAtTime(kind==='Rim'?1700:500,at);osc.frequency.exponentialRampToValueAtTime(600,at+.08);filter.type='bandpass';filter.frequency.value=kind==='Rim'?1700:750;filter.Q.value=2;amp.gain.setValueAtTime(.42,at);amp.gain.exponentialRampToValueAtTime(.001,at+.14);osc.connect(filter);filter.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);osc.start(at);osc.stop(at+.16);return}
    const source=offline.createBufferSource();const filter=offline.createBiquadFilter();const amp=offline.createGain();source.buffer=noiseBuffer;filter.type=kind==='Clap'?'bandpass':'highpass';filter.frequency.value=kind==='Snare'?1000:kind==='Clap'?1500:kind==='Shaker'?7800:6500;const length=kind==='Snare'?.18:kind==='OpenHat'?.3:kind==='Clap'?.2:kind==='Shaker'?.12:.055;amp.gain.setValueAtTime(kind==='Snare'?.38:kind==='Clap'?.34:.2,at);amp.gain.exponentialRampToValueAtTime(.001,at+length);source.connect(filter);filter.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);source.start(at);source.stop(at+length+.01)
  }
  patternClips?.forEach(clip=>{
    if(clip.bar<0||clip.bar>=16)return
    if(clip.kind==='Drums'){
      const voices:Partial<Record<DrumVoice,number[]>>=clip.drumPattern??(clip.drumVoice?{[clip.drumVoice]:clip.drumSteps??[]}:{})
      ;(Object.keys(voices) as DrumVoice[]).forEach(kind=>(voices[kind]??[]).forEach(step=>schedulePatternDrum(kind,clip.bar*barTime+step*stepTime)))
    }else{
      const preset=INSTRUMENT_PRESETS.find(item=>item.id===clip.presetId)??INSTRUMENT_PRESETS[0]
      clip.notes?.forEach((midi,index)=>{
        const at=clip.bar*barTime+(clip.steps?.[index]??0)*stepTime
        const sample=clip.presetId?.startsWith('sample:')?loadedInstrumentSamples.get(clip.presetId.slice(7)):undefined
        if(sample){const source=offline.createBufferSource();const amp=offline.createGain();source.buffer=sample;source.playbackRate.value=Math.pow(2,(midi-60)/12);amp.gain.value=(clip.velocity??.76)*.22;source.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);source.start(at);source.stop(Math.min(duration,at+1))}
        else{const osc=offline.createOscillator();const filter=offline.createBiquadFilter();const amp=offline.createGain();const frequency=440*Math.pow(2,(midi-69)/12);osc.type=preset.wave;osc.frequency.setValueAtTime(frequency,at);filter.type='lowpass';filter.frequency.value=preset.cutoff*(.35+(clip.brightness??.55)*1.45);filter.Q.value=preset.resonance;amp.gain.setValueAtTime(.0001,at);amp.gain.linearRampToValueAtTime((clip.velocity??.76)*.2,at+preset.attack);amp.gain.setTargetAtTime(.0001,at+Math.max(.12,preset.attack+preset.decay),Math.max(.025,(clip.release??.55)/4));osc.connect(filter);filter.connect(amp);amp.connect(output);amp.connect(reverbSend);amp.connect(delaySend);osc.start(at);osc.stop(Math.min(duration,at+1.5))}
      })
    }
  })
  sampleClips.forEach(clip=>{const buffer=loadedInstrumentSamples.get(clip.sampleId);if(!buffer||clip.muted)return;clip.bars.forEach(bar=>{if(bar<0||bar>=16)return;const source=offline.createBufferSource();const gain=offline.createGain();const pan=offline.createStereoPanner();source.buffer=buffer;gain.gain.value=Math.max(0,Math.min(1.5,clip.volume??1));pan.pan.value=Math.max(-1,Math.min(1,clip.pan??0));source.connect(gain);gain.connect(pan);pan.connect(output);gain.connect(reverbSend);gain.connect(delaySend);const at=bar*barTime;const trimStart=Math.max(0,Math.min(.95,clip.trimStart??0));const trimEnd=Math.max(trimStart+.01,Math.min(1,clip.trimEnd??1));const offset=buffer.duration*trimStart;const clipDuration=Math.max(.01,buffer.duration*(trimEnd-trimStart));source.start(at,offset,clipDuration)})})
  const rendered=await offline.startRendering()
  const channels=rendered.numberOfChannels,frames=rendered.length,bytes=2,size=frames*channels*bytes
  const array=new ArrayBuffer(44+size),view=new DataView(array)
  const write=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i))}
  write(0,'RIFF');view.setUint32(4,36+size,true);write(8,'WAVE');write(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,rate,true);view.setUint32(28,rate*channels*bytes,true);view.setUint16(32,channels*bytes,true);view.setUint16(34,16,true);write(36,'data');view.setUint32(40,size,true)
  const data=Array.from({length:channels},(_,channel)=>rendered.getChannelData(channel));let offset=44
  for(let frame=0;frame<frames;frame++)for(let channel=0;channel<channels;channel++){const sample=Math.max(-1,Math.min(1,data[channel][frame]));view.setInt16(offset,sample<0?sample*32768:sample*32767,true);offset+=2}
  return new Blob([array],{type:'audio/wav'})
}

export type InstrumentFamily = 'Piano' | 'Guitar' | 'Keys' | 'Strings' | 'Pad' | 'Pluck' | 'Bass' | 'Lead'
export type InstrumentPreset = {
  id: string
  name: string
  family: InstrumentFamily
  character: string
  wave: OscillatorType
  attack: number
  decay: number
  sustain: number
  release: number
  cutoff: number
  resonance: number
  detune?: number
  sub?: number
  pluck?: boolean
  bell?: boolean
  glide?: boolean
  fmDepth?: number
  fmRatio?: number
  noise?: number
  unison?: number
  stereo?: number
}
export const INSTRUMENT_PRESETS: InstrumentPreset[] = [
  {id:'felt-grand',name:'Felt Grand',family:'Piano',character:'Soft, intimate hammer tone',wave:'triangle',attack:.004,decay:.8,sustain:.12,release:.65,cutoff:5200,resonance:.7,pluck:true},
  {id:'upright-warm',name:'Warm Upright',family:'Piano',character:'Close, woody and imperfect',wave:'triangle',attack:.006,decay:.65,sustain:.16,release:.5,cutoff:3000,resonance:1,pluck:true},
  {id:'dream-keys',name:'Dream Keys',family:'Keys',character:'Rounded electric-key softness',wave:'sine',attack:.012,decay:1.1,sustain:.22,release:.8,cutoff:2400,resonance:1.5,bell:true},
  {id:'tape-rhodes',name:'Tape Rhodes',family:'Keys',character:'Warm, mellow electric piano',wave:'sine',attack:.008,decay:.7,sustain:.28,release:.55,cutoff:3600,resonance:1.2,bell:true},
  {id:'music-box',name:'Music Box',family:'Pluck',character:'Fragile, haunting high notes',wave:'sine',attack:.002,decay:1.5,sustain:.01,release:.7,cutoff:8500,resonance:2,bell:true},
  {id:'glass-pluck',name:'Glass Pluck',family:'Pluck',character:'Bright, icy melodic pluck',wave:'triangle',attack:.002,decay:.45,sustain:.02,release:.3,cutoff:7000,resonance:1.4,pluck:true,bell:true},
  {id:'nylon-guitar',name:'Nylon Guitar',family:'Guitar',character:'Gentle rounded finger-pluck emulation',wave:'triangle',attack:.002,decay:.75,sustain:.035,release:.42,cutoff:2600,resonance:1.4,pluck:true},
  {id:'steel-guitar',name:'Steel String',family:'Guitar',character:'Bright acoustic-style pluck emulation',wave:'sawtooth',attack:.001,decay:.52,sustain:.025,release:.35,cutoff:4800,resonance:1.8,pluck:true},
  {id:'muted-guitar',name:'Muted Electric',family:'Guitar',character:'Soft muted guitar-like attack',wave:'triangle',attack:.001,decay:.28,sustain:.015,release:.2,cutoff:1800,resonance:2,pluck:true},
  {id:'clean-electric',name:'Clean Electric',family:'Guitar',character:'Sustained clean electric tone',wave:'sine',attack:.012,decay:.3,sustain:.48,release:.35,cutoff:4200,resonance:1,detune:5},
  {id:'cinematic-strings',name:'Cinematic Strings',family:'Strings',character:'Wide, slow emotional sustain',wave:'sawtooth',attack:.65,decay:.7,sustain:.72,release:1.1,cutoff:2600,resonance:1,detune:8},
  {id:'solo-violin',name:'Solo Violin',family:'Strings',character:'Expressive bowed-style synth',wave:'sawtooth',attack:.22,decay:.35,sustain:.75,release:.55,cutoff:4200,resonance:1.5,detune:4},
  {id:'angel-pad',name:'Angel Pad',family:'Pad',character:'Airy, floating background layer',wave:'sine',attack:1.1,decay:1.5,sustain:.8,release:2.4,cutoff:2200,resonance:1,detune:12},
  {id:'midnight-pad',name:'Midnight Pad',family:'Pad',character:'Dark, wide and atmospheric',wave:'triangle',attack:.8,decay:1.2,sustain:.7,release:2,cutoff:1100,resonance:2,detune:16},
  {id:'dark-808',name:'Dark 808',family:'Bass',character:'Deep sine sub with pitch drop',wave:'sine',attack:.002,decay:.25,sustain:.8,release:.16,cutoff:180,resonance:1,sub:1,glide:true},
  {id:'saturated-808',name:'Saturated 808',family:'Bass',character:'Harmonic-rich trap bass',wave:'sawtooth',attack:.002,decay:.35,sustain:.72,release:.2,cutoff:420,resonance:2,sub:.65,glide:true},
  {id:'sad-lead',name:'Sad Lead',family:'Lead',character:'Expressive, vocal-like melody tone',wave:'triangle',attack:.025,decay:.3,sustain:.62,release:.32,cutoff:3000,resonance:1.5,detune:3},
  {id:'hollow-lead',name:'Hollow Lead',family:'Lead',character:'Dark, rounded melodic lead',wave:'square',attack:.018,decay:.25,sustain:.58,release:.3,cutoff:1400,resonance:2},
  {id:'cassette-wurli',name:'Cassette Wurli',family:'Keys',character:'Worn electric keys with soft tape grit',wave:'sine',attack:.006,decay:.85,sustain:.2,release:.62,cutoff:3100,resonance:1.1,bell:true,fmDepth:34,fmRatio:2.01,noise:.08},
  {id:'celestial-dust',name:'Celestial Dust',family:'Pad',character:'Shimmering upper harmonics over a slow cloud',wave:'sine',attack:1.35,decay:1.8,sustain:.72,release:2.5,cutoff:5200,resonance:.8,detune:9,fmDepth:12,fmRatio:3.5,unison:2,stereo:.55},
  {id:'reverse-choir',name:'Reverse Choir',family:'Pad',character:'Breathing vocal-like swell for emotional transitions',wave:'triangle',attack:1.8,decay:.7,sustain:.76,release:2.2,cutoff:1900,resonance:1.3,detune:7,unison:2,stereo:.65},
  {id:'granite-bell',name:'Granite Bell',family:'Pluck',character:'Low, mineral bell with a hollow metallic tail',wave:'sine',attack:.001,decay:1.4,sustain:.015,release:.9,cutoff:6800,resonance:2.5,bell:true,fmDepth:110,fmRatio:2.73},
  {id:'liquid-glass',name:'Liquid Glass',family:'Pluck',character:'Fluid FM droplets with a soft transient',wave:'sine',attack:.002,decay:.72,sustain:.025,release:.65,cutoff:7800,resonance:1.8,bell:true,fmDepth:190,fmRatio:1.414},
  {id:'bitcrush-dream',name:'Bitcrush Dream',family:'Lead',character:'Lo-fi digital chime with unstable edges',wave:'square',attack:.003,decay:.42,sustain:.18,release:.3,cutoff:2200,resonance:2.4,fmDepth:48,fmRatio:3.01},
  {id:'hazy-mallet',name:'Hazy Mallet',family:'Pluck',character:'Rounded mallet strike softened by a long haze',wave:'triangle',attack:.002,decay:1.05,sustain:.04,release:.8,cutoff:4200,resonance:1.1,bell:true,fmDepth:58,fmRatio:2.4},
  {id:'chorus-guitar',name:'Chorus Guitar',family:'Guitar',character:'Wide electric shimmer for floating chord beds',wave:'triangle',attack:.012,decay:.55,sustain:.36,release:.75,cutoff:4600,resonance:1.1,detune:13,unison:2,stereo:.8,noise:.035},
  {id:'dream-nylon',name:'Dream Nylon',family:'Guitar',character:'Airy fingerstyle pluck with a woody attack',wave:'triangle',attack:.002,decay:.92,sustain:.025,release:.5,cutoff:3400,resonance:1.6,pluck:true,noise:.16},
  {id:'shimmer-steel',name:'Shimmer Steel',family:'Guitar',character:'Bright, ringing string-like harmonics',wave:'sawtooth',attack:.002,decay:.82,sustain:.08,release:.7,cutoff:6500,resonance:1.5,pluck:true,bell:true,detune:4},
  {id:'sub-zero',name:'Sub Zero',family:'Bass',character:'Clean deep sub with a tight controlled drop',wave:'sine',attack:.001,decay:.32,sustain:.76,release:.18,cutoff:150,resonance:.8,sub:.8,glide:true},
  {id:'rubber-808',name:'Rubber 808',family:'Bass',character:'Bouncy saturated bass with a rubbery pitch bend',wave:'triangle',attack:.001,decay:.4,sustain:.68,release:.2,cutoff:560,resonance:3,sub:.55,glide:true,fmDepth:18,fmRatio:2},
  {id:'velvet-reese',name:'Velvet Reese',family:'Bass',character:'Wide detuned bass for darker hooks',wave:'sawtooth',attack:.012,decay:.32,sustain:.66,release:.34,cutoff:760,resonance:2,detune:19,sub:.38,unison:2,stereo:.72},
  {id:'vocalise',name:'Vocalise',family:'Lead',character:'Soft formant-like vowel lead for toplines',wave:'sawtooth',attack:.045,decay:.28,sustain:.62,release:.48,cutoff:1250,resonance:8,detune:4},
  {id:'tape-whistle',name:'Tape Whistle',family:'Lead',character:'Breathy high melody with a gentle unstable shimmer',wave:'sine',attack:.035,decay:.4,sustain:.58,release:.42,cutoff:5200,resonance:.8,detune:7,noise:.12},
  {id:'haunt-piano',name:'Haunt Piano',family:'Piano',character:'Dark felt piano with inharmonic bell overtones',wave:'triangle',attack:.004,decay:1.05,sustain:.08,release:.95,cutoff:2500,resonance:1.4,pluck:true,bell:true,fmDepth:22,fmRatio:2.76},
  {id:'dusty-upright',name:'Dusty Upright',family:'Piano',character:'Muted upright character with a dusty key attack',wave:'triangle',attack:.007,decay:.7,sustain:.13,release:.48,cutoff:1850,resonance:1.2,pluck:true,noise:.22},
  {id:'frosted-strings',name:'Frosted Strings',family:'Strings',character:'Glass-edged string ensemble with slow bloom',wave:'sawtooth',attack:.48,decay:.65,sustain:.7,release:1.6,cutoff:3600,resonance:1.4,detune:17,unison:2,stereo:.8},
  {id:'cinema-horn',name:'Cinema Horn',family:'Strings',character:'Warm brass-like cinematic swell',wave:'sawtooth',attack:.18,decay:.45,sustain:.68,release:.85,cutoff:1050,resonance:2.2,detune:5,sub:.18},
  {id:'opal-choir',name:'Opal Choir',family:'Pad',character:'Soft luminous choir haze with a wide stereo bloom',wave:'sine',attack:1.25,decay:1.2,sustain:.78,release:2.4,cutoff:2800,resonance:1.2,detune:11,unison:3,stereo:.82,fmDepth:9,fmRatio:2.5},
  {id:'ghost-harmonics',name:'Ghost Harmonics',family:'Guitar',character:'Glass-like electric harmonics with a distant shimmer',wave:'sine',attack:.003,decay:1.15,sustain:.045,release:1.1,cutoff:7600,resonance:1.6,bell:true,fmDepth:72,fmRatio:3.01,unison:2,stereo:.72},
  {id:'sundown-mallet',name:'Sundown Mallet',family:'Pluck',character:'Warm wooden mallet with a rounded bell tail',wave:'triangle',attack:.002,decay:1.3,sustain:.025,release:.85,cutoff:3400,resonance:1.3,bell:true,fmDepth:42,fmRatio:2.4},
  {id:'phantom-808',name:'Phantom 808',family:'Bass',character:'Breathing sub bass with a soft harmonic edge',wave:'sine',attack:.001,decay:.5,sustain:.8,release:.24,cutoff:240,resonance:1.8,sub:.72,glide:true,fmDepth:12,fmRatio:2},
  {id:'cloud-vox',name:'Cloud Vox',family:'Lead',character:'Rounded airy vowel lead for floating toplines',wave:'triangle',attack:.11,decay:.42,sustain:.55,release:.72,cutoff:1750,resonance:6.5,detune:6,unison:2,stereo:.38}
]

export function unregisterInstrumentSample(id:string) { loadedInstrumentSamples.delete(id) }
function scheduleSampleClip(id:string,when:number,volume=1,pan=0,muted=false,trimStart=0,trimEnd=1){const buffer=loadedInstrumentSamples.get(id);if(!buffer||muted)return;const e=getEngine();const source=e.context.createBufferSource();const gain=e.context.createGain();const panner=e.context.createStereoPanner();source.buffer=buffer;gain.gain.value=Math.max(0,Math.min(1.5,volume));panner.pan.value=Math.max(-1,Math.min(1,pan));source.connect(gain);gain.connect(panner);panner.connect(getBus('samples'));gain.connect(e.reverbSend);gain.connect(e.delaySend);const start=Math.max(0,Math.min(.95,trimStart));const end=Math.max(start+.01,Math.min(1,trimEnd));source.start(Math.max(e.context.currentTime,when),buffer.duration*start,Math.max(.01,buffer.duration*(end-start)));e.clipSources.push(source);source.onended=()=>{e.clipSources=e.clipSources.filter(item=>item!==source)}}

export async function registerInstrumentSample(id:string, blob:Blob) {
  const e=getEngine()
  const decoded=await e.context.decodeAudioData(await blob.arrayBuffer())
  loadedInstrumentSamples.set(id,decoded)
}

export async function playInstrumentNote(midi:number, presetId='felt-grand', velocity=.72, duration=.48, controls:{brightness?:number;release?:number}={}, scheduledAt?:number) {
  await resumeAudio()
  const e=getEngine()
  const sampled=loadedInstrumentSamples.get(presetId.startsWith('sample:')?presetId.slice(7):presetId)
  const now=Math.max(e.context.currentTime,scheduledAt??e.context.currentTime)
  if(sampled){
    const source=e.context.createBufferSource();const amp=e.context.createGain()
    source.buffer=sampled;source.playbackRate.value=Math.pow(2,(midi-60)/12)
    const level=Math.max(.01,Math.min(1,velocity))*.24
    const release=Math.max(.05,Math.min(2.5,controls.release??.35))
    amp.gain.setValueAtTime(.0001,now);amp.gain.linearRampToValueAtTime(level,now+.008)
    amp.gain.setTargetAtTime(.0001,now+Math.max(.04,duration),release/4)
    source.connect(amp);amp.connect(getBus('instruments'));amp.connect(e.reverbSend)
    source.start(now);source.stop(now+Math.max(.05,duration)+release*2)
    return
  }
  const preset=INSTRUMENT_PRESETS.find(item=>item.id===presetId) ?? INSTRUMENT_PRESETS[0]
  const frequency=440*Math.pow(2,(midi-69)/12)
  const amp=e.context.createGain()
  const filter=e.context.createBiquadFilter()
  filter.type='lowpass'
  const brightness=Math.max(0,Math.min(1,controls.brightness??.55))
  const release=Math.max(.05,Math.min(2.5,controls.release??preset.release))
  filter.frequency.setValueAtTime(preset.cutoff*(.35+brightness*1.45),now)
  filter.Q.value=preset.resonance
  const peak=Math.max(.015,Math.min(1,velocity))*.22
  amp.gain.setValueAtTime(.0001,now)
  amp.gain.linearRampToValueAtTime(peak,now+preset.attack)
  amp.gain.linearRampToValueAtTime(Math.max(.0001,peak*preset.sustain),now+preset.attack+preset.decay)
  amp.gain.setTargetAtTime(.0001,now+Math.max(duration,preset.attack+preset.decay),Math.max(.025,release/4))
  filter.connect(amp);amp.connect(getBus('instruments'))
  if(preset.family==='Pad'||preset.family==='Strings'||preset.family==='Guitar'||preset.family==='Piano') amp.connect(e.reverbSend)
  if(preset.family==='Pluck'||preset.family==='Lead'||preset.family==='Keys') amp.connect(e.delaySend)
  const osc=e.context.createOscillator()
  osc.type=preset.wave
  osc.frequency.setValueAtTime(frequency,now)
  if(preset.glide) osc.frequency.exponentialRampToValueAtTime(frequency*.72,now+.16)
  osc.detune.value=preset.detune ?? 0
  osc.connect(filter);osc.start(now);osc.stop(now+Math.max(duration,preset.attack+preset.decay)+release*2)
  if(preset.fmDepth){const mod=e.context.createOscillator();const modGain=e.context.createGain();mod.type='sine';mod.frequency.value=frequency*(preset.fmRatio??2);modGain.gain.setValueAtTime(preset.fmDepth,now);modGain.gain.exponentialRampToValueAtTime(.1,now+Math.max(.08,duration));mod.connect(modGain);modGain.connect(osc.frequency);mod.start(now);mod.stop(now+Math.max(duration,preset.attack+preset.decay)+release*2)}
  if(preset.unison){for(let voiceIndex=0;voiceIndex<preset.unison;voiceIndex++){const layer=e.context.createOscillator();const layerGain=e.context.createGain();const pan=e.context.createStereoPanner();layer.type=preset.wave;layer.frequency.setValueAtTime(frequency,now);layer.detune.value=(voiceIndex-(preset.unison-1)/2)*(preset.detune??9);layerGain.gain.value=.24;pan.pan.value=(voiceIndex-(preset.unison-1)/2)*2*(preset.stereo??.5);layer.connect(layerGain);layerGain.connect(pan);pan.connect(filter);layer.start(now);layer.stop(now+Math.max(duration,preset.attack+preset.decay)+release*2)}}
  if(preset.noise){const noiseLength=Math.max(128,Math.floor(e.context.sampleRate*.055));const noiseBuffer=e.context.createBuffer(1,noiseLength,e.context.sampleRate);const noiseData=noiseBuffer.getChannelData(0);for(let i=0;i<noiseLength;i++)noiseData[i]=(Math.random()*2-1)*(1-i/noiseLength);const noiseSource=e.context.createBufferSource();const noiseGain=e.context.createGain();noiseSource.buffer=noiseBuffer;noiseGain.gain.setValueAtTime(peak*preset.noise,now);noiseGain.gain.exponentialRampToValueAtTime(.0001,now+.05);noiseSource.connect(noiseGain);noiseGain.connect(filter);noiseSource.start(now)}
  if(preset.bell) {
    const overtone=e.context.createOscillator()
    const bellAmp=e.context.createGain()
    overtone.type='sine';overtone.frequency.value=frequency*2.01
    bellAmp.gain.setValueAtTime(peak*.28,now);bellAmp.gain.exponentialRampToValueAtTime(.0001,now+Math.min(1.8,duration+preset.release))
    overtone.connect(bellAmp);bellAmp.connect(filter);overtone.start(now);overtone.stop(now+Math.min(2,duration+preset.release+.1))
  }
  if(preset.sub) {
    const sub=e.context.createOscillator();const subAmp=e.context.createGain()
    sub.type='sine';sub.frequency.value=frequency/2
    subAmp.gain.setValueAtTime(peak*preset.sub,now);subAmp.gain.exponentialRampToValueAtTime(.0001,now+duration+preset.release)
    sub.connect(subAmp);subAmp.connect(getBus('instruments'));sub.start(now);sub.stop(now+duration+preset.release+.05)
  }
  if(preset.pluck) {
    const noiseLength=Math.max(128,Math.floor(e.context.sampleRate*.025))
    const buffer=e.context.createBuffer(1,noiseLength,e.context.sampleRate)
    const data=buffer.getChannelData(0)
    for(let i=0;i<noiseLength;i++)data[i]=(Math.random()*2-1)*(1-i/noiseLength)
    const source=e.context.createBufferSource();const transient=e.context.createGain()
    source.buffer=buffer;transient.gain.setValueAtTime(peak*.22,now);transient.gain.exponentialRampToValueAtTime(.0001,now+.035)
    source.connect(transient);transient.connect(filter);source.start(now)
  }
}
