# finds the lit phone screen in a picture and returns its four corners (tl,tr,br,bl), ignoring the rounded corners
import cv2,numpy as np,json,sys
def quad(p,lo=205,rot=None):
    a=cv2.imread(p); h=cv2.cvtColor(a,cv2.COLOR_BGR2HSV); m=((h[...,2]>lo)&(h[...,1]<45)).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); n,l,s,c=cv2.connectedComponentsWithStats(m)
    k=1+np.argmax(s[1:,4]); M=(l==k).astype(np.uint8); cs,_=cv2.findContours(M,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); C=max(cs,key=cv2.contourArea)[:,0,:].astype(np.float32); R=cv2.minAreaRect(C); B=cv2.boxPoints(R)
    s_=B.sum(1); d=np.diff(B,axis=1).ravel(); o=np.array([B[np.argmin(s_)],B[np.argmin(d)],B[np.argmax(s_)],B[np.argmax(d)]],np.float32); L=[]
    for i in range(4):
        p0,p1=o[i],o[(i+1)%4]; v=p1-p0; ln=np.linalg.norm(v); v/=ln; nrm=np.array([-v[1],v[0]]); t=(C-p0)@v/ln; ds=np.abs((C-p0)@nrm); q=C[(t>.18)&(t<.82)&(ds<ln*.05)]; f=cv2.fitLine(q,cv2.DIST_HUBER,0,.01,.01).ravel(); L.append((f[:2],f[2:]))
    Q=[]
    for i in range(4):
        (v1,p1),(v2,p2)=L[i-1],L[i]; t=np.linalg.solve(np.array([v1,-v2]).T,p2-p1); Q.append((p1+v1*t[0]).tolist())
    return np.array(Q),M,a
if __name__=='__main__':
    Q,M,a=quad(sys.argv[1]); print(a.shape,np.round(Q,1).tolist(),'area',int(M.sum()))
    w=(np.linalg.norm(Q[1]-Q[0])+np.linalg.norm(Q[2]-Q[3]))/2; h=(np.linalg.norm(Q[3]-Q[0])+np.linalg.norm(Q[2]-Q[1]))/2; print('w,h',round(w),round(h),'ratio',round(h/w,3)); json.dump(np.round(Q,2).tolist(),open(sys.argv[1].rsplit('.',1)[0]+'.quad.json','w')); cv2.imwrite(sys.argv[1].rsplit('.',1)[0]+'.mask.png',M*255)
    d=a.copy(); cv2.polylines(d,[np.round(Q).astype(int)],True,(0,0,255),6); s=1200/a.shape[1]; x0,y0,x1,y1=[int(v) for v in (Q[:,0].min()-80,Q[:,1].min()-80,Q[:,0].max()+80,Q[:,1].max()+80)]; e=d[y0:y1,x0:x1]; cv2.imwrite('/tmp/sh/quad.jpg',cv2.resize(e,None,fx=700/e.shape[1],fy=700/e.shape[1],interpolation=cv2.INTER_AREA))
