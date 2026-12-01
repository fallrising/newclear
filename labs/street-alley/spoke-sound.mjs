// All sounds originate in this AudioContext. Starting the walk is the audio gesture.
export function streetSound(){
  let ctx,rain,drums,rolling,timer=0;
  function loop(type,frequency){
    const gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination);
    if(type==='noise'){
      const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buf.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=frequency;
      src.buffer=buf;src.loop=true;src.connect(filter).connect(gain);src.start();
    }else{
      const osc=ctx.createOscillator();osc.type=type;osc.frequency.value=frequency;osc.connect(gain);osc.start();
    }
    return gain.gain;
  }
  function note(hz,length=.24,volume=.07,pan=0){
    if(ctx?.state!=='running')return;
    const osc=ctx.createOscillator(),gain=ctx.createGain(),panner=ctx.createStereoPanner();
    panner.pan.value=Math.max(-1,Math.min(1,pan));osc.frequency.value=hz;
    gain.gain.setValueAtTime(.001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(volume,ctx.currentTime+.012);
    gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+length);
    osc.connect(gain).connect(panner).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+length+.02);
    osc.onended=()=>{osc.disconnect();gain.disconnect();panner.disconnect();};
  }
  return {
    async start(){
      if(!ctx){
        ctx=new AudioContext();rain=loop('noise',1400);drums=loop('sine',78);rolling=loop('noise',620);
      }
      await ctx.resume();
    },
    pause(){if(ctx?.state==='running')void ctx.suspend();},
    note,
    update(dt,time,shelter,washer,speed,bell,pan){
      if(ctx?.state!=='running')return;
      rain.setTargetAtTime(shelter?.035:.065,ctx.currentTime,.12);
      drums.setTargetAtTime(washer*(.053+.025*Math.sin(time*8)),ctx.currentTime,.13);
      rolling.setTargetAtTime(speed*.020,ctx.currentTime,.1);
      timer-=dt;
      if(timer<=0){timer=bell?.72:1.75;note(bell?702:1130,bell?.46:.09,bell?.095:.012,pan);if(bell)note(1065,.34,.037,pan);}
    }
  };
}
