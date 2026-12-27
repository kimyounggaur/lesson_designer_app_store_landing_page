// Short synthetic pitches for harmony education; all examples use the same instrument.
export function frequency(midi) { return 440 * 2 ** ((midi - 69) / 12); }
export function createAudio({getMuted=()=>false,onError=()=>{}}={}) {
  let context, generation=0, running=[], timer=0;
  const stop = () => {
    generation++;
    clearTimeout(timer);
    for (const {osc,gain} of running) {
      try { gain.gain.cancelScheduledValues(context.currentTime); gain.gain.setTargetAtTime(0.0001,context.currentTime,.015); osc.stop(context.currentTime+.06); } catch {}
    }
    running=[];
  };
  async function unlock() {
    try {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) throw Error('audio unavailable');
      context ||= new AudioContext();
      if (context.state !== 'running') await context.resume();
      return context.state === 'running';
    } catch { onError('이 기기에서는 소리를 재생할 수 없어요. 음이름으로 학습할 수 있습니다.'); return false; }
  }
  async function play(frames, {onFrame=()=>{},onEnd=()=>{}}={}) {
    stop();
    const serial=generation;
    if(getMuted() || !Array.isArray(frames) || !frames.length) return false;
    if(!await unlock() || serial!==generation || getMuted()) return false;
    const normalized=frames.map(f=>({notes:[...new Set(f.notes||[])].filter(n=>Number.isInteger(n)&&n>=0&&n<=127),label:f.label||''})).filter(f=>f.notes.length);
    if(!normalized.length)return false;
    const span=1.14, duration=.92, start=context.currentTime+.025;
    for (const [i,frame] of normalized.entries()) {
      const t=start+i*span;
      const level=.15/Math.sqrt(frame.notes.length);
      for (const n of frame.notes) {
        const osc=context.createOscillator(), gain=context.createGain();
        osc.type='triangle';osc.frequency.value=frequency(n);
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.linearRampToValueAtTime(level,t+.018);
        gain.gain.exponentialRampToValueAtTime(level*.6,t+.24);
        gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
        osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+duration+.02);
        const voice={osc,gain};running.push(voice);
        osc.onended=()=>{running=running.filter(v=>v!==voice);osc.disconnect();gain.disconnect();};
      }
    }
    let index=0;
    function announceFrame() {
      if(serial!==generation)return;
      if(index>=normalized.length){onEnd();return;}
      onFrame(normalized[index],index++);
      timer=setTimeout(announceFrame,span*1000);
    }
    announceFrame();
    return true;
  }
  return {unlock,play,stop};
}
