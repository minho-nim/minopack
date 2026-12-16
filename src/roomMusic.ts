export const genres=["벨","재즈","로파이","피아노"] as const;
export type Genre=typeof genres[number];

// Original eight-bar phrases, with the bass and upper voices arranged separately.
const harmony=[
 [38,54,57,61,64],[35,50,54,57,61],[31,47,50,54,57],[33,49,55,59,62],
 [42,52,57,61,64],[35,50,56,59,62],[40,50,55,59,62],[33,49,55,59,64]
];
const theme=[2,3,4,3,1,3,2,1,3,4,2,1,2,3,1,2];

export function startMusic(ctx:AudioContext,volume:number,slow:boolean,pulse:(strength:number)=>void,genre:Genre){
 const output=ctx.createGain();
 output.gain.value=volume/100;
 output.connect(ctx.destination);
 const echo=ctx.createDelay();
 const send=ctx.createGain();
 echo.delayTime.value=.29;
 send.gain.value=.13;
 echo.connect(send).connect(output);
 const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.18),ctx.sampleRate);
 const samples=noise.getChannelData(0);
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
 function tone(pitch:number,at:number,duration:number,strength:number,partial=1){
   const osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type=genre==="로파이"&&partial===1?"triangle":"sine";
   osc.frequency.value=440*2**((pitch-69)/12)*partial;
   gain.gain.setValueAtTime(0,at);
   gain.gain.linearRampToValueAtTime(strength,at+(genre==="벨" ? .08:.009));
   gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
   osc.connect(gain).connect(output);
   if(pitch>=50)gain.connect(echo);
   osc.start(at);osc.stop(at+duration+.02);
 }
 function key(pitch:number,at:number,gain:number){
   tone(pitch,at,genre==="피아노"?2.8:1.75,gain);
   tone(pitch,at,.87,gain*.27,2.003);
   if(genre==="피아노")tone(pitch,at,.42,gain*.15,3.012);
 }
 function brush(at:number,snare:boolean){
   const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
   source.buffer=noise;
   filter.type="bandpass";
   filter.frequency.value=snare?1550:6500;
   gain.gain.setValueAtTime(snare ? .052:.016,at);
   gain.gain.exponentialRampToValueAtTime(.0001,at+(snare ? .17:.09));
   source.connect(filter).connect(gain).connect(output);
   source.start(at);
 }
 let next=ctx.currentTime+.025,step=0,timer=0;
 function play(){
   const bar=Math.floor(step/8)%8,beat=step%8,c=harmony[bar];
   const top=c[theme[(step+bar*3)%theme.length]]+12;
   const jazz=genre==="재즈";
   if(genre==="벨"){
     tone(c[[0,2,3,1,4,3,2,1][beat]]+12-(slow?12:0),next,3,.054);
   }else if(genre==="피아노"){
     if(!beat)key(c[0],next,.072);
     key(beat%4===0?top:c[[1,1,2,3,2,3,4,2][beat]],next,beat%4===0 ? .068:.038);
   }else{
     if(beat%2===0&&(jazz||beat%4===0))tone(c[0]+(beat===4?7:0),next,1.3,.095);
     if(beat===0||beat===(jazz?5:3))c.slice(1).forEach((n,i)=>key(n,next+.012*i,.029));
     if(beat===2||beat===6||beat===7)key(top,next,.043);
     if(!jazz&&beat%4===0)tone(31,next,.29,.12);
     if(beat%2===1||beat%4===2)brush(next,beat%4===2);
   }
   if(volume&&beat%2===0)pulse(Math.sqrt(volume/100)*.78);
   const seconds=genre==="벨" ? .65:jazz ? .34:genre==="피아노" ? .39:.43;
   next+=seconds*(slow?1.36:1)*(jazz?(beat%2 ? .69:1.31):1);
   step++;
 }
 function pump(){
   if(document.hidden)return;
   next=Math.max(ctx.currentTime+.012,next);
   while(next<ctx.currentTime+.12)play();
   timer=window.setTimeout(pump,Math.max(30,(next-ctx.currentTime-.095)*1000));
 }
 function visibility(){
   clearTimeout(timer);
   if(document.hidden)void ctx.suspend();
   else {void ctx.resume();pump()}
 }
 document.addEventListener("visibilitychange",visibility);
 pump();
 return {
   changeVolume(value:number){volume=value;output.gain.setTargetAtTime(value/100,ctx.currentTime,.035)},
   changeTempo(value:boolean){slow=value},
   select(value:Genre){
     genre=value;step=0;clearTimeout(timer);
     next=ctx.currentTime+.14;pump();
   },
   close(){
     document.removeEventListener("visibilitychange",visibility);
     clearTimeout(timer);
     output.gain.setTargetAtTime(0,ctx.currentTime,.012);
     window.setTimeout(()=>void ctx.close(),65);
   }
 };
}
