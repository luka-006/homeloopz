(function(){
  /* "Feel the weight": a TPE loop band hooked over a steel peg on the left and a rubber grip
     you drag on the right, seen from slightly above. The loop is a belt around the two posts:
     the near strand shows the real printed face (sliced from the product photo), the far strand
     shows its inner face through the loop. Stretching thins the band (volume is kept), lightens it
     and smooths the creases it has when slack. The grip is a mass on the band's nonlinear spring,
     pulled by the finger through a stiff hand spring, so heavier bands lag further behind. */
  var BANDS=[{n:'X-Light',lb:'5 to 10 lb',c:'#3bbf3a',k:1},{n:'Light',lb:'10 to 15 lb',c:'#1f3fb4',k:1.8},{n:'Medium',lb:'15 to 20 lb',c:'#f6d01f',k:3},{n:'Heavy',lb:'20 to 30 lb',c:'#e3241c',k:4.8},{n:'X-Heavy',lb:'30 to 40 lb',c:'#1d1d20',k:7.5}];
  var cv=document.getElementById('ftwPad'); if(!cv) return;
  var ctx=cv.getContext('2d');
  var tenEl=document.getElementById('ftwTen'), nameEl=document.getElementById('ftwName'), lbEl=document.getElementById('ftwLb');
  if(!ctx) return;
  var statusEl=document.getElementById('ftwStatus'), hitsEl=document.getElementById('ftwHits');
  var reset=document.getElementById('ftwReset'), pull=document.getElementById('ftwPull');
  var dots=document.querySelectorAll('.ftw-score i'), picks=Array.from(document.querySelectorAll('.ftw-picks button'));
  var goals=[[32,62],[67,90],[45,63]], hits=0, pointer=null, span=1;
  function target(){return goals[hits];}
  function inside(){return !!target()&&shown>=target()[0]&&shown<=target()[1];}
  function status(text,ready){
    if(statusEl.textContent!==text) statusEl.textContent=text;
    statusEl.classList.toggle('ready',!!ready);
  }
  function score(){
    hitsEl.textContent=hits+' / '+goals.length;
    dots.forEach(function(dot,i){dot.classList.toggle('hit',i<hits);});
    reset.hidden=!!target(); pull.hidden=!target();
    cv.setAttribute('aria-disabled',String(!target()));
  }
  var H=140, KB=460, KH=3300, AX=1.5;
  /* view: ground depth squashed by KY, wrap radius R, post radius RP and height HP, band face HW0 */
  var KY=0.62, R=12, RP=10.5, HP=44, HW0=24, NS=34, NA=14;
  var cur=0, W=320, D=1, L0=128, A={x:34,y:84}, E={x:0,y:0}, V={x:0,y:0}, T={x:0,y:0}, grab={x:0,y:0};
  var q=0, qv=0, drag=false, keyHand=-1, raf=0, last=0, shown=-1, imgs=[], cols=[], tension=0, prevVy=0;
  var rmq=window.matchMedia('(prefers-reduced-motion: reduce)');
  function rm(){return rmq.matches;}
  function hexc(h){return [parseInt(h.substr(1,2),16),parseInt(h.substr(3,2),16),parseInt(h.substr(5,2),16)];}
  function avg(im){
    try{var c=document.createElement('canvas');c.width=32;c.height=8;var x=c.getContext('2d');
      x.drawImage(im,im.naturalWidth*0.32,im.naturalHeight*0.3,im.naturalWidth*0.5,im.naturalHeight*0.45,0,0,32,8);
      var d=x.getImageData(0,0,32,8).data,r=0,g=0,b=0,n=d.length/4;for(var k=0;k<d.length;k+=4){r+=d[k];g+=d[k+1];b+=d[k+2];}return [r/n,g/n,b/n];}catch(e){return null;}
  }
  function img(i){if(!imgs[i]){var im=new Image();im.decoding='async';im.onload=function(){cols[i]=avg(im);if(i===cur)draw();};im.src='ftw-band-'+i+'.webp';imgs[i]=im;}return imgs[i];}
  function col(){return cols[cur]||hexc(BANDS[cur].c);}
  function rgb(c,s,add,a){var f=function(v){return Math.max(0,Math.min(255,Math.round(v*s+add)));};return 'rgba('+f(c[0])+','+f(c[1])+','+f(c[2])+','+(a==null?1:a)+')';}
  function rest(){
    if(raf) cancelAnimationFrame(raf);
    raf=last=0;
    E.x=A.x+L0;E.y=A.y;V.x=V.y=prevVy=0;q=qv=0;
  }
  // Solve the equilibrium at full travel. Every band has a reachable target
  // even when a stiff spring leaves the handle well behind the fingertip.
  function calibrate(){
    var lo=0, hi=reach()-L0;
    for(var i=0;i<16;i++){
      var x=(lo+hi)/2;
      if(x+axial(x)/KH<reach()-L0) lo=x; else hi=x;
    }
    span=hi;
    rest(); draw();
  }
  function size(){
    var r=cv.getBoundingClientRect(); if(!r.width) return;
    if(span>1&&W===r.width&&D===Math.min(2,window.devicePixelRatio||1)) return;
    if(drag) release(false);
    W=r.width; D=Math.min(2,window.devicePixelRatio||1);
    cv.width=Math.round(W*D); cv.height=Math.round(H*D);
    A.x=24; A.y=92; L0=Math.round((W-48)*0.43); calibrate();
  }
  function kb(){return KB*BANDS[cur].k;}
  function reach(){return Math.min(W-20-A.x,L0*2.4);}
  function ymin(){return HP+22;} function ymax(){return H-26;}
  /* axial force of the band for an extension x (px): stiffens as it stretches, barely pushes when slack */
  function axial(x){return x>0?kb()*x*(1+AX*(x/L0)*(x/L0)):kb()*x;}
  function clampTarget(){
    var dx=T.x-A.x, dy=T.y-A.y, L=Math.hypot(dx,dy)||1, ang=Math.atan2(dy,dx), lim=0.95;
    ang=Math.max(-lim,Math.min(lim,ang)); L=Math.max(L0*0.42,Math.min(reach(),L));
    T.x=A.x+Math.cos(ang)*L; T.y=Math.max(ymin(),Math.min(ymax(),A.y+Math.sin(ang)*L));
  }
  function step(h){
    var dx=E.x-A.x, dy=E.y-A.y, L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L, F=axial(L-L0);
    var k=kb(), fx=-F*ux, fy=-F*uy-k*0.35*dy, c=2*(rm()||L<L0?1:0.4)*Math.sqrt(k*(1+AX*0.3));
    if(drag){var kh=KH; fx+=kh*(T.x-E.x); fy+=kh*(T.y-E.y); c=2*(rm()?1:0.55)*Math.sqrt(kh+k);}
    V.x+=(fx-c*V.x)*h; V.y+=(fy-c*V.y)*h; E.x+=V.x*h; E.y+=V.y*h;
    /* keep the grip in a sane range: never folded back onto the peg, never past full stretch */
    dx=E.x-A.x; dy=E.y-A.y; L=Math.hypot(dx,dy)||1;
    var lo=L0*0.4, hi=reach()+6;
    if(L<lo||L>hi){var Lc=L<lo?lo:hi, vr=(V.x*dx+V.y*dy)/L; E.x=A.x+dx/L*Lc; E.y=A.y+dy/L*Lc; if((L<lo&&vr<0)||(L>hi&&vr>0)){V.x-=1.2*vr*dx/L; V.y-=1.2*vr*dy/L;}}
    if(E.x<A.x+L0*0.3){E.x=A.x+L0*0.3; if(V.x<0)V.x*=-0.2;}
    E.y=Math.max(ymin()-4,Math.min(ymax()+2,E.y));
    /* first transverse mode: higher pitch under tension, kicked by sideways acceleration */
    var ext=Math.max(0,L-L0)/L0, wq=2*Math.PI*(3.2+6*Math.sqrt(ext)*Math.sqrt(BANDS[cur].k)), ay=(V.y-prevVy)/h; prevVy=V.y;
    if(rm()){q=0;qv=0;} else {qv+=(-wq*wq*q-2*0.11*wq*qv-0.04*ay*Math.min(1,ext*3))*h; q+=qv*h; q=Math.max(-14,Math.min(14,q));}
  }
  function tick(now){
    raf=0; var dt=last?Math.min(0.05,(now-last)/1000):1/60; last=now;
    var n=Math.ceil(dt*480), h=dt/n; for(var i=0;i<n;i++) step(h);
    draw();
    // A held, stationary handle needs no redraw until the next input.
    if(drag&&Math.abs(V.x)+Math.abs(V.y)<0.05&&Math.abs(q)<0.05&&Math.abs(qv)<0.2){last=0;return;}
    var settled=!drag&&Math.abs(V.x)+Math.abs(V.y)<1.5&&Math.abs(E.x-A.x-L0)<0.4&&Math.abs(E.y-A.y)<0.4&&Math.abs(q)<0.2&&Math.abs(qv)<2;
    if(settled){rest();draw();last=0;} else raf=requestAnimationFrame(tick);
  }
  function go(){if(!raf){last=0;raf=requestAnimationFrame(tick);}}

  function drawZone(){
    if(!target()) return;
    var start=A.x+L0, x=start+span*target()[0]/100, end=start+span*target()[1]/100;
    ctx.save();
    ctx.fillStyle=drag&&inside()?'#9ae6ad':'#ffd23f';
    ctx.fillRect(x,12,end-x,H-24);
    ctx.strokeStyle='#1e1b16'; ctx.lineWidth=1.5; ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.moveTo(x,12);ctx.lineTo(x,H-12);ctx.moveTo(end,12);ctx.lineTo(end,H-12);ctx.stroke();
    ctx.setLineDash([]);
    if(!drag&&Math.abs(E.x-start)<1&&x-start>32){
      var a=start+16;
      ctx.lineWidth=2;ctx.lineCap='round';ctx.lineJoin='round';
      ctx.beginPath();ctx.moveTo(a,66);ctx.lineTo(a+18,66);ctx.lineTo(a+12,60);ctx.moveTo(a+18,66);ctx.lineTo(a+12,72);ctx.stroke();
    }
    ctx.restore();
  }

  var LX=-0.45, LG=0.89; /* light from the upper left, toward the viewer (ground plane) */
  function draw(){
    var b=BANDS[cur], c=col(), im=img(cur), ok=im.complete&&im.naturalWidth, i, k;
    ctx.setTransform(D,0,0,D,0,0); ctx.clearRect(0,0,W,H);
    var yc=A.y, ax=A.x, ag=A.y, ex=E.x, eg=yc+(E.y-yc)/KY;
    var dx=ex-ax, dg=eg-ag, Lg=Math.hypot(dx,dg)||1, ux=dx/Lg, ug=dg/Lg, nx=-ug, ng=ux;
    var Lp=Math.hypot(E.x-A.x,E.y-A.y), ext=Math.max(0,Lp-L0)/L0;
    var Cn=2*L0*1.01+2*Math.PI*R, exc=(Cn-(2*Lg+2*Math.PI*R))/2;
    var bow=exc>0?Math.min(0.3*Lg,2*Math.sqrt(exc*Lg)/Math.PI):0;
    var lam=Math.max(1,(2*Lp+2*Math.PI*R)/Cn), qq=0.6*q;
    tension=Math.max(0,Math.min(1,(E.x-A.x-L0)/span));
    var wasIn=inside(), pct=Math.round(tension*100);
    if(pct!==shown){
      shown=pct; tenEl.textContent=pct;
      cv.setAttribute('aria-valuenow',pct);
      cv.setAttribute('aria-valuetext',pct+'%'+(target()?', goal '+target().join(' to ')+'%':', complete'));
    }
    if(drag){
      status(inside()?'Release now!':shown<target()[0]?'Pull a little farther':'Ease back',inside());
      if(!wasIn&&inside()&&pointer!==null&&!rm()&&navigator.vibrate) navigator.vibrate(12);
    }
    drawZone();
    var slackA=Math.max(0,Math.min(1,1-(Lp-L0*0.92)/(0.14*L0)));
    function hwAt(s){return HW0*(1-(1-1/Math.sqrt(lam))*(0.72+0.28*Math.sin(Math.PI*s)));}
    /* sample the belt: near strand A->E, wrap round the grip, far strand E->A, wrap round the peg */
    var P=[];
    function strand(sign,amp){
      for(i=0;i<=NS;i++){var s=sign>0?i/NS:1-i/NS, sn=Math.sin(Math.PI*s), off=R+amp*sn+0.08*bow*Math.sin(2*Math.PI*s);
        var dof=amp*Math.PI*Math.cos(Math.PI*s)+0.16*Math.PI*bow*Math.cos(2*Math.PI*s);
        var mx=sign*nx*Lg-ux*dof, mg=sign*ng*Lg-ug*dof, ml=Math.hypot(mx,mg)||1;
        P.push({x:ax+dx*s+sign*nx*off, g:ag+dg*s+sign*ng*off, nx:mx/ml, ng:mg/ml, hw:hwAt(s), s:s, k:sign>0?1:2});}
    }
    function wrap(cx,cg,dir){
      for(i=1;i<NA;i++){var th=Math.PI*i/NA, cs=Math.cos(th), sn=Math.sin(th);
        var vx=dir*(nx*cs+ux*sn), vg=dir*(ng*cs+ug*sn);
        P.push({x:cx+R*vx, g:cg+R*vg, nx:vx, ng:vg, hw:hwAt(0), s:0, k:0});}
    }
    strand(1,bow+qq); wrap(ex,eg,1); strand(-1,bow-qq); wrap(ax,ag,-1);
    var M=P.length;
    for(i=0;i<M;i++){P[i].sx=P[i].x; P[i].sy=yc+(P[i].g-yc)*KY;}
    /* contact shadow on the card */
    ctx.save(); ctx.translate(-2000,0); ctx.shadowColor='rgba(60,40,0,'+(0.30-0.06*Math.min(1,ext)).toFixed(3)+')'; ctx.shadowBlur=7*D; ctx.shadowOffsetX=(2000+2)*D; ctx.shadowOffsetY=(4+2*Math.min(1,ext))*D;
    ctx.lineWidth=4; ctx.lineJoin='round'; ctx.strokeStyle='#000'; ctx.beginPath(); ctx.moveTo(P[0].sx,P[0].sy+2); for(i=1;i<M;i++) ctx.lineTo(P[i].sx,P[i].sy+2); ctx.closePath(); ctx.stroke();
    ctx.fillStyle='#000'; ctx.beginPath(); ctx.ellipse(A.x+3,A.y+2,RP+2,(RP+2)*KY,0,0,7); ctx.ellipse(E.x+3,E.y+2,RP+2,(RP+2)*KY,0,0,7); ctx.fill(); ctx.restore();
    /* painter's order: far quads and their rim, the posts, then near quads and their rim */
    var back=[], frontQ=[];
    for(k=0;k<M;k++){var p0=P[k], p1=P[(k+1)%M], it={d:(p0.g+p1.g)/2, a:p0, b:p1, i:k}; ((p0.ng+p1.ng)/2>0.02?frontQ:back).push(it);}
    function byD(u,v){return u.d-v.d;} back.sort(byD); frontQ.sort(byD);
    var lite=1+0.10*Math.min(1,ext), dFront=Math.max(0,nx*LX+ng*LG), sFront=0.55+0.5*dFront;
    var sw=(im.naturalWidth||760)*0.82/NS, sh=(im.naturalHeight||138)*0.74, sy0=(im.naturalHeight||138)*0.06;
    function quad(it,front){
      var a=it.a, e2=it.b, mnx=(a.nx+e2.nx)/2, mng=(a.ng+e2.ng)/2, h0=a.hw, h1=e2.hw;
      if(front&&a.k===1&&e2.k===1&&ok){
        var hh=(h0+h1)/2, s0=Math.min(a.s,e2.s), px=(im.naturalWidth*0.09)+s0*im.naturalWidth*0.82;
        var fx=a.s<e2.s?a:e2, tx=a.s<e2.s?e2:a;
        ctx.setTransform(D*(tx.sx-fx.sx)/sw, D*(tx.sy-fx.sy)/sw, 0, D*hh/sh, D*fx.sx, D*(fx.sy-hh));
        ctx.drawImage(im,px,sy0,sw*1.08,sh,0,0,sw*1.08,sh);
        ctx.setTransform(D,0,0,D,0,0); return;
      }
      var shd;
      if(front){ shd=Math.min(1.12,(0.55+0.5*Math.max(0,mnx*LX+mng*LG))/sFront); }
      else { shd=0.40+0.22*Math.max(0,-(mnx*LX+mng*LG)); }
      var ox=(e2.sx-a.sx), oy=(e2.sy-a.sy), ol=Math.hypot(ox,oy)||1, ex2=0.45*ox/ol, ey2=0.45*oy/ol;
      ctx.fillStyle=rgb(c,shd*lite,front?6*Math.min(1,ext):0);
      ctx.beginPath(); ctx.moveTo(a.sx-ex2,a.sy-ey2); ctx.lineTo(e2.sx+ex2,e2.sy+ey2); ctx.lineTo(e2.sx+ex2,e2.sy-h1+ey2); ctx.lineTo(a.sx-ex2,a.sy-h0-ey2); ctx.closePath(); ctx.fill();
    }
    function rim(list,style,lw){
      var ord=list.slice().sort(function(u,v){return u.i-v.i;}), prev=-9;
      ctx.strokeStyle=style; ctx.lineWidth=lw; ctx.lineJoin='round'; ctx.beginPath();
      for(var r=0;r<ord.length;r++){var it=ord[r]; if(it.i!==(prev+1)%M) ctx.moveTo(it.a.sx,it.a.sy-it.a.hw); ctx.lineTo(it.b.sx,it.b.sy-it.b.hw); prev=it.i;}
      ctx.stroke();
    }
    for(k=0;k<back.length;k++) quad(back[k],false);
    rim(back,rgb(c,0.8,46,0.85),1.2);
    if(ag<eg){post(A.x,A.y,0);post(E.x,E.y,1);} else {post(E.x,E.y,1);post(A.x,A.y,0);}
    for(k=0;k<frontQ.length;k++) quad(frontQ[k],true);
    rim(frontQ,'rgba(255,255,255,0.34)',1);
    /* near strand overlays: stress whitening, a sliding sheen, creases when slack, edge on the card */
    var F=[]; for(i=0;i<=NS;i++) F.push(P[i]);
    function face(v0,v1){ctx.beginPath(); for(i=0;i<=NS;i++){var p=F[i]; i?ctx.lineTo(p.sx,p.sy-p.hw*v0):ctx.moveTo(p.sx,p.sy-p.hw*v0);} for(i=NS;i>=0;i--){var p2=F[i]; ctx.lineTo(p2.sx,p2.sy-p2.hw*v1);} ctx.closePath();}
    var wht=0.16*Math.min(1,ext*1.3);
    if(wht>0.004){var gw=ctx.createLinearGradient(F[0].sx,F[0].sy,F[NS].sx,F[NS].sy); gw.addColorStop(0.05,'rgba(255,255,255,0)'); gw.addColorStop(0.5,'rgba(255,255,255,'+wht.toFixed(3)+')'); gw.addColorStop(0.95,'rgba(255,255,255,0)'); ctx.fillStyle=gw; face(0,1); ctx.fill();}
    var ang=Math.atan2(E.y-A.y,E.x-A.x), uh=0.5+0.36*Math.sin(ang*2.2+(Lp-L0)/L0*1.6)+0.004*q, sa=(0.10+0.2*Math.min(1,ext)+(b.k>7?0.05:0));
    uh=Math.max(0.12,Math.min(0.88,uh));
    var gs=ctx.createLinearGradient(F[0].sx,F[0].sy,F[NS].sx,F[NS].sy);
    gs.addColorStop(0,'rgba(255,255,255,0)'); gs.addColorStop(Math.max(0.01,uh-0.22),'rgba(255,255,255,0)'); gs.addColorStop(uh,'rgba(255,255,255,'+sa.toFixed(3)+')'); gs.addColorStop(Math.min(0.99,uh+0.22),'rgba(255,255,255,0)'); gs.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=gs; face(0.62,0.78); ctx.fill();
    if(slackA>0.02){
      var ca=0.2*slackA;
      for(var side=0;side<2;side++) for(var w=0;w<4;w++){
        var su=side?0.93-w*0.045:0.07+w*0.045, fi=Math.min(NS-1,Math.floor(su*NS)), p=F[fi], pn=F[fi+1], t=su*NS-fi;
        var bx=p.sx+(pn.sx-p.sx)*t, by=p.sy+(pn.sy-p.sy)*t, hw=p.hw, tilt=(side?-1:1)*(2.5+w*0.8)*(w%2?1:-0.6);
        ctx.lineWidth=0.9; ctx.strokeStyle='rgba(0,0,0,'+(ca*(1-w*0.18)).toFixed(3)+')';
        ctx.beginPath(); ctx.moveTo(bx,by-1); ctx.quadraticCurveTo(bx+tilt*0.8,by-hw*0.5,bx+tilt,by-hw+1.5); ctx.stroke();
        ctx.strokeStyle='rgba(255,255,255,'+(ca*0.8*(1-w*0.18)).toFixed(3)+')';
        ctx.beginPath(); ctx.moveTo(bx+1,by-1); ctx.quadraticCurveTo(bx+1+tilt*0.8,by-hw*0.5,bx+1+tilt,by-hw+1.5); ctx.stroke();
      }
    }
    ctx.strokeStyle='rgba(0,0,0,0.28)'; ctx.lineWidth=1; ctx.beginPath(); for(i=0;i<=NS;i++){var pb=F[i]; i?ctx.lineTo(pb.sx,pb.sy):ctx.moveTo(pb.sx,pb.sy);} ctx.stroke();
    /* where the finger is, when the band is holding the grip back */
    if(drag&&keyHand<0){var lag=Math.hypot(T.x-E.x,T.y-E.y); if(lag>10){ctx.strokeStyle='rgba(30,27,22,.28)';ctx.lineWidth=1.5;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(E.x,E.y-HP);ctx.lineTo(T.x,T.y-HP);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(T.x,T.y-HP,9,0,7);ctx.stroke();}}
    // Point at the exact scoring position, even on a narrow phone.
    ctx.fillStyle='#1e1b16'; ctx.beginPath();ctx.moveTo(E.x,29);ctx.lineTo(E.x-6,19);ctx.lineTo(E.x+6,19);ctx.fill();
  }
  function post(x,y,grip){
    var top=y-HP, ry=RP*KY;
    var g=ctx.createLinearGradient(x-RP,0,x+RP,0);
    if(grip){g.addColorStop(0,'#141312');g.addColorStop(0.3,'#55524c');g.addColorStop(0.55,'#2a2825');g.addColorStop(1,'#0c0b0a');}
    else {g.addColorStop(0,'#4b4e52');g.addColorStop(0.28,'#d4d8dc');g.addColorStop(0.5,'#8d9196');g.addColorStop(1,'#35373a');}
    ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(x-RP,top); ctx.lineTo(x-RP,y); ctx.ellipse(x,y,RP,ry,0,Math.PI,0,true); ctx.lineTo(x+RP,top); ctx.closePath(); ctx.fill();
    var gt=ctx.createRadialGradient(x-RP*0.35,top-ry*0.4,1,x,top,RP);
    if(grip){gt.addColorStop(0,'#6a665e');gt.addColorStop(1,'#1c1b19');} else {gt.addColorStop(0,'#f2f4f6');gt.addColorStop(1,'#80858a');}
    ctx.fillStyle=gt; ctx.beginPath(); ctx.ellipse(x,top,RP,ry,0,0,7); ctx.fill();
    if(grip){ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.ellipse(x,top,4.6,4.6*KY,0,0,7); ctx.fill();}
  }
  function release(commit){
    if(!drag) return;
    drag=false; pointer=null; keyHand=-1;
    if(commit&&inside()){
      hits++; score(); shown=-1;
      status(target()?'Nice! Try the next zone.':'Three out of three!',true);
      if(!rm()&&dots[hits-1].animate) dots[hits-1].animate(
        [{transform:'scale(.7)'},{transform:'scale(1.3,1.8)'},{transform:'scaleY(1.3)'}],{duration:320});
    } else if(commit){
      status(shown<target()[0]?'A little short. Try again.':'Too far. Try a softer pull.');
    } else status('Drag to start');
    if(rm()){rest(); draw(); return;}
    if(tension>0) qv+=120+260*tension; go();
  }
  function aim(e){
    var r=cv.getBoundingClientRect();
    T.x=e.clientX-r.left+grab.x; T.y=e.clientY-r.top+grab.y;
    clampTarget(); go();
  }
  cv.addEventListener('pointerdown',function(e){
    if(!target()||drag||e.button!==0||!e.isPrimary) return;
    cv.setPointerCapture(e.pointerId);
    pointer=e.pointerId; drag=true;
    var r=cv.getBoundingClientRect(), x=e.clientX-r.left;
    grab.x=Math.abs(E.x-x)<25?E.x-x:0; grab.y=A.y-e.clientY+r.top;
    aim(e);
  });
  cv.addEventListener('pointermove',function(e){if(pointer===e.pointerId) aim(e);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(ev){
    cv.addEventListener(ev,function(e){if(e.pointerId===pointer) release(ev==='pointerup');});
  });
  cv.addEventListener('keydown',function(e){
    if(!target()||pointer!==null) return;
    var k=e.key;
    if(k==='Escape'){release(false);return;}
    if(k==='Enter'||k===' '){e.preventDefault();release(true);return;}
    if(!['ArrowRight','ArrowUp','ArrowLeft','ArrowDown','Home','End'].includes(k)) return;
    e.preventDefault();
    var next=Math.max(0,keyHand)+(k==='ArrowRight'||k==='ArrowUp'?5:-5);
    keyHand=k==='Home'?0:k==='End'?100:Math.max(0,Math.min(100,next));
    // Keyboard increments refer to the displayed percentage, not finger travel.
    rest();
    var x=span*keyHand/100;
    drag=true; T.x=A.x+L0+x+axial(x)/KH; T.y=A.y;
    E.x=A.x+L0+x; E.y=A.y; V.x=V.y=0; draw();
  });
  cv.addEventListener('blur',function(){if(keyHand>=0) release(false);});
  window.addEventListener('blur',function(){release(false);});
  reset.addEventListener('click',function(){
    hits=0; shown=-1; score(); rest(); draw(); status('Drag to start'); cv.focus({preventScroll:true});
  });
  picks.forEach(function(bt,i){
    bt.tabIndex=i===cur?0:-1;
    bt.addEventListener('click',function(){
      release(false);
      cur=i;
      picks.forEach(function(o){o.setAttribute('aria-checked',String(o===bt));o.tabIndex=o===bt?0:-1;});
      nameEl.textContent=BANDS[cur].n; lbEl.textContent=BANDS[cur].lb;
      calibrate();
      if(target()) status('Drag to start');
    });
    bt.addEventListener('keydown',function(e){
      var dir={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
      if(!dir) return;
      e.preventDefault();
      var next=picks[(i+dir+picks.length)%picks.length];next.focus();next.click();
    });
  });
  /* load the first band now and the rest once the card is near the screen */
  img(0);
  if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){if(es.some(function(x){return x.isIntersecting;})){for(var i=1;i<5;i++)img(i);io.disconnect();}},{rootMargin:'400px'});io.observe(cv);} else for(var j=1;j<5;j++)img(j);
  window.addEventListener('resize',size); size();
})();
