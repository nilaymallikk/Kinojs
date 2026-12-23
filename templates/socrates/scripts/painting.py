"""Source-space preparation. Operate on copies before premultiplication."""
import cv2 as c
import numpy as np

def repair_mark(src, mask, offset=None):
    """Use a reviewed single-channel mask. Donor offset is (dx, dy)."""
    if src.dtype!=np.uint8 or src.ndim!=3 or src.shape[2] not in (3,4) or mask.shape!=src.shape[:2]:
        raise ValueError("Expected uint8 BGR(A) and a matching 2D mask")
    dst=src.copy()
    y,x=np.nonzero(mask)
    if not len(x): return dst
    if offset is None:
        dst[:,:,:3]=c.inpaint(src[:,:,:3],np.uint8(mask!=0),5,c.INPAINT_NS)
    else:
        u,v=x+offset[0],y+offset[1]
        if u.min()<0 or v.min()<0 or u.max()>=src.shape[1] or v.max()>=src.shape[0]:
            raise ValueError("Donor falls outside source")
        if src.shape[2]==4 and np.any(src[v,u,3]<src[y,x,3]):
            raise ValueError("Donor is too transparent")
        weight=np.clip(mask[y,x,None].astype('f')/255,0,1)
        dst[y,x,:3]=np.rint(src[y,x,:3]*(1-weight)+src[v,u,:3]*weight)
    return dst

def oil(a, env=True):
 """V10 oil grade for uint8 BGR. Use env=False on detailed painted scenes."""
 if a.dtype!=np.uint8 or a.ndim!=3 or a.shape[2]!=3:
  raise ValueError("Expected a BGR plate")
 h,w=a.shape[:2]
 # Edge-preserving underpainting, light dragged along the local tangent.
 base=c.bilateralFilter(a,9,34,5)
 g=c.cvtColor(c.GaussianBlur(base,(7,7),2),c.COLOR_BGR2GRAY)
 dx=c.Sobel(g,c.CV_32F,1,0);dy=c.Sobel(g,c.CV_32F,0,1)
 norm=2.4/np.sqrt(18+dx*dx+dy*dy)
 y,x=np.indices((h,w),dtype='f')
 drag=c.addWeighted(c.remap(base,x+dy*norm,y-dx*norm,1,borderMode=2),.5,c.remap(base,x-dy*norm,y+dx*norm,1,borderMode=2),.5,0)
 f=c.addWeighted(a,.26 if env else .57,drag,.74 if env else .43,0).astype('f')
 l=g.astype('f')/255
 light=np.exp(-((x/w-.43)**2*4+(y/h-.42)**2*3))
 # Muted earth shadows, ochre lights and a broad illuminated middle plane
 sat=.74 if env else .87
 f=(f*sat+g[:,:,None]*(1-sat))*( (.64 if env else .78)+.205*light+.105*l)[:,:,None]
 f*=np.float32([.855,.967,1.035])
 rng=np.random.default_rng(1787)
 grain=rng.normal(0,1.45,(h,w))+1.25*np.sin(x*2.46)*np.sin(y*2.66)+c.GaussianBlur(rng.normal(0,6,(h,w)),(13,3),4,.62)
 return np.uint8(np.clip(f+np.float32([9,11,14])+grain[:,:,None],0,255))
