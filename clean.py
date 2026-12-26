# python3 clean.py edits/<id>.json   removes other companies' lettering from the plain pink band in the shots listed under "clean"
import cv2,json,sys,subprocess,numpy as np
s=json.load(open(sys.argv[1]))
for i in s.get('clean',[]):
    f=f"public/cut/{s['id']}-{i}.mp4"; c=cv2.VideoCapture(f); fps=c.get(5); W,H=int(c.get(3)),int(c.get(4)); o=f.replace('.mp4','-c.mp4')
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(fps),'-i','-','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p',o],stdin=subprocess.PIPE); n=t=0
    while True:
        ok,a=c.read()
        if not ok: break
        q=cv2.resize(a,(W//2,H//2),interpolation=cv2.INTER_AREA); h=cv2.cvtColor(q,cv2.COLOR_BGR2HSV); m=(((h[...,0]>160)|(h[...,0]<4))&(h[...,1]>75)&(h[...,2]>95)).astype(np.uint8)
        m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); k,l,st,_=cv2.connectedComponentsWithStats(m)
        if k>1:
            big=np.isin(l,[j for j in range(1,k) if st[j,4]>1200]).astype(np.uint8); r=cv2.morphologyEx(big,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,31))); r=cv2.erode(r,np.ones((3,3),np.uint8))
            if big.sum()>1500:
                g=q[...,1].astype(np.float32); rf=r.astype(np.float32); loc=cv2.GaussianBlur(g*rf,(0,0),14)/np.maximum(cv2.GaussianBlur(rf,(0,0),14),1e-3)
                L=((cv2.erode(r,np.ones((3,3),np.uint8))>0)&(g-loc>13)).astype(np.uint8); L=cv2.dilate(L,np.ones((9,9),np.uint8))&r
                if L.sum()>12:
                    t+=1; L2=cv2.resize(L,(W,H),interpolation=cv2.INTER_NEAREST); y,x=np.where(L2); y0,y1,x0,x1=max(y.min()-20,0),min(y.max()+20,H),max(x.min()-20,0),min(x.max()+20,W)
                    roi=a[y0:y1,x0:x1]; R2=cv2.resize(r,(W,H),interpolation=cv2.INTER_NEAREST)[y0:y1,x0:x1]; ok2=((R2>0)&(L2[y0:y1,x0:x1]==0)).astype(np.float32)[...,None]
                    fill=cv2.GaussianBlur(roi.astype(np.float32)*ok2,(0,0),9)/np.maximum(cv2.GaussianBlur(ok2,(0,0),9),1e-3)[...,None]; al=cv2.GaussianBlur(L2[y0:y1,x0:x1].astype(np.float32),(0,0),1.6)[...,None]
                    a[y0:y1,x0:x1]=np.clip(roi*(1-al)+fill*al,0,255).astype(np.uint8)
        p.stdin.write(a.tobytes()); n+=1
    p.stdin.close(); p.wait(); subprocess.run(['mv',o,f]); print(i,f'{t}/{n}',end='  ',flush=True)
