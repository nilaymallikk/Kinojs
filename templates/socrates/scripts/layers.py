"""OpenCV BGR canvas, premultiplied BGRA layers. Times are in seconds."""
import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont,features

def cue(t,a,b):
    if b<=a: raise ValueError("A cue needs positive duration")
    u=min(1,max(0,(t-a)/(b-a)))
    return u*u*(3-2*u)

def premul(img):
    p=img.copy()
    p[:,:,:3]=np.rint(p[:,:,:3]*(p[:,:,3:4]/255.)).astype('uint8')
    return p

def art(path,width):
    p=cv.imread(str(path),cv.IMREAD_UNCHANGED)
    if p is None or p.ndim!=3 or p.shape[2]!=4: raise ValueError(f"Supply RGBA artwork: {path}")
    return cv.resize(premul(p),(width,round(width*p.shape[0]/p.shape[1])),interpolation=cv.INTER_AREA)

def ink(text,font,size,color,weight=600):
    if not features.check('raqm'): raise RuntimeError('Pillow with RAQM required for shaped type')
    f=ImageFont.truetype(str(font),size)
    try: axes=f.get_variation_axes()
    except OSError: axes=[]
    if axes:
        f.set_variation_by_axes([weight if a['name']==b'Weight' else a['default'] for a in axes])
    x,y,r,b=f.getbbox(text)
    im=Image.new('RGBA',(r-x+16,b-y+16))
    ImageDraw.Draw(im).text((8-x,8-y),text,font=f,fill=color)
    return premul(cv.cvtColor(np.array(im),cv.COLOR_RGBA2BGRA))

def nod(p,pivot,join,angle):
    """Rotate about neck. join=(upper,lower) in pixels spans the collar blend."""
    h,w=p.shape[:2]
    m=cv.getRotationMatrix2D(pivot,angle,1)
    upper=cv.warpAffine(p,m,(w,h))
    a,b=join
    if not 0<=a<b<=h: raise ValueError('Check collar coordinates')
    u=np.linspace(0,1,b-a,dtype='f')[:,None,None]
    upper[a:b]=np.rint(upper[a:b]*(1-u)+p[a:b]*u)
    upper[b:]=p[b:]
    return upper

def stamp(dst,p,x,y,scale=1,angle=0,opacity=1,blur=0,shadow=0):
    """Center placement with subpixel sampling, optional focus and contact shadow."""
    if opacity<=0:return
    h,w=p.shape[:2]; H,W=dst.shape[:2]
    m=cv.getRotationMatrix2D((w/2,h/2),angle,scale)
    m[:,2]+=[x-w/2,y-h/2]
    pts=np.array([[0,0],[w,0],[0,h],[w,h]])@m[:,:2].T+m[:,2]
    pad=int(4*blur+4*shadow+3)
    l,t=np.maximum(0,np.floor(pts.min(0)-pad).astype(int))
    r,b=np.minimum([W,H],np.ceil(pts.max(0)+pad).astype(int))
    if l>=r or t>=b:return
    m[:,2]-=[l,t]
    q=cv.warpAffine(p,m,(r-l,b-t))
    if blur>.25:q=cv.GaussianBlur(q,(0,0),blur)
    region=dst[t:b,l:r]
    if shadow:
        dark=cv.GaussianBlur(q[:,:,3],(0,0),shadow)
        dark=cv.warpAffine(dark,np.float32([[1,0,shadow*.45],[0,1,shadow*.8]]),(r-l,b-t))
        region[:]=region*(1-dark[:,:,None]*(.32*opacity/255))
    region[:]=np.clip(q[:,:,:3]*np.float32(opacity)+region*(1-q[:,:,3:4]*np.float32(opacity/255)),0,255)

def light_pass(frame,t,start,end):
    """A warm sweep across a motivated scene boundary. Put the cut near midpoint."""
    u=cue(t,start,end)
    if u==0 or u==1:return frame
    h,w=frame.shape[:2]
    y,x=np.ogrid[:h,:w]
    g=np.exp(-((x/w+.24*y/h-(2.4*u-.62))/.58)**2)*np.sin(np.pi*u)
    return np.rint(frame*(1-g[:,:,None])+g[:,:,None]*[142,220,255]).astype('uint8')
