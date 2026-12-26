// One local synth, opened only by a trusted gesture. No files or network requests.
type Cue="rotate"|"place"|"success"|"error";
let audio:AudioContext|undefined;
const voices=new Set<OscillatorNode>();
export function stopGameAudio(){for(const voice of voices){try{voice.stop();}catch{/* Already silent. */}}voices.clear();}
const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const notes:Record<Cue,readonly number[]>={rotate:[440,540],place:[340],success:[440,554.37,659.25],error:[300,250]};
export function primeGameAudio(event:Event,muted:boolean){
 if(!event.isTrusted||muted||reduced())return;
 try{
  const Audio=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(Audio){audio??=new Audio();if(audio.state==="suspended")void audio.resume().catch(()=>{});}
 }catch{/* Optional feedback must never affect game state. */}
}
export function gameCue(cue:Cue,muted:boolean){
 if(muted||reduced()||audio?.state!=="running")return;
 try{
  const ctx=audio;
  notes[cue].forEach((frequency,i)=>{
   const start=ctx.currentTime+i*.046,end=start+(cue==="success"?.18:.105);
   const voice=ctx.createOscillator(),gain=ctx.createGain();
   voice.type="sine";voice.frequency.value=frequency;
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(cue==="success"?.024:.034,start+.013);
   gain.gain.exponentialRampToValueAtTime(.0001,end);
   voice.connect(gain);gain.connect(ctx.destination);voices.add(voice);voice.onended=()=>{voices.delete(voice);voice.disconnect();gain.disconnect();};
   voice.start(start);voice.stop(end);
  });
 }catch{/* Audio support is optional. */}
}
