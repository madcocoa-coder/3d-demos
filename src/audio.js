// 音楽（自動生成）と読み上げ
import {toReading} from './readings.js';
export class Music {
  constructor(){ this.on=true; this.mood=0; }
  start(){ if(this.ctx){ this.ctx.resume(); return; }
    const C=this.ctx=new (window.AudioContext||window.webkitAudioContext)(); this.out=C.createGain(); this.out.gain.value=0;
    const comp=C.createDynamicsCompressor(); this.out.connect(comp).connect(C.destination);
    const len=C.sampleRate*4, ir=C.createBuffer(2,len,C.sampleRate); for(let c=0;c<2;c++){ const d=ir.getChannelData(c); for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6); }
    this.rev=C.createConvolver(); this.rev.buffer=ir; const rg=C.createGain(); rg.gain.value=.55; this.rev.connect(rg).connect(this.out);
    this.dry=C.createGain(); this.dry.gain.value=.6; this.dry.connect(this.out); this.next=C.currentTime+.1; this.step=0; this.timer=setInterval(()=>this.sched(),200); this.level(); }
  // 調ごとの和音（半音, 基準A2=110Hz）
  chords(){ return [ [[0,7,12,16],[-4,3,8,12],[-2,5,10,14],[-7,0,5,9]], [[0,7,14,16],[5,12,16,21],[-3,4,12,16],[-5,2,7,14]], [[0,7,12,19],[5,9,12,17],[-2,5,14,17],[0,4,12,16]], [[0,7,10,15],[-2,5,10,14],[3,10,15,19],[5,8,12,17]], [[0,7,12,15],[-4,3,8,15],[1,8,13,17],[-5,2,7,11]] ][this.mood]; }
  tone(f,t,dur,g,type,cut,wet=1){ const C=this.ctx,o=C.createOscillator(),a=C.createGain(),l=C.createBiquadFilter(); o.type=type; o.frequency.value=f; o.detune.value=(Math.random()-.5)*9; l.type='lowpass'; l.frequency.value=cut;
    const at=Math.min(dur*.35,type==='triangle'?.01:2.2); a.gain.setValueAtTime(0,t); a.gain.linearRampToValueAtTime(g,t+at); a.gain.exponentialRampToValueAtTime(.0004,t+dur); o.connect(l).connect(a); a.connect(this.dry); if(wet) a.connect(this.rev); o.start(t); o.stop(t+dur+.05); }
  sched(){ const C=this.ctx; if(C.state!=='running') return; if(this.next<C.currentTime) this.next=C.currentTime+.05;
    while(this.next<C.currentTime+.6){ const s=this.step, t=this.next, ch=this.chords()[Math.floor(s/16)%4], f=n=>110*Math.pow(2,n/12);
      if(s%16===0){ ch.forEach((n,i)=>{ this.tone(f(n),t,9.5,.05,'sawtooth',420+i*90); }); this.tone(f(ch[0])/2,t,9,.16,'sine',300); if(this.mood===4||this.mood===3) this.hit(t,.22); }
      const pat=[0,-1,2,-1,1,-1,3,2,-1,1,-1,3,0,-1,2,-1]; const p=pat[(s*(this.mood===3?1:1)+Math.floor(s/16)*3)%16]; if(p>=0&&Math.random()<.8) this.tone(f(ch[p]+12),t,2.6,.045,'triangle',2200);
      if(this.mood>=3&&s%8===4) this.hit(t,.1); this.next+=.5; this.step++; } }
  hit(t,g){ const C=this.ctx,o=C.createOscillator(),a=C.createGain(); o.frequency.setValueAtTime(92,t); o.frequency.exponentialRampToValueAtTime(36,t+.5); a.gain.setValueAtTime(g,t); a.gain.exponentialRampToValueAtTime(.0005,t+1.6); o.connect(a); a.connect(this.dry); a.connect(this.rev); o.start(t); o.stop(t+1.7); }
  sting(){ if(this.ctx&&this.on) this.hit(this.ctx.currentTime+.02,.5); }
  level(duck=false,play=true){ if(!this.ctx) return; const v=!this.on||!play?0:duck?.3:.6; this.out.gain.setTargetAtTime(v,this.ctx.currentTime,.5); }
}
export class Voice {
  constructor(){ this.s=window.speechSynthesis; this.on=!!this.s; this.busy=false; this.id=0; if(this.s){ this.pick(); this.s.addEventListener?.('voiceschanged',()=>this.pick()); } }
  pick(){ if(this.lock) return; const v=this.s.getVoices().filter(x=>/^ja/i.test(x.lang)); const score=x=>(/natural/i.test(x.name)?8:0)+(/google/i.test(x.name)?4:0)+(/nanami|keita|kyoko|otoya|o-ren/i.test(x.name)?2:0); this.v=v.sort((a,b)=>score(b)-score(a))[0]||null; }
  get ready(){ return this.on&&!!this.v; }
  say(text,rate){ this.stop(); if(!this.ready) return; this.lock=true; /* 途中で声が変わらないよう固定 */ const id=++this.id,u=new SpeechSynthesisUtterance(toReading(text)); u.voice=this.v; u.lang='ja-JP'; u.rate=Math.min(1.12*rate,2); this.u=u; this.busy=true; this.until=performance.now()+(text.length*330+4000)/rate;
    u.onend=u.onerror=()=>{ if(id===this.id) this.busy=false; }; this.s.speak(u); }
  get talking(){ if(this.busy&&performance.now()>this.until) this.busy=false; return this.busy; }
  stop(){ this.id++; this.busy=false; if(this.s) this.s.cancel(); }
}
