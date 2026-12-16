import cairocffi as cairo, math, numpy as np
from PIL import Image
Y=(1,0xd2/255,0x3f/255); INK=(0x1e/255,0x1b/255,0x16/255); RED=(0xe3/255,0x35/255,0x2a/255); WHITE=(1,1,1); CREAM=(1,0.98,0.94)
BLACK='ArchivoXWBlack'; BOLD='ArchivoXWBold'; MED='ArchivoMed'
_cache={}
def img_surface(path, maxw=None):
    k=(path,maxw)
    if k in _cache: return _cache[k]
    im=Image.open(path).convert('RGBA')
    if maxw and im.width>maxw: im=im.resize((maxw,int(im.height*maxw/im.width)),Image.LANCZOS)
    a=np.array(im); a=a[:,:,[2,1,0,3]].copy()  # BGRA
    al=a[:,:,3:4].astype(np.uint16); a[:,:,:3]=(a[:,:,:3].astype(np.uint16)*al//255).astype(np.uint8)
    a=bytearray(a.tobytes()); s=cairo.ImageSurface.create_for_data(a,cairo.FORMAT_ARGB32,im.width,im.height,im.width*4)
    _cache[k]=(s,a); return _cache[k]
def draw_cover(cr,path,x,y,w,h,zoom=1.0,fx=0.5,fy=0.5,alpha=1.0):
    s,_=img_surface(path); iw,ih=s.get_width(),s.get_height()
    sc=max(w/iw,h/ih)*zoom
    cr.save(); cr.rectangle(x,y,w,h); cr.clip()
    cr.translate(x+w*fx-iw*sc*fx, y+h*fy-ih*sc*fy); cr.scale(sc,sc)
    cr.set_source_surface(s,0,0); cr.get_source().set_filter(cairo.FILTER_GOOD); cr.paint_with_alpha(alpha); cr.restore()
def draw_contain(cr,path,cx,cy,w,h,alpha=1.0,rot=0):
    s,_=img_surface(path); iw,ih=s.get_width(),s.get_height(); sc=min(w/iw,h/ih)
    cr.save(); cr.translate(cx,cy); cr.rotate(rot); cr.scale(sc,sc); cr.translate(-iw/2,-ih/2)
    cr.set_source_surface(s,0,0); cr.get_source().set_filter(cairo.FILTER_GOOD); cr.paint_with_alpha(alpha); cr.restore()
def font(cr,face,size):
    cr.select_font_face(face,cairo.FONT_SLANT_NORMAL,cairo.FONT_WEIGHT_NORMAL); cr.set_font_size(size)
def text(cr,s,x,y,face=BLACK,size=100,color=INK,align='left',alpha=1.0,sx=1.0):
    font(cr,face,size); w=cr.text_extents(s)[4]*sx
    ox={'left':0,'center':-w/2,'right':-w}[align]
    cr.save(); cr.translate(x+ox,y); cr.scale(sx,1); cr.move_to(0,0); cr.set_source_rgba(*color,alpha); cr.show_text(s); cr.restore()
    return w
def text_w(cr,s,face,size):
    font(cr,face,size); return cr.text_extents(s)[4]
def rrect(cr,x,y,w,h,r):
    cr.new_sub_path(); cr.arc(x+w-r,y+r,r,-math.pi/2,0); cr.arc(x+w-r,y+h-r,r,0,math.pi/2); cr.arc(x+r,y+h-r,r,math.pi/2,math.pi); cr.arc(x+r,y+r,r,math.pi,1.5*math.pi); cr.close_path()
def chip(cr,s,x,y,size=46,bg=INK,fg=Y,face=BOLD,pad=26,align='left'):
    w=text_w(cr,s,face,size); h=size*1.55
    if align=='center': x-= (w+2*pad)/2
    rrect(cr,x,y,w+2*pad,h,h/2); cr.set_source_rgb(*bg); cr.fill()
    text(cr,s,x+pad,y+h*0.68,face,size,fg); return w+2*pad
def spring(t,k=14,d=4.5):
    # 0->1 with damped overshoot, t in seconds since start
    if t<=0: return 0.0
    return 1-math.exp(-d*t)*math.cos(k*t)
def ease(t): t=max(0,min(1,t)); return t*t*(3-2*t)
def band(cr,x0,y,x1,thick=34,color=RED,sag=0.0):
    # elastic band: a flat loop drawn as a thick rounded stroke with slight sag
    cr.save(); cr.set_line_cap(cairo.LINE_CAP_ROUND); cr.set_line_width(thick); cr.set_source_rgb(*color)
    mx=(x0+x1)/2; cr.move_to(x0,y); cr.curve_to(mx-(x1-x0)*0.2,y+sag,mx+(x1-x0)*0.2,y+sag,x1,y); cr.stroke(); cr.restore()
class Writer:
    def __init__(self,path,w=1080,h=1920,fps=30):
        import subprocess
        self.w,self.h,self.fps=w,h,fps
        self.p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgra','-s',f'{w}x{h}','-r',str(fps),'-i','-',
            '-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',path],stdin=subprocess.PIPE)
        self.surf=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h)
    def ctx(self): return cairo.Context(self.surf)
    def push(self): self.surf.flush(); self.p.stdin.write(bytes(self.surf.get_data()))
    def close(self): self.p.stdin.close(); self.p.wait()
