# python3 salescut.py edits/<id>.json   crops the exercise clips to 9:16 around the band -> public/cut/<id>-m<n>.mp4,
# and a dark blurred version of the last one behind the end card -> public/cut/<id>-end.mp4
import cv2,json,sys,subprocess,numpy as np
d=json.load(open(sys.argv[1])); M=d['moves']; ends=[m['at'] for m in M[1:]]+[d['plan']['at']]
for k,(m,e) in enumerate(zip(M,ends)):
    c=cv2.VideoCapture(m['clip']); fps=c.get(5); W,H=int(c.get(3)),int(c.get(4)); n=int(round((e-m['at'])*60))+6; h=min(H,W*16/9)/m['zoom']; w=h*9/16; x=min(max(m['cx']*W-w/2,0),W-w); y=min(max(m['cy']*H-h/2,0),H-h); T=np.float32([[1080/w,0,-x*1080/w],[0,1920/h,-y*1920/h]]); F=[]
    while True:
        ok,a=c.read()
        if not ok: break
        F.append(a)
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','veryfast','-crf','13',f"public/cut/{d['id']}-m{k}.mp4"],stdin=subprocess.PIPE)
    for i in range(n):
        a=F[min(len(F)-1,int(round((m['from']+i/60*m['speed'])*fps)))]; b=cv2.warpAffine(a,T,(1080,1920),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); s=cv2.GaussianBlur(b,(0,0),2.0); b=cv2.addWeighted(b,1.4,s,-.4,0); p.stdin.write(cv2.cvtColor(b,cv2.COLOR_BGR2RGB).tobytes())
    p.stdin.close(); p.wait(); print(k,n,'frames')

m=M[-1]; n=int(round((d['dur']-d['end']['at'])*60))+6; p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','veryfast','-crf','15',f"public/cut/{d['id']}-end.mp4"],stdin=subprocess.PIPE); g=np.random.default_rng(2); G=[g.integers(0,4,(1920,1080,3),np.uint8) for _ in range(5)]
v=np.linspace(-1,1,1920)[:,None]; u=np.linspace(-1,1,1080)[None]; V=np.repeat(((.64-.17*np.clip(u*u*.5+v*v*.8,0,1.3))*255).astype(np.uint8)[...,None],3,2)
for i in range(n):   # F, T are still those of the last clip
    a=F[min(len(F)-1,int(i/60*.8*fps))]; b=cv2.warpAffine(a,T,(1080,1920),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); b=cv2.GaussianBlur(cv2.resize(b,(270,480),interpolation=cv2.INTER_AREA),(0,0),8); b=cv2.multiply(cv2.resize(b,(1080,1920),interpolation=cv2.INTER_CUBIC),V,scale=1/255.); p.stdin.write(cv2.cvtColor(cv2.add(b,G[i%5]),cv2.COLOR_BGR2RGB).tobytes())
p.stdin.close(); p.wait(); print('end',n,'frames')
