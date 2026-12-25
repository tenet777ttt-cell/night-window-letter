// A still night on the lake. Paint only at startup, resize and theme changes.
(() => {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let last = '', timer;
  function paint() {
    const night = document.documentElement.dataset.light === 'night';
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const key = [night,w,h].join('/');
    if (key===last || !w || !h) return;
    last=key;
    const ratio = Math.min(devicePixelRatio||1,2,2300/Math.max(w,h));
    canvas.width = Math.round(w*ratio);
    canvas.height = Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    let seed = 621;
    const rnd = () => (seed = seed * 16807 % 2147483647)/2147483647;
    const pi=Math.PI, s=Math.min(h,w*1.6), tall=w<h*.84;
    function fill(color) { ctx.fillStyle=color;ctx.fill(); }
    function gradient(top,bottom,list) {
      const g=ctx.createLinearGradient(0,top,0,bottom);
      list.forEach(([p,c])=>g.addColorStop(p,c));
      ctx.fillStyle=g;
      ctx.fillRect(0,top,w,bottom-top);
    }
    function circle(x,y,r,color) {
      ctx.beginPath();ctx.arc(x,y,r,0,pi*2);fill(color);
    }
    function glow(x,y,r,col,aspect=1) {
      ctx.save();ctx.translate(x,y);ctx.scale(1,aspect);
      const g=ctx.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
      ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore();
    }
    function line(x,y,a,b,col,width) {
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);
      ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
    }
    const shore=h*.842;
    gradient(0,shore+1,night?[[0,'#08152f'],[.35,'#172e55'],[.67,'#39517a'],[.88,'#8f8196'],[1,'#edb08e']]:
      [[0,'#93bedb'],[.43,'#cce1e8'],[.78,'#ffebcf'],[1,'#ebae8a']]);
    glow(.76*w,.55*h,s*.61,night?'#435e9e68':'#fff6e5bb',.75);
    glow(w*.21,h*.64,s*.58,night?'#8178ae42':'#ffeed9cc',.5);
    const mx=w*(tall?.156:.205),my=h*(tall?.176:.223),mr=Math.max(13,s*.037);
    glow(mx,my,mr*5,night?'#fcd29333':'#fff7dde0');
    glow(mx,my,mr*2,night?'#ffdc9344':'#ffeaab77');
    if (night) {
      const stars=Math.min(1600,Math.floor(w*h/1050));
      for (let i=0;i<stars;i++) {
        const x=rnd()*w,y=rnd()*h*.73,r=rnd()**5;
        if(Math.hypot(x-mx,y-my)<mr*1.6)continue;
        ctx.globalAlpha=(.26+.7*rnd())*(1-y/h*.85);
        if (r>.84) glow(x,y,7,'#ffe7af52');
        circle(x,y,.35+r*1.1,i%3?'#f4f5ff':'#ffde99');
      }
      ctx.globalAlpha=1;
      for(const [u,v,k] of [[.112,.446,4],[.33,.139,3],[.86,.21,4],[.93,.54,3],[.742,.405,5],[.28,.54,3],[.63,.098,3],[.059,.257,2.6],[.809,.58,2.3]]) {
        const x=u*w,y=v*h;
        glow(x,y,k*3,'#ffdb8055');
        ctx.beginPath();
        for(let i=0;i<8;i++){
          const a=i*pi/4, radius=i%2?k*.25:k;
          ctx.lineTo(x+radius*Math.cos(a),y+radius*Math.sin(a)*1.35);
        }
        fill('#f9deab');
      }
      for(const [u,v,len] of [[tall?.766:.737,tall?.18:.285,.219],[.105,.573,.091],[.881,.365,.064]]) {
        const x=w*u,y=h*v,d=len*s;
        const g=ctx.createLinearGradient(x,y,x+d,y-d*.47);
        g.addColorStop(0,'#fff3dccc');g.addColorStop(1,'#fff3dc00');
        line(x,y,x+d,y-d*.47,g,1);glow(x,y,6,'#fbe4b680');circle(x,y,1.1,'#fff9ed');
      }
      ctx.save();ctx.translate(mx,my);ctx.rotate(-.57);
      ctx.beginPath();ctx.arc(0,0,mr,.40*pi,1.60*pi);
      ctx.bezierCurveTo(-mr*.71,-mr*.69,-mr*.71,mr*.69,mr*Math.cos(.40*pi),mr*Math.sin(.40*pi));
      fill('#ffedbf');ctx.restore();
    } else circle(mx,my,mr*1.08,'#fffae1');
    // Faint broken ribbons of cloud along the distant ridges.
    for(let i=0;i<48;i++){
      const x=rnd()*w,y=h*(.52+rnd()*.3);
      glow(x,y,s*(.09+.3*rnd()),night?'#eeb5c51d':'#fffcf455',.012+rnd()*.032);
    }
    const pine=(x,y,height,color)=>{
      ctx.fillStyle=color;
      ctx.fillRect(x-height*.014,y-height,height*.026,height);
      ctx.beginPath();
      for(let j=0;j<22;j++){
        const t=(j+1)/24,v=y-height*(1-t);
        for(let d of [-1,1]){
          const length=d*height*(t*.155+.012)*(.5+rnd()*.65);
          ctx.moveTo(x,v-height*.1);
          ctx.lineTo(x+length*.62,v-height*.024);
          ctx.lineTo(x+length,v+height*rnd()*.057);
          ctx.lineTo(x+length*.42,v+height*.013);
          ctx.lineTo(x+length*.68,v+height*.045);
          ctx.lineTo(x,v+height*.022);
        }
      }
      ctx.fill();
    };
    const ridge=(edge,mid,amp,col,trees)=>{
      const phase=rnd()*6;
      let noise=0,prev=-1;
      ctx.beginPath();ctx.moveTo(0,shore+1);
      const points=[];
      for(let x=0;x<=w;x++){
        const t=x/w;
        noise=noise*.92+(rnd()-.5)*.003;
        const wave=Math.sin(t*12+phase)*.48+Math.sin(t*25+phase)*.28+Math.cos(t*58-phase)*.16+Math.cos(t*103+phase)*.063;
        const y=h*(mid-(mid-edge)*Math.pow(Math.abs(t*2-1),1.14)+amp*wave+noise*.48);
        ctx.lineTo(x,y);
        if(trees && x>prev && y<shore) {
          const z=s*trees*(.15+rnd()**2);
          points.push([x,y+z*.16,z,col]);prev=x+Math.max(.8,z*.11);
        }
      }
      ctx.lineTo(w,shore+1);fill(col);points.forEach(pt=>pine(...pt));
    };
    ridge(.62,.799,.063,night?'#50577a':'#aba1a0',0);
    ridge(.66,.83,.05,night?'#374668':'#788e9a',.008);
    ridge(.714,.848,.036,night?'#23395b':'#54768a',.024);
    ridge(.752,.87,.018,night?'#132a49':'#33596c',.041);
    // A scattering of amber windows and their reflections.
    const lights=[];
    for(let i=0;i<105;i++){
      const t=.10+rnd()*.81, x=t*w,y=shore-h*(.004+Math.abs(t-.48)*rnd()*.083);
      if(t>.39&&t<.60) continue;
      const r=.37+rnd()*.94;
      if(night){glow(x,y,6*r,'#ffab4c75');circle(x,y,r,'#ffe3a8');lights.push([x,r]);}
    }
    const ink=night?'#0a1c35':'#254353';
    ridge(.798,.908,.017,ink,.07);
    gradient(shore,h,night?[[0,'#b99594'],[.13,'#626583'],[.42,'#384c6f'],[1,'#12294b']]:
      [[0,'#e5bb99'],[.58,'#80a1b2'],[1,'#3a667f']]);
    for(let i=0;i<950;i++){
      const t=rnd(),x=rnd()*w,y=shore+(h-shore)*t;
      line(x,y,x+rnd()*w*.056,y,rnd()>.58?'#f0cdb428':'#13274433',.4+rnd());
    }
    for (const [x,r] of lights) {
      for(let i=0;i<8;i++){
        const y=shore+rnd()**2*h*.042*r;
        line(x-rnd()*5,y,x+rnd()*4,y,'#ffcb7f61',.8);
      }
    }
    for(let side=0;side<=1;side++){
      ctx.save();
      if(side){ctx.translate(w,0);ctx.scale(-1,1)}
      ctx.beginPath();ctx.moveTo(0,h*.824);ctx.lineTo(w*.31,shore);ctx.lineTo(0,h*.887);fill(ink);
      const dark=night?'#061328':'#193645';
      ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,h*.86);
      ctx.quadraticCurveTo(.17*w,h*.9,w*.4,h);fill(dark);
      for(let i=0;i<70;i++){
        const t=.32*rnd(),z=(.32-t)*s*(.24+.51*rnd());
        pine(t*w,h*(.875+t*.4),z,dark);
      }
      for (const [t,z] of [[.018,.42],[.063,.32],[.11,.23],[.158,.17],[.21,.112]]) {
        pine(w*t,h*(.90+t*.35),s*z*(side?.91:1),dark);
      }
      ctx.restore();
    }
    // Fine film grain softens gradient banding. The tile is generated once per repaint.
    const tile=document.createElement('canvas');tile.width=tile.height=150;
    const brush=tile.getContext('2d'),noise=brush.createImageData(150,150);
    for(let i=0;i<noise.data.length;i+=4) {
      const v=rnd()>.5?255:0;
      noise.data[i]=noise.data[i+1]=noise.data[i+2]=v;noise.data[i+3]=rnd()*10;
    }
    brush.putImageData(noise,0,0);
    ctx.fillStyle=ctx.createPattern(tile,'repeat');ctx.fillRect(0,0,w,h);
  }
  paint();
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-light']});
  addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(paint,140)});
})();
