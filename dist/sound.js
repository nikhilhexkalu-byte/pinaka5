import {rain,wet,dirt,shadow,city,railStops,trainX,harbor} from './route.js'
import {fallsVolume} from './cascades.js'
import {gearGP} from './grandprix.js'
import {drivetrain,shifted} from './race.js'
export class AudioDrive {
  constructor(){this.enabled=true;this.ctx=null}
  activate(){
    if(!this.enabled||!window.AudioContext)return
    if(this.ctx){this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext(),gain=()=>ctx.createGain()
    this.master=gain();this.master.gain.value=0;this.master.connect(ctx.destination)
    const filter=this.filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=1;filter.connect(this.master)
    const motor=this.motor=gain();motor.gain.value=0;motor.connect(filter)
    this.banks=[1,2,2.013,3,4,6].map((n,i)=>{
      const o=ctx.createOscillator(),level=gain()
      o.type=i%2?'triangle':'sawtooth'
      level.gain.value=[.24,.34,.20,.13,.095,.036][i];o.connect(level);level.connect(motor);o.start();return [n,o]
    })
    const a=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),b=a.getChannelData(0)
    for(let i=0;i<b.length;i++)b[i]=Math.random()*2-1
    this.sample=a;const noise=ctx.createBufferSource();noise.buffer=a;noise.loop=true;noise.start()
    this.wind=gain();this.wind.gain.value=0
    this.air=ctx.createBiquadFilter();this.air.type='lowpass';noise.connect(this.air);this.air.connect(this.wind);this.wind.connect(this.master)
    this.ambience=['highpass','bandpass','lowpass'].map((type,i)=>{
      const eq=ctx.createBiquadFilter(),amp=gain()
      eq.type=type;eq.frequency.value=[3800,640,1230][i];eq.Q.value=[.5,.68,.72][i]
      amp.gain.value=0;noise.connect(eq);eq.connect(amp);amp.connect(this.master)
      return amp.gain
    })
    // A short reflected path to each wall, followed by a darker return.
    const echo=gain(),tone=ctx.createBiquadFilter(),feedback=gain()
    this.echo=echo.gain;this.echo.value=0
    tone.type='lowpass';tone.frequency.value=1450
    feedback.gain.value=.31
    filter.connect(tone);tone.connect(echo)
    for(const [time,pan] of [[.047,-.65],[.079,.65]]){
      const tap=ctx.createDelay(.12),send=ctx.createStereoPanner?.()||gain()
      tap.delayTime.value=time
      if(send.pan)send.pan.value=pan
      echo.connect(tap);tap.connect(send);send.connect(this.master)
      if(time>.06){tap.connect(feedback);feedback.connect(tone)}
    }
    const rails=ctx.createBiquadFilter(),railVolume=gain(),pos=ctx.createStereoPanner?.()||gain()
    rails.type='bandpass';rails.frequency.value=200;rails.Q.value=1.1
    this.trainGain=railVolume.gain;this.trainGain.value=0
    this.trainPitch=rails.frequency;this.trainPan=pos.pan
    noise.connect(rails);rails.connect(railVolume);railVolume.connect(pos);pos.connect(this.master)
    this.ctx.resume()
  }
  mute(){if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.025)}
  beep(freq,span){
    if(!this.ctx||!this.enabled)return
    let o=this.ctx.createOscillator(),g=this.ctx.createGain(),t=this.ctx.currentTime
    o.frequency.value=freq;o.connect(g);g.connect(this.master);g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+span);o.start(t);o.stop(t+span)
  }
  boom(){
    // Explosion: a burst of filtered noise with a deep falling thump underneath
    const ctx=this.ctx,t=ctx.currentTime
    const node=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),vol=ctx.createGain()
    node.buffer=this.sample;node.loop=true;node.connect(eq);eq.connect(vol);vol.connect(this.master)
    eq.type='lowpass';eq.frequency.setValueAtTime(5200,t);eq.frequency.exponentialRampToValueAtTime(180,t+.9);eq.frequency.exponentialRampToValueAtTime(60,t+2.2)
    vol.gain.setValueAtTime(2.2,t);vol.gain.exponentialRampToValueAtTime(.35,t+.6);vol.gain.exponentialRampToValueAtTime(.001,t+2.3)
    node.start(t);node.stop(t+2.35)
    const o=ctx.createOscillator(),g=ctx.createGain()
    o.type='sine';o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(26,t+1)
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(1.1,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+1.2)
    o.connect(g);g.connect(this.master);o.start(t);o.stop(t+1.25)
  }
  whoosh(){
    // Respawn: a rising swept whoosh and a bright two-note chime
    const ctx=this.ctx,t=ctx.currentTime
    const node=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),vol=ctx.createGain()
    node.buffer=this.sample;node.loop=true;node.connect(eq);eq.connect(vol);vol.connect(this.master)
    eq.type='bandpass';eq.Q.value=2.2;eq.frequency.setValueAtTime(260,t);eq.frequency.exponentialRampToValueAtTime(3400,t+.62)
    vol.gain.setValueAtTime(.001,t);vol.gain.exponentialRampToValueAtTime(.9,t+.45);vol.gain.exponentialRampToValueAtTime(.001,t+.8)
    node.start(t);node.stop(t+.82)
    this.beep(880,.18);setTimeout(()=>this.beep(1320,.3),160)
  }
  effect(event){
    if(!this.ctx||!this.enabled)return
    if(event.kind==='air'){this.effect({kind:'pass',level:1.25});this.beep(485,.21);return}
    if(event.kind==='bonus'){this.beep(960,.32);return}
    if(event.kind==='boom'){this.boom();return}
    if(event.kind==='warp'){this.whoosh();return}
    const hit=event.kind==='impact',ctx=this.ctx,t=ctx.currentTime
    let node=ctx.createBufferSource(),vol=ctx.createGain(),eq=ctx.createBiquadFilter()
    node.buffer=this.sample;node.connect(eq);eq.connect(vol);vol.connect(this.master)
    eq.type=hit?'lowpass':'bandpass'
    eq.frequency.setValueAtTime(hit?3800:380,t)
    eq.frequency.exponentialRampToValueAtTime(hit?89:1460,t+.19)
    eq.frequency.exponentialRampToValueAtTime(hit?42:230,t+.48)
    vol.gain.setValueAtTime(hit?event.level*1.64:.002,t)
    if(!hit)vol.gain.exponentialRampToValueAtTime(.51*event.level,t+.115)
    vol.gain.exponentialRampToValueAtTime(.001,t+.47)
    node.start(t);node.stop(t+.49)
    if(hit){
      const thud=ctx.createOscillator()
      thud.type='triangle';thud.connect(vol)
      thud.frequency.setValueAtTime(147,t);thud.frequency.exponentialRampToValueAtTime(28,t+.2)
      thud.start(t);thud.stop(t+.24)
    }
  }
  tick(race,skid,clock=race.time){
    if(!this.ctx||!this.enabled)return
    for(const event of race.events)this.effect(event)
    const car=race.me,t=this.ctx.currentTime,v=Math.abs(car.v),rev=race.state==='ready'?.42+.07*Math.sin(t*13):shifted(race.stage.gp?gearGP(car.v):drivetrain(car.v,race.gas))[1]
    let set=(target,n)=>target.setTargetAtTime(n,t,.055)
    const storm=rain(car.s,car.path),loose=dirt(car.s,car.path),speed=Math.min(1,v/42)
    const falls=race.stage.gp?0:fallsVolume(car.s,car.path)
    set(this.ambience[0],.135*storm+speed*wet(car.s,car.path)*.096)
    set(this.ambience[1],loose?speed*(.65+.19*Math.cos(car.s*2)+.17*Math.sin(car.s*4.29)):0)
    set(this.ambience[2],falls*.93)
    const enclosed=(1-shadow(car.s,car.path))/.6
    set(this.echo,.25*enclosed)
    let volume=0,pan=0,pitch=205
    if(!race.stage.gp&&city(car.s))for(const d of railStops){
      const ahead=harbor+d-car.s
      if(Math.abs(ahead)>112)continue
      // The five carriages, 19 m apart, move with the same clock as the visual train.
      const x=trainX(clock,d)-38-car.l,side=Math.max(0,Math.abs(x)-46)
      const proximity=1/(1+(side/18)**2+(ahead/28)**2)
      const clack=Math.cos(x*2*Math.PI/9.5)
      volume=proximity*(.42+.085*clack+.05*clack*clack)
      pitch=224+42*Math.tanh(ahead/28)-22*Math.tanh(x/28)
      pan=.76*Math.tanh(x/29)
    }
    if(this.trainPan)set(this.trainPan,pan)
    set(this.trainPitch,pitch);set(this.trainGain,volume)
    set(this.master.gain,.34)
    this.banks.forEach(([k,o])=>set(o.frequency,k*(race.stage.gp?49+rev*156:29+rev*96)))
    set(this.motor.gain,(race.gas?.54:.31)+.21*rev)
    set(this.filter.frequency,240+(race.gas?1200:520)*rev)
    set(this.air.frequency,skid?2350:race.hit?180:race.charge?1350:540)
    set(this.wind.gain,.27*v/80+race.hit*.48+(skid?.4:0)+(race.charge?.38:0))
  }
}
