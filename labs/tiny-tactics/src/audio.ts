import type {Fighter, Game, Hit, Outcome} from './rules.ts';
import {synthesize, type Cue} from './tones.ts';

// Multiple simultaneous hits share one attack and one impact.
export function attackCue(hits:readonly Hit[], fighters:readonly Fighter[]) {
  let lead:Hit|undefined;
  for (const hit of hits) {
    if (!lead || hit.damage>lead.damage || (hit.damage===lead.damage && hit.from<lead.from)) lead=hit;
  }
  return lead ? fighters.find(f=>f.id===lead.from)?.kind : undefined;
}
export function resultCue(result:NonNullable<Game['result']>):Outcome {
  if (result.ending==='victory') return 'win';
  if (result.ending==='defeat') return 'loss';
  return result.outcome;
}

type SoundState='off'|'starting'|'on'|'unavailable';
export class BattleAudio {
  private ctx:AudioContext|null=null;
  private buffers=new Map<Cue,AudioBuffer>();
  private voices=new Set<AudioBufferSourceNode>();
  private notify:(state:SoundState)=>void;

  constructor(notify:(state:SoundState)=>void) {
    this.notify=notify;
    notify(typeof AudioContext==='function'?'off':'unavailable');
  }

  async toggle() {
    if (this.ctx) {
      this.release('off');
      return;
    }
    let ctx:AudioContext|null=null;
    try {
      ctx=new AudioContext();
      this.ctx=ctx;
      this.notify('starting');
      await ctx.resume();
      if (ctx!==this.ctx) return;
      if (ctx.state!=='running') { this.release('off'); return; }
      ctx.onstatechange=()=>{
        if (this.ctx===ctx && ctx?.state!=='running') this.release('off');
      };
      this.notify('on');
    } catch {
      if (this.ctx===ctx) this.release('unavailable');
    }
  }

  stop() {
    for (const voice of this.voices) {
      voice.stop();
      voice.disconnect();
    }
    this.voices.clear();
  }

  private release(state:SoundState) {
    this.stop();
    const ctx=this.ctx;
    this.ctx=null;
    this.buffers.clear();
    if (ctx) {
      ctx.onstatechange=null;
      if (ctx.state!=='closed') void ctx.close().catch(()=>{ /* Already detached. */ });
    }
    this.notify(state);
  }

  private play(cue:Cue,delay=0) {
    const ctx=this.ctx;
    if (!ctx || ctx.state!=='running') return;
    try {
      let buffer=this.buffers.get(cue);
      if (!buffer) {
        const samples=synthesize(cue,ctx.sampleRate);
        buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);
        buffer.getChannelData(0).set(samples);
        this.buffers.set(cue,buffer);
      }
      const voice=ctx.createBufferSource();
      voice.buffer=buffer;
      voice.connect(ctx.destination);
      voice.onended=()=>{voice.disconnect();this.voices.delete(voice);};
      voice.start(ctx.currentTime+delay);
      this.voices.add(voice);
    } catch {
      this.release('unavailable');
    }
  }

  clash(hits:readonly Hit[], fighters:readonly Fighter[]) {
    if (!this.ctx || this.voices.size>2) return;
    const cue=attackCue(hits,fighters);
    if (cue) {
      this.play(cue);
      this.play('impact',.045);
    }
  }

  settle(result:NonNullable<Game['result']>) {
    this.stop();
    this.play(resultCue(result));
  }
}
