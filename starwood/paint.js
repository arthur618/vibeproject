// All atlas rectangles are native pixels. The stage uses 720 units of height
// in landscape; portrait keeps enough horizontal space to see the next jump.
window.Painter=(()=>{
  const canvas=document.querySelector('#view'), c=canvas.getContext('2d');
  const art={};
  function load(name){
    if(!art[name]){
      const img=new Image();
      img.src='assets/'+name+'.webp';
      art[name]=img;
    }
    return art[name];
  }
  ['fox','items','tiles','world0'].forEach(load);
  const pix=[
    [35,100,348,212],[437,65,270,260],[796,16,214,340],[1094,54,310,285],
    [27,362,362,338],[427,427,288,254],[785,398,290,291],[1116,369,303,332],
    [25,762,303,269],[338,794,381,220],[729,770,322,246],[1058,703,381,358]
  ];
  const foxFrames=[
    [25,22,390,442,282],[521,27,456,404,282],[1040,25,422,435,286],
    [21,547,460,421,293],[530,522,452,405,286],[1073,542,390,440,254]
  ];
  const turf=[ [222,203,54],[214,212,68],[496,238,88],[496,239,92],[802,251,86],[818,239,61] ];
  const {center,starY,enemy}=Flight;
  const tau=Math.PI*2;
  let W,H,scale,offset,cam=0,lift=0;
  const particles=[];
  function resize(){
    const dpi=Math.min(devicePixelRatio||1,2,2400/innerWidth);
    canvas.width=Math.round(innerWidth*dpi);
    canvas.height=Math.round(innerHeight*dpi);
    scale=Math.min(canvas.height/720,canvas.width/722);
    W=canvas.width/scale;H=canvas.height/scale;
    offset=Math.max(0,H-720)*.48;
    c.imageSmoothingQuality='high';
  }
  function focus(s,snap){
    const goal=Math.max(0,Math.min(s.width-W,s.fox.x-W*.32));
    cam+= (goal-cam)*(snap?1:.125);
    // Leave room above the fox on high double jumps. The camera settles
    // before landing, keeping every takeoff and landing edge in sight.
    const extra=Math.max(0,206-s.fox.y-offset);
    lift+=(extra-lift)*(snap?1:.13);
  }
  function sprite(i,x,y,w,h=w*pix[i][3]/pix[i][2]){
    c.drawImage(art.items,...pix[i],x-w/2,y-h,w,h);
  }
  function glow(x,y,r,rgb='255,245,89'){
    const gradient=c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,'rgba('+rgb+',.85)');
    gradient.addColorStop(1,'rgba('+rgb+',0)');
    c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function sparkle(x,y,size,color){
    c.fillStyle=color;c.beginPath();
    c.moveTo(x,y-size);c.quadraticCurveTo(x,y,x+size*.72,y);
    c.quadraticCurveTo(x,y,x,y+size);c.quadraticCurveTo(x,y,x-size*.72,y);
    c.quadraticCurveTo(x,y,x,y-size);c.fill();
  }
  function burst(x,y,amount=12,color='#fff8a7'){
    for(let i=0;i<amount;i++){
      const a=Math.random()*tau,speed=60+Math.random()*220;
      particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-80,life:1,r:4+Math.random()*10,color:i%3?color:'#fff'});
    }
  }
  function sky(world,progress){
    const img=load('world'+world);
    c.fillStyle='#a2dffa';c.fillRect(0,0,W,H);
    if(!img.naturalWidth) return;
    const w=Math.max(H*1.777,W*1.22),h=w/1.777;
    c.drawImage(img,-(w-W)*progress,0,w,h);
  }
  function motes(t,home,world){
    const snow=world===4&&!home;
    for(let i=0;i<(snow?96:35);i++){
      const x=(i*423.5+t*(8+i%12))%W,y=(H+(i*136.2+t*(snow?38:-13))%H)%H;
      c.globalAlpha=(.55+.39*Math.sin(t*1.8+i))* (home?.85:.8);
      if(i%5===0&&!snow) sparkle(x,y,5+i%6,'#fffdd6');
      else{ c.fillStyle=i%3||snow?'white':'#ffed7c';c.beginPath();c.arc(x,y,1.35+i%3,0,tau);c.fill();}
    }
    c.globalAlpha=1;
  }
  function wind(p,t){
    const x=p.x-177;
    for(let i=0;i<18;i++){
      const u=(t*.69+i*.061)%1;
      c.fillStyle='rgba(255,255,245,'+Math.sin(u*Math.PI)+')';
      c.fillRect(x+Math.cos(i*22.3)*94,665-u*370,3,12+i%34);
    }
    c.lineWidth=7;c.lineJoin='round';c.lineCap='round';
    for(let i=0;i<3;i++){
      const y=p.y+100-i*40-12*Math.sin(t*3);
      c.strokeStyle='#059bac';c.beginPath();c.moveTo(x-19,y+11);c.lineTo(x,y-5);c.lineTo(x+19,y+11);c.stroke();
      c.strokeStyle='#fffbda';c.lineWidth=4;c.stroke();c.lineWidth=7;
    }
  }
  function island(p,s){
    const t=s.t, x=center(p), y=p.y, kind=p.type;
    if(kind==='W') wind(p,t);
    if(kind==='C'||kind==='V'){
      sprite(9,x,y+73,p.w+18,97);
      c.fillStyle='#12779a';c.font='bold 32px sans-serif';c.textAlign='center';
      c.fillText(kind==='C'?'↔':'↕',x,y+44);
    }else{
      const [top,high,lip]=turf[s.world];
      const h=48+p.w*.235;
      const shake=p.since?Math.sin(t*62)*4:0;
      c.drawImage(art.tiles,s.world%2?630:1,top,623,high,p.x-4+shake,y-h*lip/high,p.w+8,h);
      if(kind==='F'){
        c.strokeStyle='#40233c';c.lineWidth=5;c.beginPath();c.moveTo(x-20,y);
        c.lineTo(x+9,y+15);c.lineTo(x-10,y+27);c.lineTo(x+14,y+56);c.stroke();
        c.fillStyle='#fff4c2';c.font='bold 30px sans-serif';c.textAlign='center';c.fillText('▼',x+44,y+39);
      }
      if(kind==='I'){
        const g=c.createLinearGradient(0,y-10,0,y+18);
        g.addColorStop(0,'#fff');g.addColorStop(.4,'#87f6ff');g.addColorStop(1,'#088ed5');
        c.fillStyle=g;c.beginPath();c.roundRect(p.x-3,y-9,p.w+6,26,10);c.fill();
        c.fillStyle='#ffffffcd';for(let i=0;i<7;i++){c.save();c.translate(p.x+24+i*44,y+3);c.rotate(-.8);c.fillRect(-13,-4,26,7);c.restore();}
      }
      if(kind==='S'){
        sprite(11,p.x+36,y+9,240);
        sprite(10,p.x+83,y+6,120);
        sprite(6,p.x+p.w-90,y+5,84);
      }else if(kind==='!'){
        sprite(7,x-83,y+3,102);
        sprite(10,x+112,y+5,86);
        if(s.checkpoint>=p.id) sparkle(x-99,y-110,13+Math.sin(t*5)*4,'#fffad3');
      }else if(kind==='M') sprite(3,x+34,y+6,96,65+Math.sin(t*4)*3);
      else if(kind==='H' && !p.gone) sprite(8,enemy(p,t),y+4,74,61+4*Math.sin(t*14));
      else if(kind==='K'){
        if(!s.key) glow(x,y-52,116);
        sprite(5,x,y+4,116);
        if(s.key){
          c.fillStyle='#006965';c.beginPath();c.arc(x,y-44,24,0,tau);c.fill();
          c.fillStyle='white';c.textAlign='center';c.font='bold 33px sans-serif';c.fillText('✓',x,y-32);
        }else sprite(2,x,y-112+Math.sin(t*3)*7,31);
      }else if(kind==='G'){
        if(s.key) glow(x,y-98,166,'144,255,248');
        else {c.save();c.filter='grayscale(90%)';}
        sprite(4,x,y+8,225);
        if(!s.key){ c.restore();sprite(2,x,y-61,45); }
      }else if(p.id%4===2 && kind!=='I' && kind!=='F'){
        sprite(10,x-p.w*.28,y+3,80);
      }
    }
    if(p.star!=null && !(s.stars & 1<<p.star)){
      const sy=starY(p)+Math.sin(t*3.7+p.id)*6;
      glow(x,sy,66);
      sprite(1,x,sy+27,55);
      sparkle(x+20,sy-20,8+Math.sin(t*5)*6,'#fff');
    }
  }
  function hero(s){
    const f=s.fox,t=s.t;
    const walk=f.ground&&Math.abs(f.vx)>18;
    const frame=f.ground?(walk?[1,2,3,2][Math.floor(t*12)%4]:0):(f.vy<-15?4:5);
    const [sx,sy,sw,sh,pivot]=foxFrames[frame];
    if(f.ground){
      c.fillStyle='#30202959';c.beginPath();c.ellipse(f.x,f.y+1,38,7,0,0,tau);c.fill();
    }
    const size=.217;
    c.save();
    c.translate(f.x,f.y+4);
    c.scale(f.face,frame===0?1+.016*Math.sin(t*4):1);
    if(f.shield>0&&Math.floor(t*9)%2===0) c.globalAlpha=.56;
    c.drawImage(art.fox,sx,sy,sw,sh,-pivot*size,-sh*size,sw*size,sh*size);
    c.restore();
    const x=f.x-73*f.face,y=f.y-100+Math.sin(t*4)*8;
    if(s.rank && (walk||!f.ground)){
      const colors=['#ffdf4e','#5cffe0','#d493ff','#ff7999','#85ddff'];
      for(let i=0;i<11;i++){
        const age=(i/11+t*1.8)%1;
        const color=colors[s.rank>=4?i%5:s.rank-1];
        c.globalAlpha=1-age;
        sparkle(x-f.face*(18+age*106),y-15+Math.sin(i+t*5)*12-age*f.vy*.09,10-age*7,color);
      }
      c.globalAlpha=1;
    }
    if(!f.extra) c.globalAlpha=.45;
    glow(x,y-14,37);
    sprite(0,x,y,56);
    c.globalAlpha=1;
  }
  function draw(mode,s,page,time,dt){
    c.setTransform(scale,0,0,scale,0,0);
    c.clearRect(0,0,W,H);
    if(mode==='home'){motes(time,true);return;}
    if(mode==='map'){sky(page,.5);motes(time,false,page);return;}
    focus(s,false);
    sky(s.world,cam/Math.max(1,s.width-W));
    c.save();
    c.translate(-cam,offset+lift);
    for(const p of s.platforms) if(p.x<cam+W+400&&p.x+p.w>cam-100) island(p,s);
    hero(s);
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];
      p.life-=dt*1.65;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*520;
      if(p.life<0){particles.splice(i,1);continue;}
      sparkle(p.x,p.y,p.r*p.life,p.color);
    }
    c.restore();
    motes(time,false,s.world);
  }
  resize();
  addEventListener('resize',resize);
  return {draw,burst,focus,load};
})();
