import sys,math; sys.path.insert(0,'/home/claude/homeloopz-ads/src')
from lib import *
A='/home/claude/homeloopz-ads/'; IMG='/home/claude/shop-concepts/homeloopz-v4/img/'; RAW='/home/claude/cj-img/raw/tpe1/'
W,H,FPS=1080,1920,30
def logo(cr,cx,y,w,white=False):
    s,_=img_surface(A+'src/'+('logo-white.png' if white else 'logo-ink.png')); sc=w/s.get_width()
    cr.save(); cr.translate(cx-w/2,y); cr.scale(sc,sc); cr.set_source_surface(s,0,0); cr.get_source().set_filter(cairo.FILTER_GOOD); cr.paint(); cr.restore()
def bg(cr,c=Y): cr.set_source_rgb(*c); cr.paint()
def snap_word(cr,lines,t,y0,size,under=None,stagger=0.12):
    """kinetic headline: each line springs in horizontally (stretch), optional red band under line index `under`"""
    while max(text_w(cr,l,BLACK,size) for l in lines)*1.12>W-120: size-=4
    y=y0
    for i,l in enumerate(lines):
        tt=t-i*stagger
        if tt<=0: y+=size*1.08; continue
        p=spring(tt,k=16,d=6)
        sx=max(0.2,min(1.25,0.55+0.45*p))
        text(cr,l,W/2,y+size*0.8,BLACK,size,INK,align='center',sx=sx,alpha=min(1,tt*8))
        if under==i:
            w=text_w(cr,l,BLACK,size); bt=tt-0.18
            if bt>0:
                L=w*1.04; e=spring(bt,k=18,d=5)
                x0=W/2-L/2; band(cr,x0,y+size*0.98,x0+L*min(e,1.12),thick=size*0.16,sag=math.sin(bt*22)*math.exp(-bt*6)*size*0.25)
        y+=size*1.08
def caption(cr,s,t,y=1420,size=54):
    if t<0: return
    while text_w(cr,s,BOLD,size)>W-160: size-=2
    a=min(1,t*6); w=text_w(cr,s,BOLD,size); pad=34; h=size*1.7
    off=(1-spring(t,k=16,d=7))*60
    cr.save(); cr.translate(0,off)
    rrect(cr,W/2-w/2-pad,y,w+2*pad,h,h/2); cr.set_source_rgba(*INK,0.92*a); cr.fill()
    text(cr,s,W/2,y+h*0.66,BOLD,size,Y,align='center',alpha=a); cr.restore()
def photo(cr,path,t,dur,z0=1.04,z1=1.12,fy=0.5,fx=0.5):
    p=t/dur; draw_cover(cr,path,0,0,W,H,zoom=z0+(z1-z0)*ease(p),fx=fx,fy=fy)
def wipe(cr,t):  # red band sweep at a cut, t in [0, 0.25]
    if 0<=t<0.25:
        p=ease(t/0.25); x=-W*0.3+p*W*1.6
        cr.set_source_rgb(*RED); cr.rectangle(x-W*0.5,0,W*0.5,H); cr.fill()
def endcard(cr,t,line1,line2):
    bg(cr)
    sc=spring(t,k=14,d=5); 
    logo(cr,W/2,330,640)
    q=max(0.01,sc); rrect(cr,W/2-380*q,500*q+820*(1-q),760*q,640*q,36*q); cr.set_source_rgb(1,1,1); cr.fill()
    draw_contain(cr,RAW+'00.png',W/2,820,700*q,600*q)
    if t>0.35: caption(cr,line1,t-0.35,y=1200,size=62)
    if t>0.6: text(cr,line2,W/2,1390,BOLD,44,INK,align='center',alpha=min(1,(t-0.6)*5))
    if t>0.8: text(cr,'homeloopz.com',W/2,1480,BLACK,64,RED,align='center',alpha=min(1,(t-0.8)*5))
def run(path,scenes):
    wr=Writer(path,W,H,FPS); total=sum(d for d,_ in scenes); n=int(total*FPS)
    starts=[];acc=0
    for d,_ in scenes: starts.append(acc); acc+=d
    for f in range(n):
        T=f/FPS; i=max(k for k,s in enumerate(starts) if s<=T); t=T-starts[i]
        cr=wr.ctx(); cr.set_operator(cairo.OPERATOR_OVER); scenes[i][1](cr,t)
        if i>0: wipe(cr,t)
        wr.push()
    wr.close(); return total
def frame(path_png,scene,t):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); cr=cairo.Context(s); scene(cr,t); s.write_to_png(path_png)
U=A+'ugc/'
# ---------- Video 1: living room
V1=[
 (1.7, lambda cr,t:(bg(cr), snap_word(cr,['No gym','needed.'],t,620,200,under=0))),
 (3.0, lambda cr,t:(photo(cr,U+'u0.png',t,3.0,fy=0.55), caption(cr,'10 minutes on the living room floor',t-0.15))),
 (2.8, lambda cr,t:(photo(cr,U+'u5.png',t,2.8,fy=0.4), caption(cr,'Five bands, light to heavy',t-0.15))),
 (2.6, lambda cr,t:endcard(cr,t,'Starter kit $24.99','Free US shipping. 30-day returns.')),
]
# ---------- Video 2: five levels
LV=[('X-Heavy','30 to 40 lb'),('Heavy','20 to 30 lb'),('Medium','15 to 20 lb'),('Light','10 to 15 lb'),('X-Light','5 to 10 lb')]
ROWS=[(35,244),(273,483),(509,718),(747,956),(981,1192)]
def levels(cr,t):
    bg(cr); text(cr,'Five levels.',W/2,330,BLACK,120,INK,align='center')
    text(cr,'Start light. Move up.',W/2,420,BOLD,52,INK,align='center')
    # photo card
    cw,ch=700,715; x=60; y=520
    rrect(cr,x,y,cw,ch,30); cr.set_source_rgb(1,1,1); cr.fill()
    draw_contain(cr,RAW+'07.png',x+cw/2,y+ch/2,cw-40,ch-40)
    sc=(ch-40)/1226; oy=y+20+(ch-40-1226*sc)/2
    for i,(n,lb) in enumerate(LV[::-1]):   # reveal from X-Light (bottom) up
        k=4-i; tt=t-0.35-i*0.42
        if tt<0: continue
        r0,r1=ROWS[k]; cy=oy+(r0+r1)/2*sc
        p=spring(tt,k=17,d=6); xo=x+cw+20+(1-p)*200
        text(cr,n,xo,cy-4,BLACK,44,INK,alpha=min(1,tt*6)); text(cr,lb,xo,cy+44,BOLD,32,INK,alpha=min(1,tt*6))
    if t>2.9: text(cr,'Resistance is approximate, per manufacturer.',W/2,1330,MED,30,INK,align='center',alpha=min(1,(t-2.9)*4))
V2=[
 (1.6, lambda cr,t:(bg(cr), snap_word(cr,['Too easy?','Go one up.'],t,640,170,under=1))),
 (4.2, levels),
 (2.6, lambda cr,t:(photo(cr,U+'u1.png',t,2.6,fy=0.5), caption(cr,'Heavy: 20 to 30 lb',t-0.15))),
 (2.6, lambda cr,t:endcard(cr,t,'All five from $24.99','Free US shipping. 30-day returns.')),
]
# ---------- Video 3: kits
KITS=[('kit-starter.webp','Starter','$24.99','5 bands, bag, 30-day program'),('kit-duo.webp','Duo','$39.99','2 full sets, for two'),
      ('kit-grip.webp','Grip & Loop','$34.99','Bands plus a hand grip'),('kit-full-blue.webp','Full Home Kit','$54.99','Bands, grip and jump rope')]
def kit_scene(k):
    f,n,p,d=KITS[k]
    def sc(cr,t):
        bg(cr); s=spring(t,k=15,d=5.5)
        text(cr,f'{k+1} of 4',W/2,330,BOLD,40,INK,align='center')
        cx=W/2+(1-s)*700
        rrect(cr,cx-440,430,880,880,40); cr.set_source_rgb(*CREAM); cr.fill_preserve(); cr.set_source_rgb(*INK); cr.set_line_width(5); cr.stroke()
        draw_contain(cr,IMG+f,cx,870,800,800)
        if t>0.2:
            text(cr,n,W/2,1440,BLACK,96,INK,align='center',sx=0.6+0.4*spring(t-0.2,k=16,d=6),alpha=min(1,(t-0.2)*6))
        if t>0.35: caption(cr,p,t-0.35,y=1490,size=64)
        if t>0.5: text(cr,d,W/2,1650,BOLD,40,INK,align='center',alpha=min(1,(t-0.5)*5))
    return sc
V3=[
 (1.6, lambda cr,t:(bg(cr), snap_word(cr,["What's in","the box?"],t,640,170,under=1))),
 (2.0, lambda cr,t:(photo(cr,U+'u2.png',t,2.0,fy=0.5), caption(cr,'Five bands, a bag and a 30-day plan',t-0.15))),
]+[(1.5,kit_scene(k)) for k in range(4)]+[
 (2.4, lambda cr,t:endcard(cr,t,'Four kits from $24.99','Free US shipping. 30-day returns.')),
]
if __name__=='__main__':
    import os; O=A+'videos/'; os.makedirs(O,exist_ok=True)
    which=sys.argv[1]
    V={'1':V1,'2':V2,'3':V3}[which]
    if len(sys.argv)>2 and sys.argv[2]=='stills':
        acc=0
        for i,(d,fn) in enumerate(V):
            for frac in (0.35,0.95): frame(f'/tmp/v{which}_{i}_{int(frac*100)}.png',fn,d*frac)
    else:
        names={'1':'video-01-no-gym-9x16.mp4','2':'video-02-five-levels-9x16.mp4','3':'video-03-kits-9x16.mp4'}
        print(run(O+names[which],V))
