// Fixed-step, one-way platforms. Positions are in stage units, anchored at the feet.
(() => {
  const approach=(a,b,d)=>a+Math.sign(b-a)*Math.min(Math.abs(b-a),d);
  const center=p=>p.x+p.w/2;
  const enemy=(p,t)=>center(p)+Math.sin(t*1.9+p.phase)*81;
  const starY=p=>p.y-(p.type==='b'?222:72);
  const safe=p=>'S!KGnudbtI'.includes(p.type);
  function create(level,checkpoint=0,stars=0,key=false){
    const first=level.platforms[checkpoint];
    const fox={x:center(first),y:first.y,vx:0,vy:0,face:1,ground:first,grace:0,extra:true,shield:0};
    const state={...level,fox,t:0,checkpoint,stars,key,falls:0,furthest:checkpoint,anchor:first};
    if (!checkpoint) fox.x=167;
    return state;
  }
  function respawn(s,p=s.anchor){
    Object.assign(s.fox,{x:center(p),y:p.y,ground:p,vx:0,vy:0,extra:true,shield:1.2,grace:0});
  }
  function step(s,dt,dir,jump,emit){
    const f=s.fox, list=s.platforms;
    s.t+=dt;
    f.shield-=dt;
    for(const p of list){
      let x=p.x,y=p.y;
      if(p.type==='C') p.x=p.baseX+Math.sin(s.t*1.45+p.phase)*42;
      if(p.type==='V') p.y=p.baseY+Math.sin(s.t*1.6+p.phase)*75;
      if(p.type==='F' && p.since!=null){
        const age=s.t-p.since;
        if(age>3.4){p.since=null;p.y=p.baseY;}
        else if(age>1.75) p.y=p.baseY+Math.min(680,(age-1.75)**2*910);
      }
      if(f.ground===p){
        f.x+=p.x-x;f.y+=p.y-y;
      }
    }
    const ice=f.ground?.type==='I';
    const speed=ice?435:355;
    f.vx=approach(f.vx,dir*speed,(ice?(dir?900:425):f.ground?3200:2250)*dt);
    if(f.ground) {f.grace=.135; f.extra=true;}
    else f.grace-=dt;
    if(dir) f.face=dir;
    if(jump && (f.grace>0 || f.extra)){
      const second=f.grace<=0;
      f.vy=second?-655:-715;
      f.ground=null;f.grace=0;
      if(second) f.extra=false;
      emit('jump',second);
    }
    const oldY=f.y;
    f.x=Math.max(25,Math.min(s.width-86,f.x+f.vx*dt));
    f.vy=Math.min(1100,f.vy+1680*dt);
    f.y+=f.vy*dt;
    const prev=f.ground;
    f.ground=null;
    for(const p of list){
      if(f.x<p.x-400||f.x>p.x+p.w+60) continue;
      const dx=f.x-center(p);
      if(p.type==='W' && f.x>p.x-284 && f.x<p.x-65 && f.y>p.y-30 && f.y<655 && f.vy>-100){
        f.vy=-655;f.extra=true;emit('wind');
      }
      if(f.x>p.x-12 && f.x<p.x+p.w+12 && f.vy>=0 && oldY<=p.y+2 && f.y>=p.y){
        f.y=p.y;f.vy=0;f.ground=p;
        if(prev!==p){
          if(safe(p)) s.anchor=p;
          if(p.id>s.furthest){s.furthest=p.id;s.falls=0;}
          if(p.type==='F') p.since??=s.t;
          if(p.type==='!' && p.id>s.checkpoint){
            s.checkpoint=p.id;
            emit('save',p);
          }
          emit('land',p);
        }
      }
      if(p.type==='M' && Math.abs(dx-34)<48 && f.ground===p){
        f.vy=-1010;f.grace=0;f.ground=null;f.extra=true;emit('spring',p);
      }
      if(p.type==='H' && !p.gone && Math.abs(f.x-enemy(p,s.t))<43 && f.y>p.y-50 && f.y<p.y+30 && f.shield<=0){
        if(f.vy>0 && oldY<=p.y-24){
          p.gone=true;f.vy=-525;f.extra=true;emit('bounce',p);
        }else{lost(s,emit);return;}
      }
      if(p.star!=null && !(s.stars & (1<<p.star)) && Math.abs(dx)<49 && Math.abs(f.y-41-starY(p))<67){
        s.stars|=1<<p.star;emit('star',p);
      }
      if(p.type==='K' && !s.key){
        if(Math.abs(dx)>95) p.wait=false;
        if(Math.abs(dx)<78 && f.ground===p && !p.wait){
          f.vx=0;p.wait=true;emit('puzzle',p);
        }
      }
      if(p.type==='G' && Math.abs(dx)<64 && f.ground===p && s.key) emit('win');
    }
    if(f.y>805) lost(s,emit);
  }
  function lost(s,emit){
    s.falls++;
    respawn(s);
    emit('lost');
  }
  const api={create,step,respawn,center,enemy,starY,safe};
  if(typeof window==='undefined') module.exports=api;
  else window.Flight=api;
})();
