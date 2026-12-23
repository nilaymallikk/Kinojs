"""Project-independent long-form controls. Use alongside layers.py."""
import math
import cv2 as cv
import numpy as np
from scipy.interpolate import PchipInterpolator
from layers import cue, stamp

def camera(keys, t):
    """Interpolate scene-local (seconds, zoom, center_x, center_y) keys smoothly via C1 PCHIP."""
    if not keys or any(k[1] <= 0 for k in keys) or any(a[0]>=b[0] for a,b in zip(keys,keys[1:])):
        raise ValueError("Use increasing time and positive zoom")
    if len(keys) == 1:
        return tuple(keys[0][1:])
    arr = np.array(keys, dtype=float)
    fn = PchipInterpolator(arr[:, 0], arr[:, 1:])
    t_c = max(arr[0, 0], min(arr[-1, 0], float(t)))
    return tuple(float(v) for v in fn(t_c))

def project(view, point, size=(1920,1080), depth=1.):
    """Return screen x, y and scale. World and output share a neutral center."""
    z,cx,cy=view
    mx,my=size[0]/2,size[1]/2
    scale=1+(z-1)*depth
    return (mx+(point[0]-mx)*scale+(mx-cx)*z*depth,
            my+(point[1]-my)*scale+(my-cy)*z*depth,scale)

def grounded(dst, layer, view, foot, base, depth=1., **opts):
    """base is a painted contact point in padded artwork, foot in world pixels."""
    x,y,s=project(view,foot,dst.shape[1::-1],depth)
    h,w=layer.shape[:2]
    stamp(dst,layer,x+(w/2-base[0])*s,y+(h/2-base[1])*s,scale=s,**opts)

def gesture(layer, hand, elbow, radius, degrees, protect=None):
    """Small localized forearm turn. Isolate the limb for large movements."""
    if radius<=0: raise ValueError("Nonpositive radius")
    y,x=np.indices(layer.shape[:2],dtype='f')
    m=np.clip(1-((x-hand[0])**2+(y-hand[1])**2)/radius**2,0,1)
    if protect is not None:
        if protect.shape!=m.shape: raise ValueError("Expected a 2D face mask")
        m[protect!=0]=0
    theta=math.radians(degrees)*m*m*(3-2*m)
    a,b=np.cos(theta),np.sin(theta)
    u,v=x-elbow[0],y-elbow[1]
    return cv.remap(layer,elbow[0]+a*u-b*v,elbow[1]+b*u+a*v,cv.INTER_LINEAR)

def halftone(photo, paper, pitch=14):
    """BGR in and out. Use the same screen across a frozen shot."""
    if pitch<=0: raise ValueError("Use positive dot pitch")
    y,x=np.indices(photo.shape[:2],dtype='f')
    u=(.866*x+.5*y)%pitch-pitch/2
    v=(.866*y-.5*x)%pitch-pitch/2
    l=cv.GaussianBlur(cv.cvtColor(photo,cv.COLOR_BGR2GRAY),(0,0),pitch*.22)
    mask=np.clip(((1-l/255.)*.384*pitch**2-u*u-v*v)*6/pitch+.5,0,1)[...,None]
    return np.uint8(paper*(1-mask)+mask*[56,48,32])

def globe(rows, angle, center, radius, tilt=.245):
    """Yield back-to-front (premultiplied label, x, y, depth) for stamp()."""
    points=[]
    for h,labels in rows:
        r=math.sqrt(1-h*h)
        for j,label in enumerate(labels):
            phi=angle+math.tau*j/len(labels)+h
            x,z=r*math.sin(phi),r*math.cos(phi)
            X=center[0]+radius*(x*math.cos(tilt)-h*math.sin(tilt))
            Y=center[1]+radius*(h*math.cos(tilt)+x*math.sin(tilt))
            points.append((label,X,Y,z))
    return sorted(points,key=lambda p:p[3])

def evidence(src, box, progress, size=(960,640)):
    """BGR page, original (left,top,width,height) pixels, normalized cue, panel size."""
    x,y,w,h=box
    H,W=src.shape[:2]
    if min(x,y)<0 or min(w,h)<=0 or x+w>W or y+h>H:
        raise ValueError("Target outside source page")
    u=progress
    pw,ph=size
    page=src.copy()
    hit=cue(u,.42,.76)
    if hit:
        area=page[y:y+h,x:x+max(1,round(w*hit))]
        cv.multiply(area,(.22,.87,1.,1.),area)
    zoom=cue(u,.26,.57)
    scale=min(pw/W,ph/H)*(1+.8*zoom)
    px=W/2+(x+w/2-W/2)*zoom
    py=H/2+(y+h/2-H/2)*zoom
    def crop(cx,cy,mag,dx,dy,shape):
        return cv.warpAffine(page,np.float32([[mag,0,dx-mag*cx],[0,mag,dy-mag*cy]]),
                             shape,flags=cv.INTER_CUBIC,borderValue=(221,235,241))
    out=crop(px,py,scale,pw/2,ph/2,size)
    drift=1-cue(u,.08,.48)
    mx=round(pw*(.5+.22*math.sin(10*u-1)*drift))
    my=round(ph*(.5+(.36*cue(u,.11,.44)-.18)*drift))
    spread=cue(u,.38,.65)
    r=min(pw,ph)*.215
    rx=round(r+spread*(.42*pw-r))
    ry=round(r*(1-.24*spread))
    mag=min(2.8*scale+3*spread,1.74*rx/w,1.52*ry/h)
    glass=crop(px+(mx-pw/2)/scale,py+(my-ph/2)/scale,mag,rx,ry,(2*rx,2*ry))
    mask=np.zeros((2*ry,2*rx),np.uint8)
    cv.ellipse(mask,(rx,ry),(rx,ry),0,0,360,255,-1,cv.LINE_AA)
    cv.copyTo(glass,mask,out[my-ry:my+ry,mx-rx:mx+rx])
    start=(mx+round(.707*rx),my+round(.707*ry))
    reach=min(.14*ph,pw-start[0]-.04*ph,(ph-start[1]-.04*ph)/.95)
    end=(start[0]+round(reach),start[1]+round(.95*reach))
    for col,weight in [((23,27,33),.02),((70,137,196),.008)]:
        cv.line(out,start,end,col,max(1,round(ph*weight*1.8)),cv.LINE_AA)
        cv.ellipse(out,(mx,my),(rx,ry),0,0,360,col,max(1,round(ph*weight)),cv.LINE_AA)
    return out
