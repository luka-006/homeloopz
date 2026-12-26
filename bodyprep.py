# python3 bodyprep.py [name ...]   once per machine: smooth 72 fps versions of the 3D clips in body/ (24 fps, 1440x2560). Skips files that exist.
# 72  = whole picture, 1080x1920      c72 = close-up crop, 1080x1920      h72 = whole picture in full size, for tight shots
import subprocess,sys,os
M='minterpolate=fps=72:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1'
J={'desk-72':('desk',f'scale=1080:1920:flags=lanczos,{M}',12),'bridge-72':('bridge',f'scale=1080:1920:flags=lanczos,{M}',12),'squat-72':('squat',f'scale=1080:1920:flags=lanczos,{M}',12),
 'bridge-c72':('bridge',f"crop=758:1347:'min(max(iw*0.38-379,0),iw-758)':'min(max(ih*0.50-673,0),ih-1347)',scale=1080:1920:flags=lanczos,unsharp=5:5:0.5,{M}",12),
 'squat-c72':('squat',f"crop=822:1462:'min(max(iw*0.64-411,0),iw-822)':'min(max(ih*0.60-731,0),ih-1462)',scale=1080:1920:flags=lanczos,unsharp=5:5:0.4,{M}",12),
 'squat-h72':('squat',M,13)}
todo=[n for n in (sys.argv[1:] or J) if not os.path.exists(f'body/{n}.mp4')]
while todo:   # two at a time
    now,todo=todo[:2],todo[2:]; P=[(n,subprocess.Popen(['ffmpeg','-v','error','-y','-i',f'body/{J[n][0]}.mp4','-vf',J[n][1],'-c:v','libx264','-preset','veryfast','-crf',str(J[n][2]),'-pix_fmt','yuv420p','-f','mp4',f'body/{n}.part'])) for n in now]
    for n,p in P:
        if p.wait(): sys.exit(f'{n} failed')
        os.rename(f'body/{n}.part',f'body/{n}.mp4'); print(f'body/{n}.mp4')
