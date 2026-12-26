# python3 cutedit.py edits/<id>.json [--stills]   cuts every shot (crop from 4K, slow motion) into public/cut/<id>-N.mp4
import json,subprocess,sys,os
from concurrent.futures import ThreadPoolExecutor
s=json.load(open(sys.argv[1])); st='--stills' in sys.argv; C=s['cuts']; W,H=1080,1920; os.makedirs('public/cut',exist_ok=True)
def one(i):
    c=C[i]; end=C[i+1]['at'] if i+1<len(C) else s['dur']; d=end-c['at']+.12; sp=c.get('speed',1); z=c.get('z',1); m=1.0
    vf=f"scale={round(W*z)}:-2:flags=lanczos,crop={W}:{H}:'min(max(iw*{c['fx']}-{W/2},0),iw-{W})':'min(max(ih*{c['fy']}-{H/2},0),ih-{H})',setpts=(PTS-STARTPTS)/{sp}"
    if st: subprocess.run(['ffmpeg','-v','error','-y','-ss',str(c['from']+min(.25,d*sp/2)),'-i',f"clips/{c['clip']}.mp4",'-frames:v','1','-vf',vf.rsplit(',setpts',1)[0]+',scale=216:-2',f'/tmp/sh/st{i:02d}.jpg'],check=True); return
    vf+=(',minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1' if sp<.75 else ',fps=30')
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(c['from']),'-t',f'{d*sp+.25:.3f}','-i',f"clips/{c['clip']}.mp4",'-an','-vf',vf,'-t',f'{d:.3f}','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p',f"public/cut/{s['id']}-{i}.mp4"],check=True); print(i,end=' ',flush=True)
with ThreadPoolExecutor(2) as ex: list(ex.map(one,range(len(C))))
if st:
    from PIL import Image,ImageDraw
    ims=[Image.open(f'/tmp/sh/st{i:02d}.jpg').convert('RGB') for i in range(len(C))]; n=7; r=(len(ims)+n-1)//n; o=Image.new('RGB',(n*220,r*388),'#fff')
    for i,m in enumerate(ims): o.paste(m,((i%n)*220,(i//n)*388)); ImageDraw.Draw(o).text(((i%n)*220+4,(i//n)*388+4),f"{i} @{C[i]['at']}",fill='red')
    o.save('/tmp/sh/stills.jpg',quality=85)
