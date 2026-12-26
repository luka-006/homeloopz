# python3 bodybase.py edits/<id>.json [--stills 0.5,2.1 out.jpg]   builds the picture track (60 fps) from the 3D clips:
# time remap, tremble, glow (dim or hotter), camera tracking, embers, shake, flash. Positions are in 1080x1920 units of the clip.
import cv2,numpy as np,json,sys,subprocess,math,os
s=json.load(open(sys.argv[1])); FPS=60; N=round(s['dur']*FPS); W,H=1080,1920; out=f"public/cut/{s['id']}.mp4"
still=[round(float(x)*FPS) for x in sys.argv[3].split(',')] if '--stills' in sys.argv else None
L={}
def load(n):
    if n in L: return L[n]
    if not os.path.exists(n) and n.endswith('.png'): n0,n=n,n[:-4]+'.jpg'; L[n0]=[cv2.imread(n)]; return L[n0]
    if n.endswith(('.png','.jpg')): im=cv2.imread(n); L[n]=[im]; return L[n]
    c=cv2.VideoCapture(n); f=[]
    while True:
        ok,a=c.read()
        if not ok: break
        f.append(cv2.imencode('.jpg',a,[cv2.IMWRITE_JPEG_QUALITY,95])[1])
    L[n]=f; return f
ease=lambda x:4*x**3 if x<.5 else 1-(-2*x+2)**3/2
sine=lambda x:.5-.5*math.cos(math.pi*x)
def key(v,t,smooth=False):   # number, or [[time,value],...]
    if v is None: return 0.
    if not isinstance(v,list): return float(v)
    if smooth:
        for (a,x),(b,y) in zip(v,v[1:]):
            if a<=t<=b: return x+(y-x)*sine((t-a)/max(1e-6,b-a))
        return float(v[0][1] if t<v[0][0] else v[-1][1])
    return float(np.interp(t,[x[0] for x in v],[x[1] for x in v]))
trem=lambda t,hz=8.3:.5+.5*math.sin(2*math.pi*hz*t+.7*math.sin(2*math.pi*1.7*t)+.4*math.sin(2*math.pi*3.1*t))   # 0..1, uneven like a tired muscle
def pos(c,t,d,T):
    a,b=c.get('f',[0,0])
    if c['map']=='rep':
        p=t/d; e=ease(min(1,p/.47)) if p<.47 else 1 if p<.64 else 1-sine(min(1,(p-.64)/.33)); return a+(b-a)*e
    if c['map']=='grind':   # keys give the depth 0..1, trem takes a little of it away
        e=key(c['keys'],t,True); return a+(b-a)*max(0,e-key(c.get('trem'),t)*trem(T)*min(1,e*3))
    if c['map']=='hold':    # stay at the top: sag and trem are hip drops in pixels, drop turns pixels into a source frame
        px=(key(c.get('sag'),T)+key(c.get('trem'),T)*trem(T))*c.get('scale',1); return float(np.interp(px,c['drop'][0],c['drop'][1]))
    if c['map']=='keys':
        k=c['keys']; return float(np.interp(t,[x[0] for x in k],[x[1] for x in k]))
    return a+(b-a)*t/d
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); vig=1-.34*np.clip((((xx-W/2)/(W*.78))**2+((yy-H/2)/(H*.66))**2)-.25,0,1); vig=np.repeat((vig*255).astype(np.uint8)[...,None],3,2)
hits=[x if isinstance(x,list) else [x,1] for x in s['hits']]; rng=np.random.default_rng(4); grain=[rng.normal(0,2.3,(H//2,W//2)).astype(np.float32) for _ in range(6)]
warmL=np.clip((np.arange(256)-30)*255/90,0,255).astype(np.uint8); greyL=np.clip(np.arange(256)*.72,0,255).astype(np.uint8)
def glow(a,k):   # k<1 cools the lit muscles down to dark metal, k>1 makes them hotter
    if abs(k-1)<.02: return a
    m=cv2.GaussianBlur(cv2.LUT(cv2.subtract(a[...,2],a[...,0]),warmL),(0,0),2.2)
    if k<1:
        g=cv2.LUT(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY),greyL); w=cv2.convertScaleAbs(m,alpha=1-k); w3=cv2.merge([w,w,w]); return cv2.add(cv2.multiply(a,cv2.bitwise_not(w3),scale=1/255.),cv2.multiply(cv2.merge([g,g,g]),w3,scale=1/255.))
    b,g,r=cv2.split(cv2.multiply(a,cv2.merge([m,m,m]),scale=1/255.)); x=k-1; return cv2.add(a,cv2.merge([cv2.convertScaleAbs(b,alpha=.45*x),cv2.convertScaleAbs(g,alpha=.8*x),cv2.convertScaleAbs(r,alpha=.3*x)]))
def warm(a,w,k,e=0):   # leftover heat on cold metal: soft ellipses [x,y,rx,ry,angle], "deep" is the same list for the low pose (e=1)
    if k<=.02: return a
    q=a.shape[1]/1080; h,wd=a.shape[0]//4,a.shape[1]//4; m=np.zeros((h,wd),np.uint8)
    for j,A in enumerate(w['at']):
        x,y,rx,ry,an=[u+(v-u)*e for u,v in zip(A,w['deep'][j])] if 'deep' in w else A; cv2.ellipse(m,(int(x*q/4),int(y*q/4)),(int(rx*q/4),int(ry*q/4)),an,0,360,255,-1,cv2.LINE_AA)
    m=cv2.resize(cv2.GaussianBlur(m,(0,0),9*q),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR); m=cv2.multiply(m,cv2.LUT(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY),np.clip((np.arange(256)-34)*5,0,255).astype(np.uint8)),scale=k/255.)
    keep=cv2.merge([cv2.bitwise_not(cv2.convertScaleAbs(m,alpha=.86)),cv2.bitwise_not(cv2.convertScaleAbs(m,alpha=.62)),cv2.bitwise_not(cv2.convertScaleAbs(m,alpha=.02))]); return cv2.add(cv2.multiply(a,keep,scale=1/255.),cv2.merge([m*0,cv2.convertScaleAbs(m,alpha=.03),cv2.convertScaleAbs(m,alpha=.2)]))
def borders(f,x0,y0,x1,y1):   # the clip does not fill the frame: extend it with soft rows and columns instead of streaks
    x0,y0,x1,y1=[int(round(v)) for v in (x0,y0,x1,y1)]
    if x0>0: c=cv2.GaussianBlur(f[:,x0+2:x0+12].mean(1,keepdims=True).astype(np.float32),(1,0),sigmaX=.1,sigmaY=2.5).reshape(H,1,3); f[:,:x0+2]=np.clip(c+.5,0,255).astype(np.uint8)
    if x1<W: c=cv2.GaussianBlur(f[:,x1-12:x1-2].mean(1,keepdims=True).astype(np.float32),(1,0),sigmaX=.1,sigmaY=2.5).reshape(H,1,3); f[:,x1-2:]=np.clip(c+.5,0,255).astype(np.uint8)
    for top in (1,0):
        if (top and y0<=0) or (not top and y1>=H): continue
        r=f[y0+3:y0+15] if top else f[y1-15:y1-3]; r=cv2.GaussianBlur(r.mean(0,keepdims=True).astype(np.float32),(0,0),sigmaX=46,sigmaY=.1).reshape(1,W,3); n=60; w=np.linspace(1,0,n,dtype=np.float32)[:,None,None]
        if top: f[y0:y0+n]=np.clip(f[y0:y0+n]*(1-w)+r*w+.5,0,255).astype(np.uint8); f[:y0+1]=np.clip(r+.5,0,255).astype(np.uint8)
        else: w=w[::-1]; f[y1-n:y1]=np.clip(f[y1-n:y1]*(1-w)+r*w+.5,0,255).astype(np.uint8); k=H-y1+1; f[y1-1:]=np.clip(r*np.linspace(1,.35,k,dtype=np.float32)[:,None,None]+.5,0,255).astype(np.uint8)
    return f
E=[]   # embers: born over time inside a cut, drawn in clip units so they stay with the body
for ci,c in enumerate(s['cuts']):
    if 'embers' not in c: continue
    r=np.random.default_rng(11+ci); a0=c['at']; b0=s['cuts'][ci+1]['at'] if ci+1<len(s['cuts']) else s['dur']; t=a0
    while t<b0:
        q=key(c['embers']['rate'],t); t+=1/60
        for _ in range(r.poisson(max(0,q)/60)): x,y,rx,ry=c['embers']['box']; E.append((ci,t,r.uniform(.5,1.15),x+rx*r.uniform(-1,1),y+ry*r.uniform(-1,1),r.normal(0,26),-r.uniform(150,430),r.uniform(1.1,3.1)*c['embers'].get('size',1),r.uniform(0,6.3)))
if not still: os.makedirs('public/cut',exist_ok=True); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-c:v','libx264','-preset','veryfast','-crf','12',out],stdin=subprocess.PIPE)
C=s['cuts']; cam=[]; got=[]
for n in (still or range(N)):
    t=n/FPS; i=max(k for k in range(len(C)) if C[k]['at']<=t+1e-6); c=C[i]; end=C[i+1]['at'] if i+1<len(C) else s['dur']; d=end-c['at']; u=t-c['at']; F=load(c['src']); fr=0
    if len(F)==1: a=F[0]
    else: fr=pos(c,u,d,t); a=cv2.imdecode(F[int(np.clip(round(fr),0,len(F)-1))],1)
    for x in c.get('flick',[]):   # a lit frame of the same pose blinks through
        if x[0]<=t<x[1]: a=cv2.max(a,cv2.imdecode(F[x[2]],1))
    gk=key(c.get('glow',1),t) if 'glow' in c else 1.
    if 'warm' in c: dp=(fr-c['f'][0])/max(1,c['warm'].get('low',214)-c['f'][0]) if 'deep' in c['warm'] else 0; a=warm(a,c['warm'],key(c['warm']['k'],t)*max(0,1-dp)**.6,dp)
    h=sum(k*math.exp(-(t-x)*7) for x,k in hits if t>=x); z=c.get('z',1)*(1+c.get('push',0)*u/d+c.get('punch',0)*math.exp(-u*9)+.022*h); k=a.shape[1]; S=W/k*z; sh=7*h+c.get('shake',0)*math.exp(-u*6); qk=key(c.get('quake'),t)
    sw=2*math.pi*t/s['dur']; dx=sh*math.sin(t*97)+2.2*math.sin(3*sw)+qk*(.6*math.sin(t*61)+.5*math.sin(t*83+1)); dy=sh*math.cos(t*83)+2.2*math.cos(2*sw)+qk*(.6*math.cos(t*67)+.5*math.sin(t*91+2)); fx,fy=c.get('fx',.5)*k,c.get('fy',.5)*a.shape[0]
    if 'arm' in c:   # keep one line of the body (arms) at a set height while it moves: [[frame,y],...] and the two screen heights
        A=c['arm']; ya=key(A['line'],fr); e=(ya-A['line'][0][1])/(A['line'][-1][1]-A['line'][0][1]); tx=c['tx']*z/c['z']+(1-z/c['z'])*W*.5+dx; ty=A['to'][0]+(A['to'][1]-A['to'][0])*e-ya*z+dy
    elif 'tx' in c: tx=c['tx']*z/c['z']+(1-z/c['z'])*W*.5+dx; ty=c['ty']*z/c['z']+(1-z/c['z'])*H*c.get('py',.6)+dy
    else:
        tx=W*c.get('px',c.get('fx',.5))-fx*S+dx; ty=H*c.get('py',c.get('fy',.5))-fy*S+dy; m=14
        if S*k>W+2*m: tx=min(0,max(W-S*k,tx))
        if S*a.shape[0]>H+2*m: ty=min(0,max(H-S*a.shape[0],ty))
    cam.append([round(S,5),round(tx,2),round(ty,2)])
    f=cv2.warpAffine(a,np.float32([[S,0,tx],[0,S,ty]]),(W,H),flags=cv2.INTER_LINEAR if S<1.3 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); x1,y1=tx+k*S,ty+a.shape[0]*S
    if tx>1 or ty>1 or x1<W-1 or y1<H-1: f=borders(f,tx,ty,x1,y1)
    if 'fade' in c: q=c['fade']; f[H-q:]=cv2.multiply(f[H-q:],np.repeat(np.repeat((np.linspace(1,.3,q)*255).astype(np.uint8)[:,None,None],W,1),3,2),scale=1/255.)
    f=glow(f,gk)
    q=cv2.resize(f,(W//4,H//4),interpolation=cv2.INTER_AREA).astype(np.float32); hot=np.clip((q[...,2]-q[...,0]-95)/90,0,1)*np.clip((q[...,2]-150)/60,0,1); g=q*hot[...,None]
    if hot.sum()>40:
        b=cv2.GaussianBlur(g,(0,0),9)*.5+cv2.GaussianBlur(g,(0,0),26)*.7
        if gk>1.2: b+=cv2.resize(cv2.GaussianBlur(cv2.resize(g,(W//16,H//16),interpolation=cv2.INTER_AREA),(0,0),15),(W//4,H//4))*np.float32([.55,.75,1])*(gk-1.2)*.9
        b=cv2.resize(np.clip(b*((.35+.85*min(h,1.2))*max(gk,.6)**.7+.35*max(0,gk-1)),0,255).astype(np.uint8),(W,H),interpolation=cv2.INTER_LINEAR); f=cv2.add(f,b)
    if E:
        em=np.zeros((H//2,W//2,3),np.uint8); any_=False
        for ci,t0,life,x,y,vx,vy,r,ph in E:
            v=(t-t0)/life
            if ci!=i or not 0<=v<1: continue
            px=(x+vx*(t-t0)+9*math.sin(ph+(t-t0)*7))*z+tx; py=(y+vy*(t-t0)*(1-.25*v))*z+ty; br=min(1,v*8)*(1-v)**1.3*(.75+.25*math.sin(ph+t*40)); any_=True
            cv2.circle(em,(int(px*4),int(py*4)),int(max(.8,r*z*(1-.5*v)*.5)*8),(60*br*(1-v),150*br*(1-.5*v),255*br),-1,cv2.LINE_AA,3)
        if any_: em=cv2.resize(em,(W,H),interpolation=cv2.INTER_LINEAR); f=cv2.add(f,cv2.add(em,cv2.resize(cv2.convertScaleAbs(cv2.GaussianBlur(cv2.resize(em,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),3),alpha=2.2),(W,H),interpolation=cv2.INTER_LINEAR)))
    f=cv2.multiply(f,vig,scale=1/255.); gr=cv2.resize(grain[n%6],(W,H)); f=cv2.add(f,np.repeat(np.clip(gr,-9,9)[...,None],3,2),dtype=cv2.CV_8U)
    fl=c.get('flash',0)*math.exp(-u*16)
    if fl>.02: f=cv2.addWeighted(f,1-fl*.6,np.full_like(f,255),fl*.6,0)
    if still: got.append(cv2.resize(f,(W*3//8,H*3//8),interpolation=cv2.INTER_AREA)); continue
    p.stdin.write(cv2.cvtColor(f,cv2.COLOR_BGR2RGB).tobytes())
if still: k=min(6,len(got)); got+=[got[0]*0]*(-len(got)%k); cv2.imwrite(sys.argv[4],np.vstack([np.hstack(got[j:j+k]) for j in range(0,len(got),k)]),[1,88])
else: p.stdin.close(); p.wait(); json.dump(cam,open(out[:-3]+'cam.json','w')); print(out,N)
