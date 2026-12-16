import sys; sys.path.insert(0,'/home/claude/homeloopz-ads/src')
from lib import *
import cairocffi as cairo
A='/home/claude/homeloopz-ads/'; IMG='/home/claude/shop-concepts/homeloopz-v4/img/'
def canvas(w,h): s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h); return s,cairo.Context(s)
def logo(cr,x,y,w,white=False,align='left'):
    p=A+'src/'+('logo-white.png' if white else 'logo-ink.png'); s,_=img_surface(p); sc=w/s.get_width(); h=s.get_height()*sc
    if align=='center': x-=w/2
    cr.save(); cr.translate(x,y); cr.scale(sc,sc); cr.set_source_surface(s,0,0); cr.get_source().set_filter(cairo.FILTER_GOOD); cr.paint(); cr.restore(); return h
def ugc_ad(src,out,W,H,lines,chipt,sub,photo_frac=0.70,fy=0.5):
    s,cr=canvas(W,H); cr.set_source_rgb(*Y); cr.paint()
    ph=int(H*photo_frac); draw_cover(cr,A+'ugc/'+src,0,0,W,ph,fy=fy)
    # red band edge between photo and panel
    cr.set_source_rgb(*RED); cr.rectangle(0,ph-10,W,20); cr.fill()
    pad=64; y=ph+20+int(H*0.012)
    size=int(W*0.074)
    while max(text_w(cr,l,BLACK,size) for l in lines)>W-2*pad: size-=2
    for i,l in enumerate(lines):
        y+=int(size*1.05); text(cr,l,pad,y,BLACK,size,INK)
    y+=int(size*0.55)
    cw=chip(cr,chipt,pad,y,size=int(W*0.036))
    text(cr,sub,pad+cw+22,y+int(W*0.036*1.55*0.68),BOLD,int(W*0.03),INK)
    lw=int(W*0.30); rrect(cr,40,40,lw+48,lw*0.16+40,(lw*0.16+40)/2); cr.set_source_rgb(*Y); cr.fill()
    logo(cr,64,60,lw)
    s.write_to_png(out)
def product_ad(out,W,H):
    s,cr=canvas(W,H); cr.set_source_rgb(*Y); cr.paint()
    pad=64; logo(cr,pad,56,int(W*0.34))
    text(cr,'Pick your kit.',pad,int(H*0.17),BLACK,int(W*0.095),INK)
    kits=[('kit-starter.webp','Starter','$24.99','5 bands, bag, program'),('kit-duo.webp','Duo','$39.99','2 full sets, for two'),
          ('kit-grip.webp','Grip & Loop','$34.99','Bands plus hand grip'),('kit-full-blue.webp','Full Home Kit','$54.99','Bands, grip and jump rope')]
    gw=(W-pad*2-28)/2; gh=(H*0.70)/2-20; y0=H*0.21
    for i,(f,n,p,d) in enumerate(kits):
        x=pad+(i%2)*(gw+28); y=y0+(i//2)*(gh+24)
        rrect(cr,x,y,gw,gh,28); cr.set_source_rgb(*CREAM); cr.fill_preserve(); cr.set_source_rgb(*INK); cr.set_line_width(4); cr.stroke()
        draw_contain(cr,IMG+f,x+gw/2,y+gh*0.36,gw*0.80,gh*0.56)
        text(cr,n,x+24,y+gh-96,BOLD,int(W*0.032),INK); text(cr,p,x+24,y+gh-52,BLACK,int(W*0.036),RED)
        text(cr,d,x+24,y+gh-18,MED,int(W*0.022),INK)
    text(cr,'Free US shipping. 30-day returns. homeloopz.com',W/2,H-44,BOLD,int(W*0.029),INK,align='center')
    s.write_to_png(out)
O=A+'stills/'; import os; os.makedirs(O,exist_ok=True)
ugc_ad('u0.png',O+'feed-01-bridge-4x5.png',1080,1350,['Your living room','counts as a gym.'],'Starter kit $24.99','Free US shipping')
ugc_ad('u2.png',O+'feed-02-unbox-4x5.png',1080,1350,['Five bands. One bag.','30 days of workouts.'],'From $24.99','Ships from the US')
ugc_ad('u5.png',O+'feed-03-squat-4x5.png',1080,1350,['Ten minutes.','Right next to the couch.'],'Starter kit $24.99','30-day returns',fy=0.35)
ugc_ad('u4.png',O+'feed-04-grip-4x5.png',1080,1350,['Squeeze. Release.','Right from the couch.'],'Grip & Loop $34.99','Free US shipping',fy=0.12)
product_ad(O+'feed-05-kits-4x5.png',1080,1350)
ugc_ad('u3.png',O+'story-01-desk-9x16.png',1080,1920,['Ten minutes.','Before the next call.'],'Starter kit $24.99','Free US shipping',photo_frac=0.74,fy=0.4)
ugc_ad('u4.png',O+'story-02-grip-9x16.png',1080,1920,['Squeeze. Release.','Right from the couch.'],'Grip & Loop $34.99','Free US shipping',photo_frac=0.74,fy=0.15)
ugc_ad('u1.png',O+'story-03-walk-9x16.png',1080,1920,['Five levels.','Start light, move up.'],'From $24.99','30-day returns',photo_frac=0.74,fy=0.45)
print('done')
