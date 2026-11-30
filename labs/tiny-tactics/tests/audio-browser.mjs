import {writeFile} from 'node:fs/promises';

// Tap only nodes actually routed to the browser's native destination. The extra
// branch records the rendered mix and returns silence to avoid doubling output.
export function installAudioProbe() {
  const probe={lengths:[],rate:0,peak:0,recording:[],contexts:0};
  window.audioProbe=probe;
  const taps=new WeakMap();
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(destination,...args) {
    const result=connect.call(this,destination,...args);
    if (!(this instanceof AudioBufferSourceNode) || destination!==this.context.destination) return result;
    const ctx=this.context;
    let tap=taps.get(ctx);
    if (!tap) {
      tap=ctx.createScriptProcessor(1024,1,1);
      probe.rate=ctx.sampleRate;
      probe.contexts++;
      probe.lastContext=ctx;
      tap.onaudioprocess=event=>{
        const samples=event.inputBuffer.getChannelData(0);
        for (const sample of samples) {
          probe.peak=Math.max(probe.peak,Math.abs(sample));
          if (probe.peak>.001 && probe.recording.length<ctx.sampleRate*2) probe.recording.push(sample);
        }
      };
      connect.call(tap,destination);
      taps.set(ctx,tap);
    }
    probe.lengths.push(Math.round(this.buffer.duration*1000));
    connect.call(this,tap);
    return result;
  };
}

export async function saveCombatAudio(page) {
  const {rate,recording}=await page.evaluate(()=>({rate:audioProbe.rate,recording:audioProbe.recording}));
  const wav=Buffer.alloc(44+recording.length*2);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  recording.forEach((sample,i)=>wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,sample))*32767),44+i*2));
  await writeFile('evidence/combat.wav',wav);
}
