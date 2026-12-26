# python3 mixbody.py edits/<id>.json out.wav   music and effects, with a voice on top if the spec has "vo", even loudness (about -14 LUFS) without pumping.
# Made here, no samples: down (power off), tick (clock), stuck (jammed clock), up (count goes back), heart, rumble (with the tremble of bodybase.py),
# buzz (phone on a rug), slap (flat rubber landing), snap (stretched band let go, [time, volume, pitch])
import json,sys,os,subprocess,re,numpy as np
s=json.load(open(sys.argv[1])); out=sys.argv[2]; SR=48000; N=int(s['dur']*SR)
def need(f,url):   # tracks and sounds are downloaded on first use
    if not os.path.exists(f): os.makedirs(os.path.dirname(f),exist_ok=True); subprocess.run(['curl','-sfL','-m','90','-A','Mozilla/5.0','-o',f,url],check=True)
    return f
music=lambda i: need(f'audio/m{i}.mp3',f'https://assets.mixkit.co/music/{i}/{i}.mp3')
sound=lambda i: need(f'audio/sfx/{i}.mp3',f'https://assets.mixkit.co/active_storage/sfx/{i}/{i}-preview.mp3')
def ff(a): return np.frombuffer(subprocess.run(['ffmpeg','-v','error',*map(str,a),'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,dtype=np.float32).reshape(-1,2).copy()
def put(m,a,at,v=1.0):
    i=int(round(at*SR)); 
    if i<0: a=a[-i:]; i=0
    j=min(N,i+len(a)); m[i:j]+=a[:j-i]*v
A=s['audio']; m=A['music']; mu=ff(['-ss',m['from'],'-t',s['dur']+.2,'-i',music(m['id'])])[:N]; mu/=np.sqrt((mu**2).mean())/.17; mix=np.zeros((N,2),np.float32); mu*=np.interp(np.arange(len(mu))/SR,[x[0] for x in m.get('gain',[[0,1]])],[x[1] for x in m.get('gain',[[0,1]])]).astype(np.float32)[:,None]; 
for a,b,hz in m.get('lp',[]):   # muffled part, as if heard from the next room
    X=np.fft.rfft(mu,axis=0); q=np.fft.irfft(X/np.sqrt(1+(np.fft.rfftfreq(len(mu),1/SR)[:,None]/hz)**6),len(mu),axis=0).astype(np.float32); w=np.interp(np.arange(len(mu))/SR,[a-.02,a+.02,b,b+.02],[0,1,1,0]).astype(np.float32)[:,None]; mu=mu*(1-w)+q*w
vo=np.zeros((N,2),np.float32)
if 'vo' in s:   # voice first: cut into parts, a little faster, compressed; the music steps back under it
    for q in s['vo']['segs']:
        a=ff(['-ss',q['a'],'-t',q['b']-q['a'],'-i',s['vo']['file'],'-af',f"atempo={q.get('tempo',1)},highpass=f=85,acompressor=threshold=-20dB:ratio=3:attack=4:release=90:makeup=4,equalizer=f=3600:t=q:w=1.2:g=2.5"]); e=int(.012*SR); a[:e]*=np.linspace(0,1,e)[:,None]; a[-e:]*=np.linspace(1,0,e)[:,None]; put(vo,a,q['at'])
    vo/=np.sqrt((vo[np.abs(vo).max(1)>.02]**2).mean())/.17; env=np.convolve(np.abs(vo).max(1),np.ones(4800)/4800,'same')[:len(mu)]; mu*=(1-m.get('duck',.45)*np.clip(env/.07,0,1)).astype(np.float32)[:,None]
if m.get('out'): k=int(m['out']*SR); mu[-k:]*=np.linspace(1,0,k)[:,None]**1.5
put(mix,mu,0,m.get('vol',1)); mix+=vo
for x in A['sfx']:
    a=ff((['-ss',x['ss']] if 'ss' in x else [])+(['-t',x['dur']] if 'dur' in x else [])+['-i',sound(x['id'])]+(['-af',x['af']] if 'af' in x else [])); a/=max(1e-6,np.abs(a).max()); e=min(len(a),int(x.get('fade',.04)*SR)); a[-e:]*=np.linspace(1,0,e)[:,None]; put(mix,a,x['at'],x['vol'])
for x in A.get('down',[]):   # soft "power off" glide
    d=x.get('dur',.42); t=np.arange(int(d*SR))/SR; f=60+300*np.exp(-t*7); y=np.sin(2*np.pi*np.cumsum(f)/SR)*np.minimum(1,t/.01)*np.exp(-t*5.5)*np.minimum(1,(d-t)/.05); put(mix,np.repeat(y.astype(np.float32)[:,None],2,1),x['at'],x['vol'])
st=lambda y: np.repeat(np.asarray(y,np.float32)[:,None],2,1)
def keyv(v,t): return np.interp(t,[x[0] for x in v],[x[1] for x in v])
def tick(f): t=np.arange(int(.06*SR))/SR; return st(np.sin(2*np.pi*f*t)*np.exp(-t*95)+.5*np.sin(2*np.pi*f*2.7*t)*np.exp(-t*160))
nz=np.random.default_rng(3)
def stuck(): t=np.arange(int(.2*SR))/SR; k=lambda d,g: g*np.where(t>=d,np.sin(2*np.pi*(330*(t-d)-350*(t-d)**2))*np.exp(-np.maximum(0,t-d)*38)+.35*nz.standard_normal(len(t))*np.exp(-np.maximum(0,t-d)*170),0); return st(k(0,.75)+k(.075,.55)+k(.128,.28))
def heart(): t=np.arange(int(.42*SR))/SR; k=lambda d,f,g,q: g*np.where(t>=d,(np.sin(2*np.pi*(f*(t-d)+5*np.exp(-(t-d)*30)/30))+.55*np.sin(4*np.pi*f*(t-d))+.4*np.sin(6*np.pi*f*(t-d)))*np.exp(-np.maximum(0,t-d)*q)*np.minimum(1,np.maximum(0,t-d)/.004),0); return st(k(0,58,.62,17)+k(.16,71,.42,22))
for i,x in enumerate(A.get('tick',[])): put(mix,tick(x[2] if len(x)>2 else (1500 if i%2 else 1900)),x[0],x[1])
for x in A.get('stuck',[]): put(mix,stuck(),x[0],x[1])
for x in A.get('up',[]): t=np.arange(int(.15*SR))/SR; put(mix,st(np.sin(2*np.pi*(420*t+1900*t*t))*np.minimum(1,t/.006)*np.exp(-t*13)),x[0],x[1])
for x in A.get('heart',[]): put(mix,heart(),x[0],x[1])
def band(y,lo,hi): X=np.fft.rfft(y); f=np.fft.rfftfreq(len(y),1/SR); return np.fft.irfft(X*(1/(1+(lo/np.maximum(f,1))**4))*(1/(1+(f/hi)**4)),len(y))
for x in A.get('buzz',[]):
    d=x[2] if len(x)>2 else .3; t=np.arange(int(d*SR))/SR; w=np.sign(np.sin(2*np.pi*158*t))*.5+np.sin(2*np.pi*158*t)+.35*np.sin(2*np.pi*316*t); y=band(w*(.72+.28*np.sin(2*np.pi*31*t)),70,1500)*np.minimum(1,t/.012)*np.minimum(1,(d-t)/.03); put(mix,st(y*.6),x[0],x[1])
for x in A.get('slap',[]): t=np.arange(int(.16*SR))/SR; y=band(nz.standard_normal(len(t))*np.exp(-t*95),260,3200)*1.5+.8*np.sin(2*np.pi*(118*t+3*np.exp(-t*40)/40))*np.exp(-t*34); put(mix,st(y*np.minimum(1,t/.0008)),x[0],x[1])
for x in A.get('snap',[]): f=x[2]; t=np.arange(int(.3*SR))/SR; y=band(nz.standard_normal(len(t))*np.exp(-t*230),700,6500)*1.1+np.sin(2*np.pi*(f*t+f*.9*(1-np.exp(-t*55))/55))*np.exp(-t*19)*.8+.3*np.sin(2*np.pi*(2.02*f*t+f*1.6*(1-np.exp(-t*55))/55))*np.exp(-t*30); put(mix,st(y*np.minimum(1,t/.0006)),x[0],x[1])
if 'rumble' in A:
    t=np.arange(N)/SR; X=np.fft.rfft(nz.standard_normal((N,2)),axis=0); f=np.fft.rfftfreq(N,1/SR)[:,None]; y=np.fft.irfft(X*(1/(1+(38/np.maximum(f,1))**6))*(1/(1+(f/130)**3)),N,axis=0); y/=np.abs(y).max(); tr=.5+.5*np.sin(2*np.pi*8.3*t+.7*np.sin(2*np.pi*1.7*t)+.4*np.sin(2*np.pi*3.1*t)); mix+=(np.tanh(y*2.2)*(keyv(A['rumble'],t)*(.45+.55*tr))[:,None]).astype(np.float32)
raw=out+'.raw'; mix.astype(np.float32).tofile(raw); I=['-f','f32le','-ar',str(SR),'-ac','2','-i',raw]
lu=lambda af: float(re.findall(r'I:\s+(-?[\d.]+) LUFS',subprocess.run(['ffmpeg','-hide_banner',*I,'-af',af+'ebur128','-f','null','-'],capture_output=True,text=True).stderr)[-1])
g=-14-lu('')
for _ in range(3): L=f'volume={g}dB,alimiter=limit=0.79:attack=2:release=60:level=false,'; g+=(-14-lu(L))*.9
subprocess.run(['ffmpeg','-v','error','-y',*I,'-af',L[:-1],'-ar',str(SR),out],check=True); print('gain %.1f dB'%g,'loudness',lu(L)); subprocess.run(['rm',raw])
