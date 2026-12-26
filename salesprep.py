# python3 salesprep.py   once per copy of the kit: makes the big files that s01-january needs from the small ones in jan/ and public/jan/
#   public/jan/phone-cut.png   the phone alone, so that it can buzz on the rug
#   public/jan/drop.mp4        the bands fall fast, land at 0.34 s, settle smoothly, then the sharp end picture
import cv2,json,os,subprocess,sys,numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__))); O='public/jan/'
Q=np.float32(json.load(open('jan/quads.json'))['phone']); W,H=1080,2360; T=cv2.getPerspectiveTransform(np.float32([[0,0],[W,0],[W,H],[0,H]]),Q)   # page size -> lit screen in the picture (corners from jan/quad.py)
a=cv2.imread(O+'phone.jpg'); m=62; R=98+m; P=500; U=np.zeros((H+2*P,W+2*P),np.uint8); x0,y0,x1,y1=P-m,P-m,P+W+m,P+H+m   # m = black frame around the screen
cv2.rectangle(U,(x0+R,y0),(x1-R,y1),255,-1); cv2.rectangle(U,(x0,y0+R),(x1,y1-R),255,-1)
for cx,cy in ((x0+R,y0+R),(x1-R,y0+R),(x0+R,y1-R),(x1-R,y1-R)): cv2.circle(U,(cx,cy),R,255,-1)
K=cv2.warpPerspective(U,T@np.float32([[1,0,-P],[0,1,-P],[0,0,1]]),(a.shape[1],a.shape[0]),flags=cv2.INTER_AREA); K=cv2.GaussianBlur(K,(0,0),1.2); b=a.copy(); b[K==0]=0; cv2.imwrite(O+'phone-cut.png',np.dstack([b,K])); print('phone-cut.png')
subprocess.run(['ffmpeg','-v','error','-y','-i','jan/drop-raw.mp4','-vf',"select='between(n,26,64)',setpts=N/24/TB,minterpolate=fps=72:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none",'-c:v','libx264','-preset','veryfast','-crf','11','-pix_fmt','yuv420p','jan/settle72.mp4'],check=True)
def load(p):
    c=cv2.VideoCapture(p); r=[]
    while True:
        ok,f=c.read()
        if not ok: return r
        r.append(f)
D=load('jan/drop-raw.mp4'); S=load('jan/settle72.mp4'); E=cv2.imread('jan/end-ui.jpg'); L=.34; N=178
sys.path.insert(0,'jan'); import unmix; M=unmix.tone(E); E=unmix.fix(E,100,M,2.4); C={}   # unmix.py keeps the green and the yellow band apart (the AI clip had joined them)
def settled(i):
    if i not in C: C[i]=unmix.fix(S[i],i,M,3.5 if i<40 else 2.4)
    return C[i]
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1440x2560','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','veryfast','-crf','13',O+'drop.mp4'],stdin=subprocess.PIPE)
for n in range(N):
    t=n/60
    if t<L-1e-6: f=D[int(np.clip(round(8+t/L*18),8,25))]
    else:
        f=settled(min(len(S)-1,20+int(round((t-L)*72*1.2)))); k=float(np.clip((t-1.02)/.35,0,1))
        if k>0: f=cv2.addWeighted(E,k,f,1-k,0) if k<1 else E
    p.stdin.write(cv2.cvtColor(f,cv2.COLOR_BGR2RGB).tobytes())
p.stdin.close(); p.wait(); print('drop.mp4',N,'frames')
