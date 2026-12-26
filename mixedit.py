# python3 mixedit.py edits/<id>.json out.wav   voice, music under it, ticks and effects, about -14 LUFS
import json,sys,subprocess,numpy as np
s=json.load(open(sys.argv[1])); out=sys.argv[2]; SR=48000; N=int(s['dur']*SR)
def ff(a): return np.frombuffer(subprocess.run(['ffmpeg','-v','error',*map(str,a),'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,dtype=np.float32).reshape(-1,2).copy()
def put(m,a,at,v=1.0):
    i=max(0,int(at*SR)); j=min(N,i+len(a)); m[i:j]+=a[:j-i]*v
vo=np.zeros((N,2),np.float32)
for g in s['vo']['segs']:
    a=ff(['-ss',g['a'],'-t',g['b']-g['a'],'-i',s['vo']['file'],'-af',f"atempo={g.get('tempo',1)},highpass=f=85,acompressor=threshold=-20dB:ratio=3:attack=4:release=90:makeup=4,equalizer=f=3600:t=q:w=1.2:g=2.5"]); e=int(.012*SR); a[:e]*=np.linspace(0,1,e)[:,None]; a[-e:]*=np.linspace(1,0,e)[:,None]; put(vo,a,g['at'])
vo/=np.sqrt((vo[np.abs(vo).max(1)>.02]**2).mean())/.17
m=s['music']; mu=ff(['-ss',m['from'],'-t',s['dur']+.2,'-i',f"audio/m{m['id']}.mp3"])[:N]; mu/=np.sqrt((mu**2).mean())/.17
env=np.convolve(np.abs(vo).max(1),np.ones(4800)/4800,'same'); duck=1-.45*np.clip(env/.07,0,1); g=np.ones(len(mu),np.float32)*m['vol']*duck[:len(mu)]
for a,b in m.get('mute',[]): g[int(a*SR):min(len(g),int(b*SR))]=0
k=int(.015*SR); g=np.convolve(np.pad(g,(k,k),'edge'),np.ones(k)/k,'same')[k:-k]; mix=vo.copy(); mix[:len(mu)]+=mu*g[:,None]
if 'tick' in s:
    t=np.arange(int(.06*SR))/SR
    for i in range(s['tick']['n']):
        f=1900 if i%2 else 1500; x=(np.sin(2*np.pi*f*t)*np.exp(-t*95)+.5*np.sin(2*np.pi*f*2.7*t)*np.exp(-t*160)).astype(np.float32); put(mix,np.stack([x,x],1),s['tick']['at']+i,s['tick']['vol']*(1+.06*i))
for x in s.get('sfx',[]):
    a=ff((['-t',x['dur']] if 'dur' in x else [])+['-i',f"audio/sfx/{x['id']}.mp3"]); a/=max(1e-6,np.abs(a).max()); e=min(len(a),int(.03*SR)); a[-e:]*=np.linspace(1,0,e)[:,None]; put(mix,a,x['at'],x['vol'])
rng=np.random.default_rng(1); mix+=(rng.standard_normal((N,2))*.0009).astype(np.float32); mix=np.tanh(mix*1.02); raw=out+'.raw'; mix.astype(np.float32).tofile(raw)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i',raw,'-af','loudnorm=I=-14:TP=-1.5:LRA=11','-ar',str(SR),out],check=True); subprocess.run(['rm',raw])
