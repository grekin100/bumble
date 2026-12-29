import { useEffect, useMemo, useRef, useState } from 'react'
import { startBeatTransport, startMelodyLoop, stopTransport, triggerDrum, playAudioFile, renderBeatPatternWav, renderSongWav, setMasterVolume, setMixerChannel, setEffectSends, setTempoDelay, INSTRUMENT_PRESETS, playInstrumentNote, registerInstrumentSample, unregisterInstrumentSample, type DrumVoice } from './audio/engine'
import { listSamples, saveSample, removeSample, type StoredSample } from './audio/sampleLibrary'
import {
  AudioLines, AudioWaveform, ChevronDown, ChevronLeft, ChevronRight, CircleHelp,
  Command, Disc3, Drum, FileAudio, Headphones, Library, ListMusic,
  Mic2, MoreHorizontal, Music2, Search, Settings2, SlidersHorizontal,
  Sparkles, Square, WandSparkles, Waves, X
} from 'lucide-react'

type Workspace = 'Studio' | 'Arrange' | 'Sounds' | 'Instruments' | 'Pattern Library' | 'Piano Roll' | 'Beat Maker' | 'Record' | 'Mixer' | 'Master'
type IconType = typeof AudioLines
type PatternClip = {id:string;name:string;bar:number;kind:'Melody'|'Drums';presetId?:string;notes?:number[];steps?:number[];drumVoice?:DrumVoice;drumSteps?:number[];drumPattern?:Record<DrumVoice,number[]>;velocity?:number;brightness?:number;release?:number}

const nav: { label: Workspace; icon: IconType; group: string }[] = [
  { label: 'Studio', icon: AudioWaveform, group: 'CREATE' },
  { label: 'Arrange', icon: ListMusic, group: 'CREATE' },
  { label: 'Sounds', icon: Library, group: 'CREATE' },
  { label: 'Instruments', icon: Music2, group: 'CREATE' },
  { label: 'Pattern Library', icon: Sparkles, group: 'CREATE' },
  { label: 'Piano Roll', icon: Music2, group: 'EDIT' },
  { label: 'Beat Maker', icon: Drum, group: 'EDIT' },
  { label: 'Record', icon: Mic2, group: 'PRODUCE' },
  { label: 'Mixer', icon: SlidersHorizontal, group: 'PRODUCE' },
  { label: 'Master', icon: Headphones, group: 'PRODUCE' },
]

const tracks = [
  { name: 'Midnight guitar', kind: 'AUDIO', color: 'lilac', clips: [0, 1, 3, 4, 6] },
  { name: 'Soft keys', kind: 'INSTRUMENT', color: 'cyan', clips: [0, 1, 2, 4, 5] },
  { name: '808 foundation', kind: 'BASS', color: 'orange', clips: [1, 2, 3, 5, 6, 7] },
  { name: 'Trap drums', kind: 'DRUMS', color: 'green', clips: [0, 1, 2, 3, 4, 5, 6, 7] },
]

const sounds = [
  { name: 'Velvet Guitar', category: 'GUITAR', detail: 'Warm plucks · intimate', color: 'lilac' },
  { name: 'Afterglow Keys', category: 'KEYS', detail: 'Soft felt piano · mellow', color: 'cyan' },
  { name: 'Nightfall 808', category: 'BASS', detail: 'Deep sub · glide-ready', color: 'orange' },
  { name: 'Halo Strings', category: 'STRINGS', detail: 'Wide cinematic layers', color: 'green' },
  { name: 'Cloud Nine', category: 'PADS', detail: 'Airy texture · slow attack', color: 'blue' },
  { name: 'Glass Bells', category: 'PLUCKS', detail: 'Bright, haunting tones', color: 'pink' },
  { name: 'Dusty Breaks', category: 'DRUMS', detail: 'Tight punch · textured hats', color: 'orange' },
]


function useLocalState<T>(key:string, initial:T) {
  const [value,setValue] = useState<T>(() => {
    try { const stored=localStorage.getItem(key); return stored ? JSON.parse(stored) as T : initial } catch { return initial }
  })
  useEffect(() => { try { localStorage.setItem(key,JSON.stringify(value)) } catch { /* storage may be unavailable */ } },[key,value])
  useEffect(() => { const sync=()=>{try{const stored=localStorage.getItem(key);if(stored!==null)setValue(JSON.parse(stored) as T)}catch{/* ignore invalid imported state */}};window.addEventListener('bumble:sync-local-state',sync);return()=>window.removeEventListener('bumble:sync-local-state',sync)},[key])
  return [value,setValue] as const
}

function Brand() {
  return <div className="brand-lockup">
    <div className="brand-mark"><AudioWaveform size={21} strokeWidth={2.5} /></div>
    <div><div className="brand-name">BUMBLE<span>®</span></div><div className="brand-caption">MUSIC WORKSTATION</div></div>
  </div>
}

function App() {
  const [workspace, setWorkspace] = useState<Workspace>('Studio')
  const [mood, setMood] = useState(() => { try { return localStorage.getItem('bumble:mood') || 'Heartfelt' } catch { return 'Heartfelt' } })
  const [tempo, setTempo] = useState(() => { try { return Number(localStorage.getItem('bumble:tempo')) || 120 } catch { return 120 } })
  const [projectName, setProjectName] = useState(() => { try { return localStorage.getItem('bumble:projectName') || 'Untitled session' } catch { return 'Untitled session' } })
  const [editingName, setEditingName] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedSound, setSelectedSound] = useState('Velvet Guitar')
  const [selectedInstrument,setSelectedInstrument] = useLocalState('bumble:selectedInstrument','felt-grand')
  const [instrumentBrightness,setInstrumentBrightness] = useLocalState('bumble:instrumentBrightness',.55)
  const [instrumentRelease,setInstrumentRelease] = useLocalState('bumble:instrumentRelease',.55)
  const [pianoVelocity,setPianoVelocity] = useLocalState('bumble:pianoVelocity',.76)
  const [pianoGate,setPianoGate] = useLocalState('bumble:pianoGate',.48)
  const [soundCategory, setSoundCategory] = useState('All sounds')
  const [notice, setNotice] = useState('Choose an instrument and play a sound')
  const [showNotice, setShowNotice] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)
  const [transportStep,setTransportStep] = useState(-1)
  const [masterVolume, setMasterVolumeState] = useState(() => { try { return Number(localStorage.getItem('bumble:masterVolume')) || 0.72 } catch { return 0.72 } })
  const [drumPattern,setDrumPattern] = useLocalState<Record<DrumVoice,number[]>>('bumble:drumPattern',{Kick:[0,8],Snare:[4,12],Hat:[0,2,4,6,8,10,12,14],OpenHat:[7,15],Clap:[4,12],Rim:[],Perc:[3,11],Shaker:[2,6,10,14]})
  const [drumSwing,setDrumSwing] = useLocalState('bumble:drumSwing',0)
  const [patternClips,setPatternClips] = useLocalState<PatternClip[]>('bumble:patternClips',[])
  const [mixerChannels,setMixerChannels] = useLocalState<Record<string,{volume:number;pan:number;muted:boolean}>>('bumble:mixerChannels',{drums:{volume:1,pan:0,muted:false},instruments:{volume:1,pan:0,muted:false},samples:{volume:1,pan:0,muted:false},vocals:{volume:1,pan:0,muted:false}})
  const [effectSends,setEffectSendsState] = useLocalState('bumble:effectSends',{reverb:.24,delay:.16})

  useEffect(() => { try { localStorage.setItem('bumble:mood', mood); localStorage.setItem('bumble:tempo', String(tempo)); localStorage.setItem('bumble:projectName', projectName); localStorage.setItem('bumble:masterVolume', String(masterVolume)); setMasterVolume(masterVolume) } catch { setNotice('Local storage is unavailable in this browser session') } }, [mood, tempo, projectName, masterVolume])
  useEffect(() => { void listSamples().then(items => Promise.all(items.map(sample => registerInstrumentSample(sample.id, sample.blob).catch(() => undefined)))).catch(() => undefined) }, [])
  useEffect(() => { (['drums','instruments','samples','vocals'] as const).forEach(name=>{const channel=mixerChannels[name]??{volume:1,pan:0,muted:false};setMixerChannel(name,channel.volume,channel.pan,channel.muted)}) },[mixerChannels])
  useEffect(() => { setEffectSends(effectSends.reverb,effectSends.delay) },[effectSends])
  useEffect(() => { setTempoDelay(tempo) },[tempo])

  const openWorkspace = (next: Workspace) => setWorkspace(next)

  return <div className="app-shell">
    <aside className="sidebar">
      <Brand />
      <button className="project-switcher" onClick={() => setWorkspace('Studio')}>
        <div className="project-art"><Waves size={19} /></div>
        <div className="project-meta"><span>YOUR PROJECT</span><strong>{projectName}</strong></div>
        <ChevronDown size={15} />
      </button>
      <div className="nav-scroll">
        {['CREATE', 'EDIT', 'PRODUCE'].map(group => <div className="nav-group" key={group}>
          <div className="nav-label">{group}</div>
          {nav.filter(item => item.group === group).map(item => {
            const Icon = item.icon
            return <button key={item.label} className={`nav-item ${workspace === item.label ? 'active' : ''}`} onClick={() => openWorkspace(item.label)}>
              <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>
              {item.label === 'Instruments' && <span className="nav-count">{INSTRUMENT_PRESETS.length}</span>}
            </button>
          })}
        </div>)}
      </div>
      <div className="sidebar-bottom">
        <div className="storage-line"><span>SESSION SETTINGS</span><span>LOCAL AUTO-SAVE</span></div>
        <button className="nav-item muted" onClick={() => setNotice("Studio preferences are planned for a later milestone")}><Settings2 size={17} /><span>Preferences</span></button>
        <button className="nav-item muted" onClick={() => setNotice("Help and keyboard shortcuts will be added as the workspaces mature")}><CircleHelp size={17} /><span>Help & shortcuts</span></button>
        <div className="profile-row"><div className="avatar">B</div><div><strong>BUMBLE Studio</strong><span>Personal workspace</span></div><MoreHorizontal size={17} /></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><Brand /></div>
        <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{workspace}</strong></div>
        <div className="topbar-actions">
          <div className="save-state"><span className="save-dot" />Saved on this device</div>
          <button className="icon-button" aria-label="Help" onClick={() => setNotice("Help and keyboard shortcuts will be added as the workspaces mature")}><CircleHelp size={17} /></button>
          <button className="share-button" onClick={() => { try { const read=(key:string,fallback:unknown)=>{const raw=localStorage.getItem(key);if(!raw)return fallback;try{return JSON.parse(raw)}catch{return raw}}; const project={format:"BUMBLE_PROJECT",version:1,exportedAt:new Date().toISOString(),name:projectName,tempo,mood,masterVolume,selectedInstrument,instrumentBrightness,instrumentRelease,pianoVelocity,pianoGate,pianoNoteParams:read("bumble:pianoNoteParams",{}),drumSwing,drumPattern,patternClips,mixerChannels,effectSends,arrangement:read("bumble:arrangement",tracks),sampleArrangement:read("bumble:sampleArrangement",[]),pianoNotes:read("bumble:pianoNotes",["C4-2","E4-4","G4-6","B4-8"])}; const blob=new Blob([JSON.stringify(project,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=(projectName.trim().replace(/[^a-z0-9-_]+/gi,"-")||"bumble-session")+".bumble.json";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1500);setNotice("Project settings and MIDI pattern exported. Imported audio files are not embedded yet.")}catch{setNotice("Project export failed in this browser.")} }}>Export project <ChevronDown size={14} /></button><label className="share-button project-import">Import project<input type="file" accept=".json,.bumble.json,application/json" onChange={event=>{const file=event.target.files?.[0];if(!file)return;void (async()=>{try{const data=JSON.parse(await file.text()) as Record<string,unknown>;if(data.format!=="BUMBLE_PROJECT")throw new Error("Invalid project");if(typeof data.name==="string")setProjectName(data.name);if(typeof data.tempo==="number")setTempo(Math.max(40,Math.min(240,data.tempo)));if(typeof data.mood==="string")setMood(data.mood);if(typeof data.masterVolume==="number")setMasterVolumeState(Math.max(0,Math.min(1,data.masterVolume)));if(typeof data.selectedInstrument==="string"&&(INSTRUMENT_PRESETS.some(item=>item.id===data.selectedInstrument)||data.selectedInstrument.startsWith("sample:")))setSelectedInstrument(data.selectedInstrument);if(typeof data.instrumentBrightness==="number")setInstrumentBrightness(Math.max(0,Math.min(1,data.instrumentBrightness)));if(typeof data.instrumentRelease==="number")setInstrumentRelease(Math.max(.05,Math.min(2.5,data.instrumentRelease)));if(typeof data.pianoVelocity==="number")setPianoVelocity(Math.max(.05,Math.min(1,data.pianoVelocity)));if(typeof data.pianoGate==="number")setPianoGate(Math.max(.08,Math.min(1.5,data.pianoGate)));if(typeof data.drumSwing==="number")setDrumSwing(Math.max(0,Math.min(.7,data.drumSwing)));if(data.mixerChannels&&typeof data.mixerChannels==="object")setMixerChannels(data.mixerChannels as Record<string,{volume:number;pan:number;muted:boolean}>);if(data.effectSends&&typeof data.effectSends==="object"){const fx=data.effectSends as {reverb?:number;delay?:number};setEffectSendsState({reverb:Math.max(0,Math.min(1,fx.reverb??.24)),delay:Math.max(0,Math.min(1,fx.delay??.16))})}if(data.drumPattern&&typeof data.drumPattern==="object"){const pattern=data.drumPattern as Record<string,unknown>;if(["Kick","Snare","Hat","OpenHat"].every(key=>Array.isArray(pattern[key])))setDrumPattern(pattern as Record<DrumVoice,number[]>)}if(Array.isArray(data.patternClips))setPatternClips(data.patternClips as PatternClip[]);if(Array.isArray(data.arrangement))localStorage.setItem("bumble:arrangement",JSON.stringify(data.arrangement));if(Array.isArray(data.sampleArrangement))localStorage.setItem("bumble:sampleArrangement",JSON.stringify(data.sampleArrangement));if(Array.isArray(data.pianoNotes))localStorage.setItem("bumble:pianoNotes",JSON.stringify(data.pianoNotes));if(data.pianoNoteParams&&typeof data.pianoNoteParams==="object")localStorage.setItem("bumble:pianoNoteParams",JSON.stringify(data.pianoNoteParams));window.dispatchEvent(new Event("bumble:sync-local-state"));setNotice("Project restored. Imported audio samples remain in your local sample library.")}catch{setNotice("Could not import this file. Choose a valid BUMBLE project export.")}})();event.target.value=""}}/></label>
        </div>
      </header>

      <div className="content-scroll">
        {workspace === 'Studio' && <StudioHome
          mood={mood} setMood={setMood} tempo={tempo} setTempo={setTempo}
          projectName={projectName} setProjectName={setProjectName}
          editingName={editingName} setEditingName={setEditingName}
          onOpen={openWorkspace} onNotice={setNotice}
        />}
        {workspace === 'Arrange' && <ArrangeWorkspace tempo={tempo} setTempo={setTempo} onNotice={setNotice} patternClips={patternClips} setPatternClips={setPatternClips} pattern={drumPattern} swing={drumSwing} presetId={selectedInstrument} brightness={instrumentBrightness} release={instrumentRelease} velocity={pianoVelocity} gate={pianoGate} effects={effectSends} />}
        {workspace === 'Sounds' && <SoundsWorkspace search={search} setSearch={setSearch} selectedSound={selectedSound} setSelectedSound={setSelectedSound} category={soundCategory} setCategory={setSoundCategory} onPreview={(category) => { const id = category === 'BASS' ? 'dark-808' : category === 'GUITAR' ? 'nylon-guitar' : category === 'KEYS' ? 'tape-rhodes' : category === 'STRINGS' ? 'cinematic-strings' : category === 'PADS' ? 'angel-pad' : category === 'PLUCKS' ? 'glass-pluck' : 'sad-lead'; void playInstrumentNote(category === 'BASS' ? 36 : 60,id) }} onPatterns={(category)=>{const id=category==='BASS'?'dark-808':category==='GUITAR'?'nylon-guitar':category==='KEYS'?'tape-rhodes':category==='STRINGS'?'cinematic-strings':category==='PADS'?'angel-pad':category==='PLUCKS'?'glass-pluck':'sad-lead';setSelectedInstrument(id);setWorkspace('Pattern Library')}} />}
        {workspace === 'Instruments' && <InstrumentsWorkspace selected={selectedInstrument} onSelect={setSelectedInstrument} onPatterns={()=>setWorkspace('Pattern Library')} brightness={instrumentBrightness} release={instrumentRelease} onBrightness={setInstrumentBrightness} onRelease={setInstrumentRelease} />}
        {workspace === 'Pattern Library' && <PatternLibraryWorkspace presetId={selectedInstrument} onPreset={setSelectedInstrument} onAdd={(clip)=>{setPatternClips(old=>[...old,clip]);if(clip.kind==='Melody'&&clip.notes&&clip.steps){const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];localStorage.setItem('bumble:pianoNotes',JSON.stringify(clip.notes.map((midi,i)=>names[midi%12]+(Math.floor(midi/12)-1)+'-'+clip.steps![i])));setSelectedInstrument(clip.presetId??selectedInstrument)}setWorkspace('Arrange');setNotice('Added '+clip.name+' to the Studio arrangement at bar '+(clip.bar+1)+'.')}} onNotice={setNotice} />}
        {workspace === 'Piano Roll' && <PianoWorkspace transportStep={transportStep} tempo={tempo} onTempo={setTempo} presetId={selectedInstrument} brightness={instrumentBrightness} release={instrumentRelease} velocity={pianoVelocity} gate={pianoGate} onVelocity={setPianoVelocity} onGate={setPianoGate} onNote={(midi) => { void playInstrumentNote(midi,selectedInstrument,pianoVelocity,pianoGate*(60/tempo/4),{brightness:instrumentBrightness,release:instrumentRelease}) }} />}
        {workspace === 'Beat Maker' && <BeatWorkspace transportStep={transportStep} tempo={tempo} steps={drumPattern} setSteps={setDrumPattern} swing={drumSwing} setSwing={setDrumSwing} onTrigger={(voice) => { void triggerDrum(voice) }} />}
        {workspace === 'Record' && <RecordingWorkspace />}
        {workspace === 'Mixer' && <MixerWorkspace volume={masterVolume} onVolume={(value) => { setMasterVolumeState(value); setMasterVolume(value) }} channels={mixerChannels} onChannel={(name,patch)=>setMixerChannels(old=>({...old,[name]:{...(old[name]??{volume:1,pan:0,muted:false}),...patch}}))} sends={effectSends} onSends={setEffectSendsState} />}
        {workspace === 'Master' && <ComingWorkspace title="Mastering" description="Give your finished production its final shape." icon={Headphones} detail="Master EQ, dynamics, limiting, loudness analysis and export are planned." />}
      </div>

      <footer className="transport">
        <div className="transport-left"><button className="transport-project" onClick={() => setWorkspace('Studio')}><Disc3 size={17} /><span>SESSION</span></button><span className="transport-divider" /><span className="transport-muted">{isPlaying?"Song transport · drums + piano roll":"Ready · song transport"}</span></div>
        <div className="transport-center">
          <button className="transport-small" aria-label="Stop" disabled={!isPlaying} onClick={() => { stopTransport(); setIsPlaying(false) }} title="Stop playback"><Square size={13} /></button>
          <button className={'transport-play ' + (isPlaying ? 'is-playing' : '')} onClick={() => {
            if (isPlaying) { stopTransport(); setIsPlaying(false); setTransportStep(-1); return }
            void (async()=>{try{const stored=localStorage.getItem('bumble:pianoNotes');const piano=stored?JSON.parse(stored) as string[]:[];const ordered=Array.isArray(piano)?piano.slice().sort((a,b)=>Number(a.split('-')[1])-Number(b.split('-')[1])):[];const noteParamsRaw=localStorage.getItem("bumble:pianoNoteParams");const noteParams=noteParamsRaw?JSON.parse(noteParamsRaw) as Record<string,{velocity?:number;gate?:number}>:{};const melody={notes:ordered.map(id=>noteToMidi(id.split('-')[0])),steps:ordered.map(id=>Number(id.split('-')[1])),presetId:selectedInstrument,brightness:instrumentBrightness,release:instrumentRelease,velocity:pianoVelocity,duration:pianoGate*(60/tempo/4),noteVelocities:ordered.map(id=>noteParams[id]?.velocity??pianoVelocity),noteGates:ordered.map(id=>noteParams[id]?.gate??pianoGate)};const sampleRaw=localStorage.getItem('bumble:sampleArrangement');const sampleTracks=sampleRaw?JSON.parse(sampleRaw) as {sampleId:string;clips:number[];volume?:number;pan?:number;muted?:boolean;solo?:boolean;trimStart?:number;trimEnd?:number}[]:[];const soloActive=Array.isArray(sampleTracks)&&sampleTracks.some(track=>track.solo);const sampleClips=Array.isArray(sampleTracks)?sampleTracks.map(track=>({sampleId:track.sampleId,bars:Array.isArray(track.clips)?track.clips:[],volume:track.volume??1,pan:track.pan??0,muted:(track.muted??false)||(soloActive&&!track.solo),trimStart:track.trimStart??0,trimEnd:track.trimEnd??1})):[];await startBeatTransport(tempo,drumPattern,(step)=>setTransportStep(step),drumSwing,melody,sampleClips,patternClips);setIsPlaying(true)}catch{setNotice('Audio could not start. Tap Play again or check browser audio permissions.')}})()
          }} aria-label={isPlaying ? "Pause" : "Play"}><span /></button>
          <button className="transport-small" aria-label="More transport options" onClick={() => setNotice("Transport options will be enabled with audio playback")}><MoreHorizontal size={17} /></button>
        </div>
        <div className="transport-right"><span>4/4</span><span className="transport-divider" /><span>{tempo} BPM</span><span className="transport-divider" /><span>00:00:00</span></div>
      </footer>
      {showNotice && <div className="notice-bar"><span className="notice-pulse" />{notice}<button onClick={() => setShowNotice(false)} aria-label="Dismiss notice"><X size={13} /></button></div>}
      <nav className="mobile-nav">
        {nav.filter(item => ['Studio', 'Arrange', 'Sounds', 'Instruments', 'Pattern Library', 'Beat Maker', 'Mixer'].includes(item.label)).map(item => {
          const Icon = item.icon
          return <button key={item.label} className={workspace === item.label ? 'active' : ''} onClick={() => openWorkspace(item.label)}><Icon size={19} /><span>{item.label === 'Beat Maker' ? 'Beats' : item.label}</span></button>
        })}
      </nav>
    </main>
  </div>
}

function StudioHome(props: {
  mood: string; setMood: (m: string) => void; tempo: number; setTempo: (n: number) => void
  projectName: string; setProjectName: (n: string) => void; editingName: boolean
  setEditingName: (v: boolean) => void; onOpen: (w: Workspace) => void; onNotice: (s: string) => void
}) {
  const { mood, setMood, tempo, setTempo, projectName, setProjectName, editingName, setEditingName, onOpen, onNotice } = props
  return <div className="studio-page">
    <section className="welcome-row">
      <div>
        <div className="section-overline"><span className="overline-dot" /> YOUR CREATIVE SPACE</div>
        <h1>Make something<br className="desktop-break" /> that <em>feels.</em></h1>
        <p>One studio. Every sound. Your own direction.</p>
      </div>
      <div className="session-heading">
        <span>WORKING ON</span>
        {editingName ? <input autoFocus value={projectName} onChange={e => setProjectName(e.target.value)} onBlur={() => setEditingName(false)} onKeyDown={e => e.key === 'Enter' && setEditingName(false)} /> : <button onClick={() => setEditingName(true)}>{projectName} <span className="edit-hint">EDIT</span></button>}
        <span className="session-status"><span /> Draft session</span>
      </div>
    </section>

    <section className="mood-section">
      <div className="section-head"><div><span className="section-overline">START WITH A FEEL</span><h2>Choose your starting point</h2></div><button className="text-link" onClick={() => onOpen('Sounds')}>Explore sound library <ChevronRight size={14} /></button></div>
      <div className="mood-grid">
        <button className={`mood-card heartfelt ${mood === 'Heartfelt' ? 'selected' : ''}`} onClick={() => setMood('Heartfelt')}>
          <div className="mood-art guitar-art"><span className="art-orbit orbit-one" /><span className="art-orbit orbit-two" /><AudioWaveform size={38} /></div>
          <div className="mood-copy"><span className="mood-tag">MELODIC / EMOTIONAL</span><strong>Heartfelt</strong><span>Guitar · Piano · Warm textures</span></div><span className="mood-check">{mood === 'Heartfelt' ? '✓' : '+'}</span>
        </button>
        <button className={`mood-card afterdark ${mood === 'After Dark' ? 'selected' : ''}`} onClick={() => setMood('After Dark')}>
          <div className="mood-art dark-art"><span className="dark-moon" /><span className="dark-line" /><AudioLines size={36} /></div>
          <div className="mood-copy"><span className="mood-tag">DARK / MELODIC TRAP</span><strong>After Dark</strong><span>808 · Bells · Hard drums</span></div><span className="mood-check">{mood === 'After Dark' ? '✓' : '+'}</span>
        </button>
        <button className={`mood-card dreamstate ${mood === 'Dreamstate' ? 'selected' : ''}`} onClick={() => setMood('Dreamstate')}>
          <div className="mood-art dream-art"><span className="dream-ring" /><span className="dream-ring ring-two" /><Waves size={38} /></div>
          <div className="mood-copy"><span className="mood-tag">FLOATING / ATMOSPHERIC</span><strong>Dreamstate</strong><span>Pads · Keys · Airy percussion</span></div><span className="mood-check">{mood === 'Dreamstate' ? '✓' : '+'}</span>
        </button>
      </div>
    </section>

    <section className="production-grid">
      <div className="arrangement-panel">
        <div className="panel-heading">
          <div><span className="section-overline">YOUR SONG, TAKING SHAPE</span><h2>Arrangement</h2><p>A glimpse of how your layers come together.</p></div>
          <button className="outline-button" onClick={() => onOpen('Arrange')}>Open arrangement <ChevronRight size={14} /></button>
        </div>
        <div className="timeline-ruler"><span>TRACK</span>{['1','2','3','4','5','6','7','8'].map((n,i)=><span key={n}>{i % 2 === 0 ? '0'+n : n}</span>)}</div>
        <div className="track-stack">{tracks.map(track => <div className="track-row" key={track.name}>
          <div className="track-label"><span className={`track-icon ${track.color}`}>{track.kind === 'AUDIO' ? <FileAudio size={14}/> : track.kind === 'DRUMS' ? <Drum size={14}/> : <AudioWaveform size={14}/>}</span><span><strong>{track.name}</strong><small>{track.kind}</small></span></div>
          <div className="clip-lane">{Array.from({length:8},(_,i)=><div key={i} className={`clip-slot ${track.clips.includes(i) ? 'filled '+track.color : ''}`}>{track.clips.includes(i) && <span />}</div>)}</div>
        </div>)}</div>
        <div className="arrangement-foot"><span><i /> Illustrative session layout</span><button onClick={() => onNotice('Audio playback is not active yet — this is a visual arrangement preview')}>Preview timeline <ChevronRight size={13}/></button></div>
      </div>
      <div className="side-tools">
        <div className="tempo-panel">
          <div className="panel-mini-head"><span>SESSION TEMPO</span><span className="tempo-beat"><i/> 4/4</span></div>
          <div className="tempo-value"><strong>{tempo}</strong><span>BPM</span><div className="tempo-controls"><button onClick={() => setTempo(Math.max(40,tempo-1))} aria-label="Decrease tempo"><ChevronLeft size={16}/></button><button onClick={() => setTempo(Math.min(240,tempo+1))} aria-label="Increase tempo"><ChevronRight size={16}/></button></div></div>
          <div className="tempo-scale"><span>40</span><div><i style={{width:`${((tempo-40)/200)*100}%`}}/></div><span>240</span></div>
        </div>
        <div className="quick-create">
          <div className="panel-mini-head"><span>JUMP INTO CREATION</span><Sparkles size={15}/></div>
          <button onClick={() => onOpen('Piano Roll')}><span className="quick-icon violet"><Music2 size={17}/></span><span><strong>Write a melody</strong><small>Open piano roll</small></span><ChevronRight size={15}/></button>
          <button onClick={() => onOpen('Beat Maker')}><span className="quick-icon coral"><Drum size={17}/></span><span><strong>Build a beat</strong><small>Program your drums</small></span><ChevronRight size={15}/></button>
          <button onClick={() => onOpen('Sounds')}><span className="quick-icon aqua"><Library size={17}/></span><span><strong>Find a sound</strong><small>Explore instruments</small></span><ChevronRight size={15}/></button>
        </div>
      </div>
    </section>
    <div className="studio-bottom-line"><span><WandSparkles size={14}/> Your sound, your rules.</span><span>All creative directions stay open in every project.</span></div>
  </div>
}

function ArrangeWorkspace({tempo,setTempo,onNotice,patternClips,setPatternClips,pattern,swing,presetId,brightness,release,velocity,gate,effects}:{tempo:number;setTempo:(n:number)=>void;onNotice:(s:string)=>void;patternClips:PatternClip[];setPatternClips:(value:PatternClip[]|((old:PatternClip[])=>PatternClip[]))=>void;pattern:Record<DrumVoice,number[]>;swing:number;presetId:string;brightness:number;release:number;velocity:number;gate:number;effects:{reverb:number;delay:number}}) {
  const [tool,setTool]=useState('Select')
  const [sessionTracks,setSessionTracks]=useLocalState('bumble:arrangement',tracks)
  const [selectedClip,setSelectedClip]=useState('')
  const [selectedSampleClip,setSelectedSampleClip]=useState<{sampleId:string;bar:number}|null>(null)
  const [samples,setSamples]=useState<StoredSample[]>([])
  const [selectedSample,setSelectedSample]=useState('')
  const [sampleTracks,setSampleTracks]=useLocalState<{sampleId:string;name:string;clips:number[];volume?:number;pan?:number;muted?:boolean;solo?:boolean;trimStart?:number;trimEnd?:number}[]>('bumble:sampleArrangement',[])
  const [rendering,setRendering]=useState(false)
  useEffect(()=>{void listSamples().then(items=>{setSamples(items);if(items[0])setSelectedSample(old=>old||items[0].id)})},[])
  return <div className="workspace-page">
    <WorkspaceTitle eyebrow="MAIN PRODUCTION ROOM" title="Studio arrangement" subtitle="Place patterns on the timeline, layer clips at the same bar, then play your full production." />
    <div className="arrange-toolbar"><div className="toolbar-group"><button className={tool==="Select"?"tool-active":""} onClick={()=>setTool("Select")}><Command size={15}/> Select</button><button className={tool==="Draw"?"tool-active":""} onClick={()=>setTool("Draw")}><Square size={14}/> Draw</button><button className={tool==="Split"?"tool-active":""} onClick={()=>setTool("Split")}><WandSparkles size={14}/> Split</button></div><div className="toolbar-group"><button className="tool-active" onClick={()=>setSessionTracks(old=>[...old,{name:`New instrument ${old.length-3}`,kind:"INSTRUMENT",color:"lilac",clips:[]}])}>+ Add track</button>{samples.length>0&&<><select aria-label="Choose sample for arrangement" value={selectedSample} onChange={event=>setSelectedSample(event.target.value)}>{samples.map(sample=><option key={sample.id} value={sample.id}>{sample.name}</option>)}</select><button className="tool-active" onClick={()=>{const sample=samples.find(item=>item.id===selectedSample);if(sample&&!sampleTracks.some(track=>track.sampleId===sample.id))setSampleTracks(old=>[...old,{sampleId:sample.id,name:sample.name,clips:[0],volume:1,pan:0,muted:false,solo:false,trimStart:0,trimEnd:1}])}}>+ Sample lane</button></>}{selectedSampleClip && <div className="sample-clip-actions"><span>CLIP · BAR {selectedSampleClip.bar+1}</span><button onClick={()=>{const next=selectedSampleClip.bar-1;const lane=sampleTracks.find(item=>item.sampleId===selectedSampleClip.sampleId);if(next<0||lane?.clips.includes(next)){onNotice("Bar unavailable");return}setSampleTracks(old=>old.map(item=>item.sampleId===selectedSampleClip.sampleId?{...item,clips:item.clips.filter(bar=>bar!==selectedSampleClip.bar).concat(next)}:item));setSelectedSampleClip({sampleId:selectedSampleClip.sampleId,bar:next})}}>Move left</button><button onClick={()=>{const next=selectedSampleClip.bar+1;const lane=sampleTracks.find(item=>item.sampleId===selectedSampleClip.sampleId);if(next>15||lane?.clips.includes(next)){onNotice("Next bar unavailable");return}setSampleTracks(old=>old.map(item=>item.sampleId===selectedSampleClip.sampleId?{...item,clips:item.clips.filter(bar=>bar!==selectedSampleClip.bar).concat(next)}:item));setSelectedSampleClip({sampleId:selectedSampleClip.sampleId,bar:next})}}>Move right</button><button onClick={()=>setSampleTracks(old=>old.map(item=>{if(item.sampleId!==selectedSampleClip.sampleId)return item;const next=selectedSampleClip.bar+1;if(next>15||item.clips.includes(next)){onNotice("Next bar unavailable");return item}return {...item,clips:[...item.clips,next]}}))}>Duplicate right</button><button onClick={()=>{setSampleTracks(old=>old.map(item=>item.sampleId===selectedSampleClip.sampleId?{...item,clips:item.clips.filter(bar=>bar!==selectedSampleClip.bar)}:item));setSelectedSampleClip(null)}}>Delete clip</button></div>}<button className="tool-active" disabled={rendering} onClick={()=>{setRendering(true);void (async()=>{try{const raw=localStorage.getItem("bumble:pianoNotes");const ids=raw?JSON.parse(raw) as string[]:[];const ordered=Array.isArray(ids)?ids.slice().sort((a,b)=>Number(a.split("-")[1])-Number(b.split("-")[1])):[];const storedSamples=await listSamples();await Promise.all(storedSamples.map(sample=>registerInstrumentSample(sample.id,sample.blob)));const noteParamsRaw=localStorage.getItem("bumble:pianoNoteParams");const noteParams=noteParamsRaw?JSON.parse(noteParamsRaw) as Record<string,{velocity?:number;gate?:number}>:{};const soloActive=sampleTracks.some(track=>track.solo);const blob=await renderSongWav(tempo,pattern,swing,{notes:ordered.map(id=>noteToMidi(id.split("-")[0])),steps:ordered.map(id=>Number(id.split("-")[1])),presetId,velocity,gate,brightness,release,noteVelocities:ordered.map(id=>noteParams[id]?.velocity??velocity),noteGates:ordered.map(id=>noteParams[id]?.gate??gate)},sampleTracks.map(track=>({sampleId:track.sampleId,bars:track.clips,volume:track.volume??1,pan:track.pan??0,muted:(track.muted??false)||(soloActive&&!track.solo),trimStart:track.trimStart??0,trimEnd:track.trimEnd??1})),effects);const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="bumble-full-song.wav";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);onNotice("16-bar song rendered to WAV.")}catch{onNotice("Song rendering failed. Check that imported samples are available and try again.")}finally{setRendering(false)}})()}}>{rendering?"Rendering song…":"Export song WAV"}</button><span className="tool-label">TEMPO</span><button onClick={()=>setTempo(Math.max(40,tempo-1))}>−</button><strong>{tempo} BPM</strong><button onClick={()=>setTempo(Math.min(240,tempo+1))}>+</button><span className="tool-label">4/4</span></div></div>
    <div className="arrange-editor"><div className="arrange-ruler"><span>TRACKS</span>{Array.from({length:16},(_,i)=><span key={i}>{i+1}</span>)}</div>{sessionTracks.map((track,trackIndex)=><div className="arrange-track" key={track.name}><div className="arrange-track-name"><strong>{track.name}</strong><small>{track.kind}</small></div><div className="arrange-track-lane">{Array.from({length:16},(_,i)=>{const filled=track.clips.includes(i);const id=trackIndex+'-'+i;return <button key={i} aria-label={`${track.name} bar ${i+1}`} onClick={()=>{setSelectedClip(id);if(tool==='Draw')setSessionTracks(old=>old.map((t,index)=>index===trackIndex?{...t,clips:t.clips.includes(i)?t.clips.filter(x=>x!==i):[...t.clips,i]}:t));if(tool==='Split'&&filled)setSessionTracks(old=>old.map((t,index)=>index===trackIndex?{...t,clips:[...t.clips,i+1].filter(x=>x<16)}:t))}} className={`arrange-cell ${filled?'has-clip '+track.color:''} ${selectedClip===id?'clip-selected':''}`}/>})}</div></div>)}{patternClips.map(clip=><div className="arrange-track pattern-arrange-track" key={clip.id}><div className="arrange-track-name"><strong>{clip.name}</strong><small>{clip.kind.toUpperCase()} CLIP</small><button className="pattern-delete" onClick={()=>setPatternClips(old=>old.filter(item=>item.id!==clip.id))}>Remove</button><button className="pattern-duplicate" onClick={()=>setPatternClips(old=>[...old,{...clip,id:'pattern-'+Date.now(),bar:(clip.bar+1)%16}])}>Duplicate →</button></div><div className="arrange-track-lane">{Array.from({length:16},(_,bar)=><button key={bar} aria-label={'Place '+clip.name+' at bar '+(bar+1)} title={'Move clip to bar '+(bar+1)} onClick={()=>setPatternClips(old=>old.map(item=>item.id===clip.id?{...item,bar}:item))} className={'arrange-cell '+(clip.bar===bar?'has-clip '+(clip.kind==='Drums'?'orange':'lilac'):'')}/>)}</div></div>)}{sampleTracks.map(track=><div className="arrange-track sample-arrange-track" key={track.sampleId}><div className="arrange-track-name"><strong>{track.name}</strong><small>AUDIO SAMPLE</small><div className="sample-lane-mix"><button className={track.muted?"lane-muted":""} onClick={()=>setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,muted:!item.muted}:item))}>{track.muted?"MUTED":"M"}</button><button className={track.solo?"lane-solo":""} onClick={()=>setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,solo:!item.solo}:item))}>{track.solo?"SOLO":"S"}</button><label>VOL<input aria-label={track.name+" volume"} type="range" min="0" max="1.5" step=".01" value={track.volume??1} onChange={event=>setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,volume:Number(event.target.value)}:item))}/></label><label>PAN<input aria-label={track.name+" pan"} type="range" min="-1" max="1" step=".01" value={track.pan??0} onChange={event=>setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,pan:Number(event.target.value)}:item))}/></label></div><div className="sample-lane-trim"><label>IN {Math.round((track.trimStart??0)*100)}%<input aria-label={track.name+" source in"} type="range" min="0" max=".9" step=".01" value={track.trimStart??0} onChange={event=>setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,trimStart:Math.min(Number(event.target.value),(item.trimEnd??1)-.05)}:item))}/></label><label>OUT {Math.round((track.trimEnd??1)*100)}%<input aria-label={track.name+" source out"} type="range" min=".1" max="1" step=".01" value={track.trimEnd??1} onChange={event=>setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,trimEnd:Math.max(Number(event.target.value),(item.trimStart??0)+.05)}:item))}/></label></div><button onClick={()=>{setSampleTracks(old=>old.filter(item=>item.sampleId!==track.sampleId));if(selectedSampleClip?.sampleId===track.sampleId)setSelectedSampleClip(null)}}>×</button></div><div className="arrange-track-lane">{Array.from({length:16},(_,i)=><button key={i} aria-label={`${track.name} sample bar ${i+1}`} onClick={()=>{setSelectedSampleClip(tool==="Draw"&&track.clips.includes(i)?null:{sampleId:track.sampleId,bar:i});if(tool==="Draw")setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,clips:item.clips.includes(i)?item.clips.filter(bar=>bar!==i):[...item.clips,i]}:item));if(tool==="Split"&&track.clips.includes(i)&&i<15&&!track.clips.includes(i+1))setSampleTracks(old=>old.map(item=>item.sampleId===track.sampleId?{...item,clips:[...item.clips,i+1]}:item))}} className={`arrange-cell ${track.clips.includes(i)?'has-clip green':''} ${selectedSampleClip?.sampleId===track.sampleId&&selectedSampleClip.bar===i?'clip-selected':''}`}/>)}</div></div>)}
    </div>
    <div className="feature-note"><AudioWaveform size={18}/><div><strong>Arrangement editing is active</strong><span>Use Draw to place or remove blocks. Sample lanes trigger imported audio at the selected bars during the shared song transport. Selected sample clips can be moved or duplicated by one bar, or deleted from the clip controls. Multi-bar trimming and automation are still ahead.</span></div><button onClick={()=>onNotice('Arrangement editing tools are on the upcoming build list')}>Details</button></div>
  </div>
}

function SoundsWorkspace({search,setSearch,selectedSound,setSelectedSound,category,setCategory,onPreview,onPatterns}:{search:string;setSearch:(s:string)=>void;selectedSound:string;setSelectedSound:(s:string)=>void;category:string;setCategory:(s:string)=>void;onPreview:(category:string)=>void;onPatterns:(category:string)=>void}) {
  const [importedSamples,setImportedSamples]=useState<StoredSample[]>([])
  const [samplePlaying,setSamplePlaying]=useState<string>('')
  const [sampleMessage,setSampleMessage]=useState('')
  useEffect(()=>{let live=true;void listSamples().then(items=>{if(live)setImportedSamples(items)}).catch(()=>{if(live)setSampleMessage('Local sample storage is unavailable in this browser.')});return()=>{live=false}},[])
  const filteredSounds = useMemo(() => sounds.filter(sound =>
    (category === 'All sounds' || sound.category.toLowerCase().includes(category.toLowerCase())) &&
    (sound.name + sound.category + sound.detail).toLowerCase().includes(search.toLowerCase())
  ), [search, category])
  return <div className="workspace-page">
    <WorkspaceTitle eyebrow="SOUND BROWSER" title="Find your sound." subtitle="Browse textures and imported samples, then open Instruments for playable presets built around our melodic-rap and trap sound palette." />
    <div className="sound-controls"><div className="search-field"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search guitars, 808s, keys, textures..." /></div><label className="import-sample">Import audio<input type="file" multiple accept="audio/*,.wav,.mp3,.ogg,.m4a,.aac,.flac" onChange={event=>{const files=Array.from(event.target.files??[]);const valid=files.filter(file=>file.type.startsWith("audio/")||/\.(wav|mp3|ogg|m4a|aac|flac)$/i.test(file.name));void (async()=>{try{for(const file of valid){const saved=await saveSample(file);await registerInstrumentSample(saved.id,saved.blob)}setImportedSamples(await listSamples());setSampleMessage(valid.length?`${valid.length} sample${valid.length===1?"":"s"} saved to this device.`:"Choose an audio file to import.")}catch{setSampleMessage("Could not save samples. Check browser storage permissions and available space.")}})();event.target.value=""}}/></label></div>{sampleMessage&&<p className="sample-library-message">{sampleMessage}</p>}{importedSamples.length>0&&<div className="imported-samples"><strong>My sample library · {importedSamples.length} saved on this device</strong>{importedSamples.map(sample=><div className="imported-sample-row" key={sample.id}><span><strong>{sample.name}</strong><small>{(sample.size/1048576).toFixed(1)} MB</small></span><button onClick={()=>{setSamplePlaying(sample.id);void playAudioFile(new File([sample.blob],sample.name,{type:sample.type})).catch(()=>setSamplePlaying(""))}}>{samplePlaying===sample.id?"Playing":"Preview"}</button><button aria-label={"Remove "+sample.name} onClick={()=>{void removeSample(sample.id).then(()=>{unregisterInstrumentSample(sample.id);return listSamples()}).then(setImportedSamples).catch(()=>setSampleMessage("Could not remove this sample."))}}>×</button></div>)}</div>}
    <div className="sound-categories">{['All sounds','GUITAR','KEYS','BASS','DRUMS','PADS','STRINGS','PLUCKS'].map(c=><button className={category===c?'chosen':''} key={c} onClick={()=>setCategory(c)}>{c}</button>)}</div>
    <div className="sound-grid">{filteredSounds.map((sound,i)=><button className={`sound-card ${selectedSound===sound.name?'sound-selected':''}`} key={sound.name} onClick={()=>{setSelectedSound(sound.name); onPreview(sound.category)}}>
      <div className={`sound-art ${sound.color}`}><div className="sound-wave">{Array.from({length:18},(_,n)=><i key={n} style={{height:`${18+Math.abs(Math.sin(n*1.7+i)*48)}%`}}/>)}</div><span className="sound-kind">{sound.category}</span></div>
      <div className="sound-info"><strong>{sound.name}</strong><span>{sound.detail}</span></div><span className="sound-select">{selectedSound===sound.name?'SELECTED':'+'}</span>
    </button>)}</div>
    <button className="tool-active pattern-browse-button" onClick={()=>onPatterns(sounds.find(item=>item.name===selectedSound)?.category??'GUITAR')}>Explore rhythm templates for {selectedSound} →</button>
    <div className="feature-note"><Library size={18}/><div><strong>Sound library foundation</strong><span>These starter sounds now audition through built-in synth voices. The production library will grow into original and properly licensed guitar, piano, strings, 808 and drum packs.</span></div></div>
  </div>
}


function InstrumentsWorkspace({selected,onSelect,onPatterns,brightness,release,onBrightness,onRelease}:{selected:string;onSelect:(id:string)=>void;onPatterns:()=>void;brightness:number;release:number;onBrightness:(v:number)=>void;onRelease:(v:number)=>void}) {
  const [family,setFamily]=useState('All')
  const [presetSearch,setPresetSearch]=useState('')
  const [favorites,setFavorites]=useLocalState<string[]>('bumble:favouritePresets',[])
  const [favoritesOnly,setFavoritesOnly]=useState(false)
  const [samples,setSamples]=useState<StoredSample[]>([])
  useEffect(()=>{let live=true;void listSamples().then(items=>{if(live)setSamples(items)});return()=>{live=false}},[])
  const families=['All','Piano','Guitar','Keys','Strings','Pad','Pluck','Bass','Lead']
  const list=INSTRUMENT_PRESETS.filter(preset=>(family==='All'||preset.family===family)&&(!favoritesOnly||favorites.includes(preset.id))&&(preset.name+' '+preset.character+' '+preset.family).toLowerCase().includes(presetSearch.toLowerCase()))
  const active=INSTRUMENT_PRESETS.find(preset=>preset.id===selected)??INSTRUMENT_PRESETS[0]
  const selectedSample=samples.find(sample=>selected===`sample:${sample.id}`)
  const keys=[60,62,64,65,67,69,71,72]
  return <div className="workspace-page instruments-page">
    <WorkspaceTitle eyebrow="PLAYABLE INSTRUMENTS" title="Find your voice." subtitle="A first instrument collection tuned for emotional melodies, dark trap and atmospheric production." />
    <div className="instrument-feature">
      <div className="instrument-feature-copy"><span className="section-overline">NOW LOADED</span><h2>{selectedSample?.name??active.name}</h2><p>{selectedSample?'Your imported sample, transposed from C4 across the keyboard.':active.character}</p><span className="instrument-family">{selectedSample?'USER SAMPLE · PITCHED PLAYBACK':active.family.toUpperCase()+' · SYNTH ENGINE'}</span></div>
      <div className="instrument-feature-actions"><button onClick={()=>void playInstrumentNote(60,selected,.8,.65,{brightness,release})}> <Music2 size={15}/> Preview C4</button><button onClick={()=>void playInstrumentNote(64,selected,.8,.65,{brightness,release})}>Preview E4</button><button onClick={()=>void playInstrumentNote(67,selected,.8,.65,{brightness,release})}>Preview G4</button>{!selected.startsWith('sample:')&&<button onClick={()=>setFavorites(old=>old.includes(selected)?old.filter(id=>id!==selected):[...old,selected])}>{favorites.includes(selected)?'★ Saved':'☆ Save preset'}</button>}</div>
    </div>
    <button className="tool-active pattern-browse-button" onClick={onPatterns}>Explore rhythm templates for this sound →</button>
    <div className="instrument-macros"><label><span>BRIGHTNESS <strong>{Math.round(brightness*100)}%</strong></span><input type="range" min="0" max="1" step=".01" value={brightness} onChange={e=>onBrightness(Number(e.target.value))}/></label><label><span>RELEASE <strong>{release.toFixed(2)}s</strong></span><input type="range" min=".05" max="2.5" step=".05" value={release} onChange={e=>onRelease(Number(e.target.value))}/></label></div>
    <div className="instrument-keyboard"><div className="instrument-keyboard-label">QUICK PLAY · C MAJOR</div><div className="instrument-keys">{keys.map((note,index)=><button key={note} onClick={()=>void playInstrumentNote(note,selected,.78,.55,{brightness,release})}><span>{['C','D','E','F','G','A','B','C'][index]}</span></button>)}</div></div>
    <div className="instrument-library-head"><div><span className="section-overline">INSTRUMENT LIBRARY</span><h2>{INSTRUMENT_PRESETS.length} built-in presets</h2></div><span className="instrument-library-note">Select a preset to load it into Piano Roll.</span></div>
    <div className="search-field instrument-search"><Search size={16}/><input value={presetSearch} onChange={event=>setPresetSearch(event.target.value)} placeholder="Search 42 original sounds…" aria-label="Search built-in instruments"/></div>
    <div className="sound-categories instrument-filters"><button className={favoritesOnly?'chosen':''} onClick={()=>setFavoritesOnly(value=>!value)}>★ Favourites</button>{families.map(item=><button key={item} className={family===item?'chosen':''} onClick={()=>setFamily(item)}>{item}</button>)}</div>
    {list.length>0?<div className="instrument-grid">{list.map(preset=><button key={preset.id} className={'instrument-card '+(selected===preset.id?'instrument-selected':'')} onClick={()=>onSelect(preset.id)}>
      <div className={'instrument-card-icon family-'+preset.family.toLowerCase()}><AudioWaveform size={19}/></div><div className="instrument-card-copy"><strong>{preset.name}</strong><span>{preset.family} · {preset.character}</span></div><span className="instrument-load">{selected===preset.id?'LOADED':'LOAD'}</span>
    </button>)}</div>:<div className="feature-note"><Library size={18}/><div><strong>No matching built-in sounds</strong><span>Try another search term, choose a different family or turn off the Favourites filter.</span></div></div>}
    <div className="instrument-library-head"><div><span className="section-overline">YOUR SAMPLED INSTRUMENTS</span><h2>{samples.length} local samples</h2></div><span className="instrument-library-note">Import audio in Sounds, then load it here as a playable keyboard instrument.</span></div>
    {samples.length>0?<div className="instrument-grid">{samples.map(sample=><button key={sample.id} className={"instrument-card "+(selected===`sample:${sample.id}`?"instrument-selected":"")} onClick={()=>onSelect(`sample:${sample.id}`)}><div className="instrument-card-icon family-pluck"><AudioWaveform size={19}/></div><div className="instrument-card-copy"><strong>{sample.name}</strong><span>Sampled instrument · {(sample.size/1048576).toFixed(1)} MB</span></div><span className="instrument-load">{selected===`sample:${sample.id}`?"LOADED":"LOAD"}</span></button>)}</div>:<div className="feature-note"><Library size={18}/><div><strong>No imported samples yet</strong><span>Open Sounds and import a WAV, MP3 or other supported audio file. It will be stored on this device and appear here.</span></div></div>}
    <div className="feature-note"><Waves size={18}/><div><strong>Instrument engine milestone</strong><span>Built-in presets are synthesized instruments and emulations, not recorded acoustic multisamples. Imported audio from your local sample library can now be loaded as a pitched keyboard instrument, transposed from C4 across the keys. Full multisample key zones and velocity layers remain a future upgrade.</span></div></div>
  </div>
}

async function importMidiFile(file:File):Promise<{notes:string[];bpm:number|null;velocity:number;gate:number;noteParams:Record<string,{velocity:number;gate:number}>}> {
  const data=new DataView(await file.arrayBuffer())
  const readText=(offset:number,length:number)=>Array.from({length},(_,i)=>String.fromCharCode(data.getUint8(offset+i))).join('')
  if(data.byteLength<14||readText(0,4)!=="MThd")throw new Error("Not a Standard MIDI file")
  const headerLength=data.getUint32(4)
  const division=data.getUint16(12)
  if(division&0x8000)throw new Error("SMPTE MIDI timing is not supported")
  const ticksPerQuarter=division||480
  let offset=8+headerLength
  let tempo=500000
  const active=new Map<string,{tick:number;velocity:number}[]>()
  const collected:{pitch:number;tick:number;duration:number;velocity:number}[]=[]
  while(offset+8<=data.byteLength){
    const chunk=readText(offset,4);const length=data.getUint32(offset+4);offset+=8
    if(offset+length>data.byteLength)break
    if(chunk!=="MTrk"){offset+=length;continue}
    const end=offset+length;let tick=0;let running=0
    while(offset<end){
      let delta=0;let byte=0
      do{if(offset>=end)break;byte=data.getUint8(offset++);delta=(delta<<7)|(byte&0x7f)}while(byte&0x80)
      tick+=delta
      if(offset>=end)break
      let status=data.getUint8(offset)
      if(status&0x80){offset++;running=status}else status=running
      if(status===0xff){
        if(offset>=end)break
        const type=data.getUint8(offset++);let size=0;let part=0
        do{part=data.getUint8(offset++);size=(size<<7)|(part&0x7f)}while(part&0x80&&offset<end)
        if(type===0x51&&size===3&&offset+3<=end)tempo=(data.getUint8(offset)<<16)|(data.getUint8(offset+1)<<8)|data.getUint8(offset+2)
        offset+=size;continue
      }
      if(status===0xf0||status===0xf7){let size=0;let part=0;do{part=data.getUint8(offset++);size=(size<<7)|(part&0x7f)}while(part&0x80&&offset<end);offset+=size;continue}
      const command=status&0xf0;const first=data.getUint8(offset++);const second=command===0xc0||command===0xd0?0:data.getUint8(offset++)
      if(command===0x90&&second>0){const key=(status&0x0f)+":"+first;const queue=active.get(key)??[];queue.push({tick,velocity:second/127});active.set(key,queue)}
      else if(command===0x80||(command===0x90&&second===0)){const key=(status&0x0f)+":"+first;const queue=active.get(key);if(queue?.length){const noteStart=queue.shift()??{tick,velocity:.76};collected.push({pitch:first,tick:Math.max(0,noteStart.tick),duration:Math.max(1,tick-noteStart.tick),velocity:noteStart.velocity})}}
    }
    offset=end
  }
  const names=['C','','D','','E','F','','G','','A','','B']
  const notes=collected.flatMap(event=>{const pc=event.pitch%12;if(!names[pc])return[];const step=Math.round(event.tick/(ticksPerQuarter/4));if(step<0||step>15)return[];return[names[pc]+(Math.floor(event.pitch/12)-1)+"-"+step]})
  const usable=collected.filter(event=>{const pc=event.pitch%12;const step=Math.round(event.tick/(ticksPerQuarter/4));return Boolean(names[pc])&&step>=0&&step<=15})
  const averageGate=usable.length?usable.reduce((sum,event)=>sum+event.duration/(ticksPerQuarter/4),0)/usable.length:.48
  const averageVelocity=usable.length?usable.reduce((sum,event)=>sum+event.velocity,0)/usable.length:.76
  const noteParams:Record<string,{velocity:number;gate:number}>={}
  usable.forEach(event=>{const step=Math.round(event.tick/(ticksPerQuarter/4));const id=names[event.pitch%12]+(Math.floor(event.pitch/12)-1)+"-"+step;noteParams[id]={velocity:Math.max(.05,Math.min(1,event.velocity)),gate:Math.max(.08,Math.min(1.5,event.duration/(ticksPerQuarter/4)))}})
  return {notes:[...new Set(notes)],bpm:Math.round(60000000/tempo),velocity:Math.max(.05,Math.min(1,averageVelocity)),gate:Math.max(.08,Math.min(1.5,averageGate)),noteParams}
}

function noteToMidi(note:string) { const match=note.match(/^([A-G]#?)([0-8])$/); if(!match)return 60; const pitch:Record<string,number>={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11}; return (Number(match[2])+1)*12+pitch[match[1]] }

function downloadMidi(notes:string[],bpm:number,velocity=.76,gate=.48,noteParams:Record<string,{velocity:number;gate:number}>={}) {
  const pitchClass:Record<string,number>={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11}
  const events:{tick:number;order:number;bytes:number[]}[]=[]
  const ticksPerStep=120
  notes.forEach(note=>{
    const match=note.match(/^([A-G]#?)([0-8])-([0-9]+)$/)
    if(!match)return
    const midi=(Number(match[2])+1)*12+pitchClass[match[1]]
    const tick=Math.max(0,Number(match[3]))*ticksPerStep
    const params=noteParams[note]??{velocity,gate}
    events.push({tick,order:1,bytes:[0x90,midi,Math.max(1,Math.min(127,Math.round(params.velocity*127)))]},{tick:tick+Math.max(1,Math.round(ticksPerStep*params.gate)),order:0,bytes:[0x80,midi,0]})
  })
  events.sort((a,b)=>a.tick-b.tick||a.order-b.order)
  const vlq=(value:number)=>{let buffer=value&0x7f;const bytes:number[]=[];while((value>>=7)){buffer<<=8;buffer|=((value&0x7f)|0x80)}while(true){bytes.push(buffer&0xff);if(buffer&0x80)buffer>>=8;else break}return bytes}
  const micros=Math.round(60000000/Math.max(40,Math.min(240,bpm)))
  const track:number[]=[0x00,0xff,0x51,0x03,(micros>>16)&255,(micros>>8)&255,micros&255,0x00,0xff,0x58,0x04,0x04,0x02,0x18,0x08]
  let lastTick=0
  for(const event of events){track.push(...vlq(event.tick-lastTick),...event.bytes);lastTick=event.tick}
  track.push(...vlq(0),0xff,0x2f,0x00)
  const bytes=[0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,1,0xe0,0x4d,0x54,0x72,0x6b,(track.length>>>24)&255,(track.length>>>16)&255,(track.length>>>8)&255,track.length&255,...track]
  const blob=new Blob([new Uint8Array(bytes)],{type:"audio/midi"})
  const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="bumble-melody.mid";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1500)
}

function PianoWorkspace({onNote,tempo,onTempo,presetId,brightness,release,velocity,gate,onVelocity,onGate,transportStep}:{onNote:(midi:number)=>void;transportStep:number;tempo:number;onTempo:(value:number)=>void;presetId:string;brightness:number;release:number;velocity:number;gate:number;onVelocity:(value:number)=>void;onGate:(value:number)=>void}) {
  const [octave,setOctave]=useState(4)
  const [toolMode,setToolMode]=useState<'Select'|'Draw'|'Erase'>('Draw')
  const [melodyPlaying,setMelodyPlaying]=useState(false)
  const [active,setActive]=useLocalState<string[]>('bumble:pianoNotes',['C4-2','E4-4','G4-6','B4-8'])
  const [noteParams,setNoteParams]=useLocalState<Record<string,{velocity:number;gate:number}>>('bumble:pianoNoteParams',{})
  const [selectedNote,setSelectedNote]=useState('')
  const notes=['C','B','A','G','F','E','D','C']
  return <div className="workspace-page">
    <WorkspaceTitle eyebrow="MELODY & HARMONY" title="Piano Roll" subtitle="Compose melodies, chords and harmonies note by note." />
    <div className="editor-toolbar"><div className="toolbar-group"><button className={toolMode==="Select"?"tool-active":""} onClick={()=>setToolMode("Select")}>Select</button><button className={toolMode==="Draw"?"tool-active":""} onClick={()=>setToolMode("Draw")}>Draw</button><button className={toolMode==="Erase"?"tool-active":""} onClick={()=>setToolMode("Erase")}>Erase</button><button disabled title="Snap settings are coming with note editing">Snap: 1/8 <ChevronDown size={13}/></button><button className="tool-active" onClick={()=>{if(melodyPlaying){stopTransport();setMelodyPlaying(false);return} const ordered=active.slice().sort((a,b)=>Number(a.split('-')[1])-Number(b.split('-')[1]));const sequence=ordered.map(id=>noteToMidi(id.split('-')[0]));const positions=ordered.map(id=>Number(id.split('-')[1]));void startMelodyLoop(sequence,tempo,presetId,{brightness,release,velocity,duration:gate*(60/tempo/4),noteVelocities:ordered.map(id=>noteParams[id]?.velocity??velocity),noteGates:ordered.map(id=>noteParams[id]?.gate??gate)},positions).then(()=>setMelodyPlaying(true))}}>{melodyPlaying?'Stop melody':'Play melody'}</button><button onClick={()=>downloadMidi(active,tempo,velocity,gate,noteParams)}>Export MIDI</button><label className="import-sample midi-import">Import MIDI<input type="file" accept=".mid,.midi,audio/midi" onChange={event=>{const file=event.target.files?.[0];if(file)void importMidiFile(file).then(result=>{setActive(result.notes);setNoteParams(result.noteParams);setSelectedNote('');onVelocity(result.velocity);onGate(result.gate);if(result.bpm)onTempo(Math.max(40,Math.min(240,result.bpm)))}).catch(()=>window.alert('Could not read this MIDI file. Try a Standard MIDI file with PPQ timing.'));event.target.value=''}}/></label></div><div className="toolbar-group"><button onClick={()=>setOctave(Math.max(1,octave-1))}>−</button><strong>Octave {octave}</strong><button onClick={()=>setOctave(Math.min(7,octave+1))}>+</button></div></div>
    <div className="piano-note-controls"><label>VELOCITY <strong>{Math.round(velocity*127)}</strong><input type="range" min=".05" max="1" step=".01" value={velocity} onChange={event=>onVelocity(Number(event.target.value))}/></label><label>NOTE GATE <strong>{Math.round(gate*100)}%</strong><input type="range" min=".08" max="1.5" step=".02" value={gate} onChange={event=>onGate(Number(event.target.value))}/></label></div>{selectedNote&&<div className="piano-note-controls selected-note-controls"><strong>SELECTED NOTE · {selectedNote}</strong><label>NOTE VELOCITY <strong>{Math.round((noteParams[selectedNote]?.velocity??velocity)*127)}</strong><input type="range" min=".05" max="1" step=".01" value={noteParams[selectedNote]?.velocity??velocity} onChange={event=>setNoteParams(old=>({...old,[selectedNote]:{velocity:Number(event.target.value),gate:old[selectedNote]?.gate??gate}}))}/></label><label>NOTE LENGTH <strong>{Math.round((noteParams[selectedNote]?.gate??gate)*100)}%</strong><input type="range" min=".08" max="1.5" step=".02" value={noteParams[selectedNote]?.gate??gate} onChange={event=>setNoteParams(old=>({...old,[selectedNote]:{velocity:old[selectedNote]?.velocity??velocity,gate:Number(event.target.value)}}))}/></label><button onClick={()=>setNoteParams(old=>{const next={...old};delete next[selectedNote];return next})}>Reset note</button></div>}
    <div className="piano-editor"><div className="piano-keys">{notes.map((n,i)=><div className={i%2===0?'white-key':'black-key'} key={i}>{n}{octave-(i>3?1:0)}</div>)}</div><div className="piano-grid">{Array.from({length:8},(_,row)=><div className="piano-row" key={row}>{Array.from({length:16},(_,col)=>{const noteOctave=octave-(row>3?1:0);const id=`${notes[row]}${noteOctave}-${col}`;return <button key={col} className={`piano-cell ${active.includes(id)?'note-on':''} ${selectedNote===id?'selected-note-cell':''} ${col%4===0?'bar-line':''} ${transportStep===col?'playhead-cell':''}`} onClick={()=>{if(toolMode==='Select'){setSelectedNote(active.includes(id)?id:'');return}if(toolMode==='Erase'){setActive(old=>old.filter(x=>x!==id));setSelectedNote('');return}setSelectedNote(active.includes(id)?'':id);setActive(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);onNote(noteToMidi(notes[row]+String(noteOctave)))}} aria-label={`${notes[row]} note at step ${col+1}`}/>})}</div>)}</div></div>
    <div className="feature-note"><Music2 size={18}/><div><strong>Auditionable melody sketch</strong><span>Tap cells to audition synthesized notes, then use Play melody to loop the notes in step order at the session tempo.</span></div></div>
  </div>
}

function BeatWorkspace({onTrigger,tempo,steps,setSteps,swing,setSwing,transportStep}:{onTrigger:(voice:DrumVoice)=>void;transportStep:number;tempo:number;steps:Record<DrumVoice,number[]>;setSteps:(value:Record<DrumVoice,number[]>|((old:Record<DrumVoice,number[]>)=>Record<DrumVoice,number[]>))=>void;swing:number;setSwing:(value:number)=>void}) {
  const [exporting,setExporting]=useState(false)
  const lanes:DrumVoice[]=['Kick','Snare','Hat','OpenHat','Clap','Rim','Perc','Shaker']
  return <div className="workspace-page">
    <WorkspaceTitle eyebrow="RHYTHM PROGRAMMING" title="Beat Maker" subtitle="Lay down the pulse, then make it move." />
    <div className="beat-pattern-head"><div><strong>Pattern 01</strong><span>16-step sequence · 1 bar · {tempo} BPM</span></div><div className="toolbar-group"><button className="outline-button" onClick={()=>setSteps({Kick:[0,8],Snare:[4,12],Hat:[0,2,4,6,8,10,12,14],OpenHat:[7,15],Clap:[4,12],Rim:[],Perc:[3,11],Shaker:[2,6,10,14]})}>Reset pattern</button><button className="outline-button" disabled={exporting} onClick={async()=>{setExporting(true);try{const blob=await renderBeatPatternWav(tempo,steps,swing);const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='bumble-beat-pattern.wav';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1500)}catch{window.alert('WAV export failed in this browser.')}finally{setExporting(false)}}}>{exporting?'Rendering…':'Export WAV'}</button></div></div>
    <div className="swing-control"><label htmlFor="bumble-swing">SWING <strong>{Math.round(swing*100)}%</strong></label><input id="bumble-swing" aria-label="Drum swing" type="range" min="0" max=".7" step=".01" value={swing} onChange={event=>setSwing(Number(event.target.value))}/><span>Moves off-beat 16ths later for a looser groove.</span></div>
    <div className="step-sequencer"><div className="step-ruler"><span>CHANNEL</span>{Array.from({length:16},(_,i)=><span key={i}>{i+1}</span>)}</div>{lanes.map(lane=><div className="step-row" key={lane}><strong>{lane}</strong>{Array.from({length:16},(_,i)=><button key={i} className={`step-cell ${(steps[lane]??[]).includes(i)?'step-on '+lane.toLowerCase():''} ${i%4===0?'beat-start':''} ${transportStep===i?'playhead-cell':''}`} onClick={()=>{setSteps(old=>({...old,[lane]:(old[lane]??[]).includes(i)?(old[lane]??[]).filter(x=>x!==i):[...(old[lane]??[]),i]})); onTrigger(lane as DrumVoice)}} aria-label={`${lane} step ${i+1}`}/>)}</div>)}</div>
    <div className="feature-note"><Drum size={18}/><div><strong>Live drum voices are active</strong><span>Tap any step to audition kick, snare, hats, clap, rim, tuned percussion and shaker voices. Press Play in the transport to hear the expanded one-bar kit.</span></div></div>
  </div>
}


type PatternKind = 'Melody' | 'Drums'
const PATTERN_NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
const PATTERN_SCALE = [0,2,4,5,7,9,11]
const PATTERN_TEMPLATES = [
{id:'slow',name:'Slow emotional arpeggio',kind:'Melody',steps:[0,4,7,10,12,15],degrees:[0,2,4,2,1,4],detail:'Spacious notes with room for a vocal.'},
{id:'rolling',name:'Rolling arpeggio',kind:'Melody',steps:[0,2,4,6,8,10,12,14],degrees:[0,2,4,5,4,2,1,2],detail:'Even eighth-note movement.'},
{id:'broken',name:'Broken chord pulse',kind:'Melody',steps:[0,3,6,8,11,14],degrees:[0,2,4,1,3,5],detail:'Syncopated chord-tone movement.'},
{id:'late',name:'Late-night melody',kind:'Melody',steps:[0,5,7,11,14],degrees:[4,2,1,2,0],detail:'Sparse descending emotional phrasing.'},
{id:'triplet',name:'Triplet-inspired flow',kind:'Melody',steps:[0,3,5,8,11,13],degrees:[0,2,4,3,2,1],detail:'Rolling, lilting phrase.'},
{id:'pad',name:'Wide pad changes',kind:'Melody',steps:[0,4,8,12],degrees:[0,2,4,1],detail:'Long chord anchors for atmosphere.'},
{id:'pluck',name:'Staccato plucks',kind:'Melody',steps:[0,2,5,7,10,12,15],degrees:[0,4,2,5,4,2,1],detail:'Short, playful pluck movement.'},
{id:'bass',name:'808 bass phrase',kind:'Melody',steps:[0,6,8,11,14],degrees:[0,0,3,4,2],detail:'Root-led bass phrase with space.'},
{id:'four',name:'Four on the floor',kind:'Drums',steps:[0,4,8,12],detail:'Steady kick foundation.'},
{id:'half',name:'Half-time trap',kind:'Drums',steps:[0,10],detail:'Heavy half-time kick placement.'},
{id:'sync',name:'Syncopated bounce',kind:'Drums',steps:[0,3,7,10,14],detail:'Off-beat movement and bounce.'},
{id:'backbeat',name:'Classic backbeat',kind:'Drums',steps:[4,12],detail:'Strong second and fourth beat accents.'},
{id:'eighth',name:'Straight eighth hats',kind:'Drums',steps:[0,2,4,6,8,10,12,14],detail:'Consistent closed-hat pulse.'},
{id:'sixteenth',name:'Sixteenth hat roll',kind:'Drums',steps:Array.from({length:16},(_,i)=>i),detail:'Continuous sixteenth-note energy.'},
{id:'skip',name:'Skipped hats',kind:'Drums',steps:[0,2,5,6,8,11,12,15],detail:'Broken hats with gaps.'},
{id:'open',name:'Offbeat open hats',kind:'Drums',steps:[2,6,10,14],detail:'Open hat accents between kicks.'},
{id:'perc',name:'Syncopated percussion',kind:'Drums',steps:[3,7,11,15],detail:'Light percussion between main hits.'},
{id:'chord-stabs',name:'Offbeat chord stabs',kind:'Melody',steps:[2,6,10,14],degrees:[0,2,4,2],detail:'Short chord accents between the beats.'},
{id:'ascending',name:'Ascending lift',kind:'Melody',steps:[0,2,5,8,10,13],degrees:[0,1,2,4,5,6],detail:'Builds upward into a hook.'},
{id:'resolve',name:'Descending resolve',kind:'Melody',steps:[0,3,6,10,14],degrees:[5,4,2,1,0],detail:'A falling phrase that resolves home.'},
{id:'hook',name:'Syncopated hook',kind:'Melody',steps:[0,3,4,7,11,12,15],degrees:[0,2,4,3,2,1,0],detail:'A memorable off-grid melodic motif.'},
{id:'long-short',name:'Long-short phrasing',kind:'Melody',steps:[0,6,7,11,13],degrees:[0,3,2,4,1],detail:'Held notes followed by quick replies.'},
{id:'dotted',name:'Dotted pulse',kind:'Melody',steps:[0,3,6,9,12,15],degrees:[0,2,4,5,4,2],detail:'A repeating dotted rhythmic feel.'},
{id:'octave',name:'Octave bounce',kind:'Melody',steps:[0,4,6,8,12,14],degrees:[0,7,0,7,2,7],detail:'Alternates low roots and octave lifts.'},
{id:'sparse',name:'Three-note space',kind:'Melody',steps:[0,7,13],degrees:[0,4,2],detail:'Minimal notes with lots of breathing room.'},
{id:'flourish',name:'Sixteenth flourish',kind:'Melody',steps:[0,1,3,4,6,7,9,12,14],degrees:[0,1,2,4,3,2,4,5,4],detail:'Quick decorative runs between anchors.'},
{id:'rolling-chords',name:'Rolling chord cascade',kind:'Melody',steps:[0,2,4,7,9,11,14],degrees:[0,2,4,6,4,2,1],detail:'Flowing chord tones across the bar.'},
{id:'drill-kick',name:'Drill kick bounce',kind:'Drums',steps:[0,5,7,10,13],detail:'Uneven low-end accents with forward motion.'},
{id:'bounce-kick',name:'Bouncy kick',kind:'Drums',steps:[0,3,8,11,14],detail:'A playful syncopated low-end groove.'},
{id:'half-snare',name:'Half-time snare',kind:'Drums',steps:[8],detail:'A single strong backbeat anchor.'},
{id:'double-snare',name:'Double snare accents',kind:'Drums',steps:[4,7,12,15],detail:'Extra snare pickups and responses.'},
{id:'triplet-hats',name:'Triplet hat accents',kind:'Drums',steps:[0,3,5,8,11,13],detail:'Rolling triplet-inspired hat accents.'},
{id:'stutter-hats',name:'Stutter hat bursts',kind:'Drums',steps:[0,1,2,6,8,9,10,14,15],detail:'Short stutters and quick bursts.'},
{id:'open-sync',name:'Syncopated open hats',kind:'Drums',steps:[3,7,11,14],detail:'Open hat accents with unexpected gaps.'},
{id:'shaker-pulse',name:'Shaker pulse',kind:'Drums',steps:[0,2,3,6,8,10,11,14],detail:'A moving shaker with subtle skips.'},
{id:'rim-ghost',name:'Rim ghost notes',kind:'Drums',steps:[3,7,11,14],detail:'Light rim accents around the backbeat.'},
{id:'fill-roll',name:'End-of-bar fill',kind:'Drums',steps:[0,4,8,12,13,14,15],detail:'A simple build into the next bar.'}
]
const PATTERN_DRUMS:DrumVoice[]=['Kick','Snare','Hat','OpenHat','Clap','Rim','Perc','Shaker']
function PatternLibraryWorkspace({presetId,onPreset,onAdd,onNotice}:{presetId:string;onPreset:(id:string)=>void;onAdd:(clip:PatternClip)=>void;onNotice:(message:string)=>void}) {
 const [kind,setKind]=useState<'Melody'|'Drums'>('Melody')
 const [stage,setStage]=useState<'Browse'|'Templates'>('Browse')
 const [target,setTarget]=useState('All instruments')
 const [template,setTemplate]=useState('slow')
 const [key,setKey]=useState('C')
 const [octave,setOctave]=useState(4)
 const [variation,setVariation]=useState(0)
 const [previewing,setPreviewing]=useState(false)
 const [samples,setSamples]=useState<StoredSample[]>([])
 const timers=useRef<number[]>([])
 useEffect(()=>{let live=true;void listSamples().then(items=>{if(live)setSamples(items)});return()=>{live=false}},[])
 const stopPreview=()=>{timers.current.forEach(id=>window.clearTimeout(id));timers.current=[];setPreviewing(false)}
 useEffect(()=>()=>{timers.current.forEach(id=>window.clearTimeout(id))},[])
 const patterns=PATTERN_TEMPLATES.filter(item=>item.kind===kind)
 const active=patterns.find(item=>item.id===template)??patterns[0]
 const drumVoices:DrumVoice[]=['Kick','Snare','Hat','OpenHat','Clap','Rim','Perc','Shaker']
 const presets=INSTRUMENT_PRESETS
 const preset=presets.find(item=>item.id===presetId)??{name:samples.find(item=>'sample:'+item.id===presetId)?.name??'Imported sample',family:'Sample',character:'Your imported sound'} as typeof presets[number]
 const noteFor=(degree:number)=>{const scale=[0,2,4,5,7,9,11];const roots=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];const midi=roots.indexOf(key)+scale[degree%7]+Math.floor(degree/7)*12+octave*12;return {midi,label:roots[midi%12]+(Math.floor(midi/12)-1)}}
 const generated=active.steps.map((step,index)=>{const random=Math.abs(Math.sin((variation+1)*127.1+(index+1)*311.7)*43758.5453);const shift=Math.floor((random-Math.floor(random))*7)-3;return (step+shift+16)%16}).sort((a,b)=>a-b)
 const degrees=(active as {degrees?:number[]}).degrees??generated.map((_,i)=>i%5)
 const notes=generated.map((step,index)=>({step,...noteFor(degrees[index]??0)}))
 const preview=()=>{
  stopPreview();setPreviewing(true)
  const stepMs=60000/120/4
  for(let step=0;step<16;step++){const at=step*stepMs;const id=window.setTimeout(()=>{if(kind==='Drums'){if(target==='All instruments'){const kit:Record<DrumVoice,number[]>={Kick:generated,Snare:[4,12],Hat:[0,2,4,6,8,10,12,14],OpenHat:[7,15],Clap:[],Rim:[],Perc:[3,11],Shaker:[2,6,10,14]};(Object.keys(kit) as DrumVoice[]).forEach(voice=>{if(kit[voice].includes(step))void triggerDrum(voice)})}else if(generated.includes(step))void triggerDrum(target as DrumVoice)}else{const note=notes.find(item=>item.step===step);if(note)void playInstrumentNote(note.midi,presetId,.76,.22)}} ,at);timers.current.push(id)}
  timers.current.push(window.setTimeout(()=>setPreviewing(false),stepMs*17))
 }
 const add=()=>{
  stopPreview()
  const clip:PatternClip=kind==='Melody'?{id:'pattern-'+Date.now(),name:preset.name+' · '+active.name,bar:0,kind,presetId,notes:notes.map(item=>item.midi),steps:notes.map(item=>item.step),velocity:.76,brightness:.55,release:.55}:target==='All instruments'?{id:'pattern-'+Date.now(),name:'Full kit · '+active.name,bar:0,kind,drumPattern:{Kick:generated,Snare:[4,12],Hat:[0,2,4,6,8,10,12,14],OpenHat:[7,15],Clap:[],Rim:[],Perc:[3,11],Shaker:[2,6,10,14]},velocity:.85}:{id:'pattern-'+Date.now(),name:target+' · '+active.name,bar:0,kind,drumVoice:target as DrumVoice,drumSteps:generated,velocity:.85}
  onAdd(clip)
 }
 return <div className="workspace-page pattern-library-page">
  <WorkspaceTitle eyebrow="SOUND & RHYTHM EXPLORER" title={stage==='Browse'?'Choose a sound.':active.name} subtitle={stage==='Browse'?'Tap any instrument or drum to open its rhythm and phrase templates. Preview each pattern before adding it to your production.':'Explore variations, audition the actual sound, then add your chosen pattern to the arrangement.'}/>
  <div className="pattern-mode-switch"><button className={kind==='Melody'?'tool-active':''} onClick={()=>{stopPreview();setKind('Melody');setTarget('All instruments');setStage('Browse')}}>Instruments & melodies</button><button className={kind==='Drums'?'tool-active':''} onClick={()=>{stopPreview();setKind('Drums');setTarget('All instruments');setStage('Browse')}}>Beats & percussion</button></div>
  {stage==='Browse'?<>{kind==='Melody'?<><div className="pattern-controls"><label>FILTER BY FAMILY<select value={target} onChange={e=>setTarget(e.target.value)}>{['All instruments','Piano','Guitar','Keys','Strings','Pad','Pluck','Bass','Lead'].map(x=><option key={x}>{x}</option>)}</select></label></div><div className="pattern-sound-grid">{presets.filter(p=>target==='All instruments'||p.family===target).map(p=><button key={p.id} className={'pattern-sound-card '+(p.id===presetId?'instrument-selected':'')} onClick={()=>{onPreset(p.id);setTemplate('slow');setStage('Templates')}}><span className={'instrument-card-icon family-'+p.family.toLowerCase()}><AudioWaveform size={20}/></span><strong>{p.name}</strong><small>{p.family} · {p.character}</small><span className="pattern-open">CHOOSE RHYTHMS →</span></button>)}{samples.map(sample=><button key={sample.id} className={'pattern-sound-card '+(presetId==='sample:'+sample.id?'instrument-selected':'')} onClick={()=>{onPreset('sample:'+sample.id);setTemplate('slow');setStage('Templates')}}><span className="instrument-card-icon family-pluck"><FileAudio size={20}/></span><strong>{sample.name}</strong><small>Imported audio · {(sample.size/1048576).toFixed(1)} MB</small><span className="pattern-open">CHOOSE RHYTHMS →</span></button>)}</div></>:<><div className="pattern-controls"><label>DRUM VOICE<select value={target} onChange={e=>setTarget(e.target.value)}>{['All instruments',...drumVoices].map(x=><option key={x}>{x}</option>)}</select></label></div><div className="pattern-sound-grid"><button className="pattern-sound-card" onClick={()=>{setTarget('All instruments');setTemplate('four');setStage('Templates')}}><span className="instrument-card-icon family-bass"><Drum size={20}/></span><strong>Complete drum kit</strong><small>Kick, snare, hats and percussion playing together</small><span className="pattern-open">CHOOSE FULL BEATS →</span></button>{drumVoices.map(voice=><button key={voice} className="pattern-sound-card" onClick={()=>{setTarget(voice);setTemplate(voice==='Kick'?'four':voice==='Snare'?'backbeat':voice==='Hat'?'eighth':voice==='OpenHat'?'open':'perc');setStage('Templates')}}><span className="instrument-card-icon family-bass"><Drum size={20}/></span><strong>{voice}</strong><small>Individual {voice.toLowerCase()} rhythm patterns</small><span className="pattern-open">CHOOSE RHYTHMS →</span></button>)}</div></>}</>:<><button className="outline-button" onClick={()=>{stopPreview();setStage('Browse')}}>← Back to sounds</button><div className="instrument-feature"><div className="instrument-feature-copy"><span className="section-overline">SELECTED SOUND</span><h2>{kind==='Melody'?preset.name:target}</h2><p>{kind==='Melody'?preset.family+' · '+preset.character:'Choose a rhythm for this individual drum voice.'}</p><span className="instrument-family">{kind==='Melody'?'MELODY · CHORDS · ARPEGGIOS':'DRUM RHYTHM · 16 STEPS'}</span></div><div className="instrument-feature-actions"><button className={previewing?'tool-active':''} onClick={preview}>{previewing?'Previewing…':'▶ Preview rhythm'}</button><button onClick={stopPreview}>Stop</button></div></div>
  <div className="pattern-controls">{kind==='Melody'&&<><label>KEY<select value={key} onChange={e=>setKey(e.target.value)}>{['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'].map(x=><option key={x}>{x}</option>)}</select></label><label>PITCH / OCTAVE<select value={octave} onChange={e=>setOctave(Number(e.target.value))}>{[1,2,3,4,5,6,7].map(x=><option key={x} value={x}>Octave {x}</option>)}</select></label></>}</div>
  <div className="instrument-library-head"><div><span className="section-overline">RHYTHM TEMPLATES</span><h2>{patterns.length} starting templates · unlimited variations</h2></div><button className="outline-button" onClick={()=>setVariation(v=>v+1)}>Generate variation #{variation+1}</button></div>
  <div className="pattern-template-grid">{patterns.map(item=><button key={item.id} className={'pattern-template '+(template===item.id?'instrument-selected':'')} onClick={()=>{stopPreview();setTemplate(item.id);setVariation(0)}}><strong>{item.name}</strong><span>{item.detail}</span><small>{item.steps.length} events · 1 bar</small></button>)}</div>
  <div className="pattern-preview-panel"><div className="instrument-library-head"><div><span className="section-overline">LIVE PATTERN PREVIEW</span><h2>{active.name}</h2></div><span className="instrument-library-note">{kind==='Melody'?key+' · octave '+octave:'Voice: '+target}</span></div><div className="pattern-step-preview">{Array.from({length:16},(_,i)=><div key={i} className={'pattern-preview-step '+(generated.includes(i)?'active':'')}><span>{i+1}</span><i/></div>)}</div>{kind==='Melody'&&<div className="pattern-note-preview">{notes.map((item,i)=><span key={i}>{item.label}</span>)}</div>}<div className="instrument-feature-actions"><button className="outline-button" onClick={preview}>▶ Hear this pattern</button><button className="tool-active" onClick={add}>＋ Add to Studio</button></div></div>
  </>}
  <div className="feature-note"><Sparkles size={18}/><div><strong>Endless pattern exploration</strong><span>Choose from curated musical ideas, then generate variations by shifting accents and timing. The templates are starting points; the Studio remains fully editable after adding a pattern.</span></div></div>
 </div>
}

function WorkspaceTitle({eyebrow,title,subtitle}:{eyebrow:string;title:string;subtitle:string}) {
  return <div className="workspace-title"><span className="section-overline">{eyebrow}</span><h1>{title}</h1><p>{subtitle}</p></div>
}




function audioBufferToWav(buffer:AudioBuffer) {
  const channels=buffer.numberOfChannels
  const frames=buffer.length
  const bytesPerSample=2
  const dataSize=frames*channels*bytesPerSample
  const output=new ArrayBuffer(44+dataSize)
  const view=new DataView(output)
  const write=(offset:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(offset+i,value.charCodeAt(i))}
  write(0,'RIFF'); view.setUint32(4,36+dataSize,true); write(8,'WAVE'); write(12,'fmt ')
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,channels,true)
  view.setUint32(24,buffer.sampleRate,true); view.setUint32(28,buffer.sampleRate*channels*bytesPerSample,true)
  view.setUint16(32,channels*bytesPerSample,true); view.setUint16(34,16,true); write(36,'data'); view.setUint32(40,dataSize,true)
  const channelData=Array.from({length:channels},(_,channel)=>buffer.getChannelData(channel))
  let offset=44
  for(let frame=0;frame<frames;frame++)for(let channel=0;channel<channels;channel++){
    const sample=Math.max(-1,Math.min(1,channelData[channel][frame]))
    view.setInt16(offset,sample<0?sample*0x8000:sample*0x7fff,true);offset+=2
  }
  return new Blob([output],{type:'audio/wav'})
}

function RecordingWorkspace() {
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const chunks = useRef<Blob[]>([])
  const [recording,setRecording] = useState(false)
  const [recordingUrl,setRecordingUrl] = useState('')
  const [recordingBlob,setRecordingBlob] = useState<Blob|null>(null)
  const [message,setMessage] = useState('Allow microphone access to capture a vocal or instrument take.')
  const start = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setMessage('This browser does not support microphone recording. Try the latest Chrome browser over HTTPS.')
        return
      }
      if (recordingUrl) URL.revokeObjectURL(recordingUrl)
      setRecordingUrl('')
      setRecordingBlob(null)
      stream.current = await navigator.mediaDevices.getUserMedia({audio:true})
      chunks.current = []
      const media = new MediaRecorder(stream.current)
      recorder.current = media
      media.ondataavailable = event => { if(event.data.size) chunks.current.push(event.data) }
      media.onstop = async () => {
        const blob = new Blob(chunks.current,{type:media.mimeType || 'audio/webm'})
        try {
          const context = new AudioContext()
          const decoded = await context.decodeAudioData(await blob.arrayBuffer())
          const wav = audioBufferToWav(decoded)
          setRecordingBlob(wav)
          setRecordingUrl(URL.createObjectURL(wav))
          await context.close()
          setMessage('Take captured and converted to WAV. Preview it below or save it to your device.')
        } catch {
          setRecordingBlob(blob)
          setRecordingUrl(URL.createObjectURL(blob))
          setMessage('Take captured. WAV conversion was unavailable, so save the browser audio file below.')
        }
        stream.current?.getTracks().forEach(track=>track.stop())
        stream.current = null
      }
      media.start()
      setRecording(true)
      setMessage('Recording in progress — speak or play your instrument.')
    } catch {
      setMessage('Microphone access was blocked or unavailable. Check browser permissions and try again.')
    }
  }
  const stop = () => {
    if(recorder.current?.state==='recording') recorder.current.stop()
    setRecording(false)
  }
  useEffect(()=>()=>{ if(recorder.current?.state==='recording') recorder.current.stop(); stream.current?.getTracks().forEach(track=>track.stop()); if(recordingUrl) URL.revokeObjectURL(recordingUrl) },[recordingUrl])
  return <div className="workspace-page">
    <WorkspaceTitle eyebrow="CAPTURE A TAKE" title="Recording" subtitle="Capture a vocal, guitar part or idea from your device microphone." />
    <div className="record-panel">
      <div className={'record-indicator '+(recording?'recording':'')} />
      <strong>{recording?'Recording your take':'Ready to record'}</strong>
      <p>{message}</p>
      <button className="record-action" onClick={recording?stop:()=>{void start()}}>{recording?'Stop recording':'Start recording'}</button>
      {recordingUrl && <div className="record-playback"><button className="outline-button" onClick={()=>{if(recordingBlob)void playAudioFile(new File([recordingBlob],'bumble-vocal-take.wav',{type:recordingBlob.type}),'vocals')}}>Play through vocal channel</button><button className="outline-button" onClick={()=>{if(recordingBlob)void (async()=>{try{const file=new File([recordingBlob],'Vocal take '+new Date().toISOString().slice(0,10)+'.wav',{type:recordingBlob.type||'audio/wav'});const saved=await saveSample(file);await registerInstrumentSample(saved.id,saved.blob);setMessage('Take saved to your local sample library. Add it as an arrangement sample lane or load it as an instrument.')}catch{setMessage('Could not save this take to the local sample library.')}})()}}>Add take to sample library</button><a href={recordingUrl} download="bumble-take.wav">Save WAV take</a></div>}
    </div>
    <div className="feature-note"><Mic2 size={18}/><div><strong>Microphone capture is active</strong><span>Recordings are currently saved as downloadable takes on this device. Multitrack placement and project-linked take management are still being built.</span></div></div>
  </div>
}

function MixerWorkspace({volume,onVolume,channels,onChannel,sends,onSends}:{volume:number;onVolume:(value:number)=>void;channels:Record<string,{volume:number;pan:number;muted:boolean}>;onChannel:(name:'drums'|'instruments'|'samples'|'vocals',patch:Partial<{volume:number;pan:number;muted:boolean}>)=>void;sends:{reverb:number;delay:number};onSends:(value:{reverb:number;delay:number})=>void}) {
  const names:[ 'drums'|'instruments'|'samples'|'vocals',string,string][]=[['drums','DRUMS','Percussion bus'],['instruments','INSTRUMENTS','Synths and keys'],['samples','SAMPLES','Imported audio'],['vocals','VOCALS','Recording playback']]
  return <div className="workspace-page">
    <WorkspaceTitle eyebrow="OUTPUT & LEVELS" title="Mixer" subtitle="Shape the balance and stereo placement of your studio buses." />
    <div className="mixer-console mixer-console-wide">
      {names.map(([id,label,detail])=>{const channel=channels[id]??{volume:1,pan:0,muted:false};return <div className={`mixer-channel mixer-strip ${channel.muted?'channel-muted':''}`} key={id}>
        <span className="mixer-channel-label">{label}</span><div className="mixer-meter"><i style={{height:`${Math.round(channel.volume/1.5*100)}%`}} /></div>
        <strong>{Math.round(channel.volume*100)}%</strong>
        <input aria-label={label+" volume"} type="range" min="0" max="1.5" step=".01" value={channel.volume} onChange={event=>onChannel(id,{volume:Number(event.target.value)})}/>
        <label className="mixer-pan-label">PAN <span>{channel.pan===0?'C':channel.pan<0?`L ${Math.round(-channel.pan*100)}`:`R ${Math.round(channel.pan*100)}`}</span></label>
        <input aria-label={label+" pan"} type="range" min="-1" max="1" step=".01" value={channel.pan} onChange={event=>onChannel(id,{pan:Number(event.target.value)})}/>
        <button className={channel.muted?'tool-active':''} onClick={()=>onChannel(id,{muted:!channel.muted})}>{channel.muted?'MUTED':'MUTE'}</button><span className="mixer-channel-foot">{detail}</span>
      </div>})}
      <div className="mixer-channel mixer-strip master-strip"><span className="mixer-channel-label">MASTER</span><div className="mixer-meter"><i style={{height:`${Math.round(volume*100)}%`}} /></div><strong>{Math.round(volume*100)}%</strong><input aria-label="Master output volume" type="range" min="0" max="1" step=".01" value={volume} onChange={event=>onVolume(Number(event.target.value))}/><span className="mixer-channel-foot">STEREO OUT</span></div>
    </div>
    <div className="mixer-effects"><div><span className="section-overline">GLOBAL SEND EFFECTS</span><h2>Space & repeats</h2><p>Shared reverb and tempo-independent delay returns.</p></div><label>REVERB SEND <strong>{Math.round(sends.reverb*100)}%</strong><input type="range" min="0" max="1" step=".01" value={sends.reverb} onChange={event=>onSends({...sends,reverb:Number(event.target.value)})}/></label><label>DELAY SEND <strong>{Math.round(sends.delay*100)}%</strong><input type="range" min="0" max="1" step=".01" value={sends.delay} onChange={event=>onSends({...sends,delay:Number(event.target.value)})}/></label></div>
    <div className="feature-note"><SlidersHorizontal size={18}/><div><strong>Independent stereo buses are connected</strong><span>Drums, instruments, imported samples and vocal playback each have separate level, pan and mute controls. The master fader remains the final output control.</span></div></div>
  </div>
}
function ComingWorkspace({title,description,detail,icon:Icon}:{title:string;description:string;detail:string;icon:IconType}) {
  return <div className="workspace-page coming-page"><div className="coming-icon"><Icon size={28}/></div><WorkspaceTitle eyebrow="PRODUCTION WORKSPACE" title={title} subtitle={description}/><div className="coming-panel"><div className="coming-wave"><AudioWaveform size={34}/></div><div><strong>This workspace is on the production roadmap</strong><p>{detail}</p><span className="planned-pill">PLANNED MILESTONE</span></div></div></div>
}

export default App
