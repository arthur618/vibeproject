// Parametric height field projected onto the hero canvas
function landscape(c,variant=0){
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,Math.max(1.5,devicePixelRatio))
 c.width=w*d;c.height=h*d
 const g=c.getContext('2d');g.scale(d,d)
 let seed=13
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const glow=(x,y,r,color)=>{let a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,color);a.addColorStop(1,'transparent');g.fillStyle=a;g.fillRect(x-r,y-r,2*r,2*r)}
 glow(w*.71,h*.54,w*.5,'#0b377f82')
 for(let i=0;i<520;i++){
 let x=rand()*w,y=rand()*h,s=rand()
 g.fillStyle='rgba(130,191,255,'+s*.65+')';g.fillRect(x,y,s*1.6,s*1.6)
 if(s>.966)glow(x,y,5,'#438dffa1')
 }
 const gauss=t=>Math.exp(-t*t)
 function point(u,v){
 let x=u+.17*(v-.5)
 let z=variant===0?
 .64*gauss((u-.665+.055*Math.cos(7*v))/.144)*gauss((v-.38)/.33)+.31*gauss((u-.42)/.146)*gauss((v-.67)/.26)+.32*gauss((u-.89)/.115)*gauss((v-.58)/.28)+.05*Math.sin(u*18+v*7)+.046*Math.sin(u*13-v*9)
 :variant===1?.46*gauss((Math.hypot((u-.6)*2,v-.48)-.37)/.19)+.06*Math.sin(20*u+4*v)
 :.38+.21*Math.sin(14*u+5*v)*Math.sin(7*v-7*u)+.08*Math.cos(22*u)
 return [x*w,(.57+.56*v-z)*h,z]
 }
 g.globalCompositeOperation='lighter'
 for(let pass=0;pass<2;pass++){
 for(let j=0;j<=127;j++){
 let v=j/127, last
 for(let i=0;i<246;i++){
 let u=i/210-.08,p=point(u,v),[x,y,z]=p
 let l=Math.min(1, .18+z*.91+.21*Math.cos(v*26+u*10)+.17*Math.sin(u*23+v*8)+.17)
 if(pass===0){
 g.strokeStyle='rgba(25,100,255,'+Math.max(.018,l*.29)+')';g.lineWidth=.64
 if(last){g.beginPath();g.moveTo(...last.slice(0,2));g.lineTo(x,y);if(j%2===0&&i%2===0)g.lineTo(...point(u,v+.016).slice(0,2));g.stroke()}
 }else{
 let s=(.48+v*.45+l*.56)*(.6+.8*rand())
 g.fillStyle='rgba('+Math.round(25+95*l)+','+Math.round(79+129*l)+',255,'+Math.max(.12,l*(.48+rand()*.65))+')'
 g.fillRect(x-s/2,y-s/2,s,s)
 if(rand()>.987)glow(x,y,7,'#156bffad')
 }
 last=p
 }
 }
 }
 for(let [u,v] of [[.72,.365],[.39,.59],[.83,.65]]){
 let [x,y]=point(u,v);glow(x,y,17,'#2587ff');g.fillStyle='#fff';g.beginPath();g.arc(x,y,2.5,0,7);g.fill()
 }
}
