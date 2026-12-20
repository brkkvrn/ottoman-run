"""Hand-built peddler. Model units are thousandths of height, Y down.
Lofts follow the turnaround landmarks. The arms are built in a pushing
pose so the wrists don't have to twist through a large angle at runtime.
"""
from pathlib import Path
import numpy as np
import cv2
from scipy.interpolate import PchipInterpolator
from masks import views
from export import glb
from shape import unit

skin, warm, pink = 0xe8946e, 0xc46a51, 0xe98065
hair, dark, cream = 0x36222a, 0x221822, 0xffe3b2
ivory, scarlet, gold = 0xffedcc, 0xb72132, 0xeeb056
leather, sole = 0x884025, 0x3a2020


class Sculpt:
    def __init__(self):
        self.p, self.f, self.uv, self.regions = [], [], [], []
        self.count = 0
        self.atlas = np.zeros((1024, 1024, 3), np.uint8)
        self.palette = {}
        # A continuous complexion gradient for cheeks and beard shadow.
        blush, light = np.mgrid[0:240,0:240] / 239
        skin_base = np.array([112,155,240])
        rouge = np.array([86,98,237])
        self.atlas[776:1016,776:1016] = ((.56+.5*light[:,:,None]) *
            (skin_base+(rouge-skin_base)*blush[:,:,None])).astype('uint8')
        # Preserve hand-painted waistcoat, sash and trousers in their own UVs.
        sheet = views(10)
        for k, view in enumerate([0, 3]):
            self.atlas[:760,k*512:k*512+512] = sheet[view][0][240:1000,144:656]

    def mark(self, bone):
        self.regions.append([self.count, bone])

    def color(self, rgb, value=1):
        # One smooth luminance ramp per pigment, with gutter for mipmaps.
        if rgb not in self.palette:
            n = len(self.palette)
            u,v = n%4*168+8, 770+n//4*40
            assert v+40 <= 1024
            pigment = np.array([rgb&255,rgb>>8&255,rgb>>16])
            self.atlas[v:v+40,u-8:u+160] = np.clip(
                np.linspace(.37,1.21,168)[:,None]*pigment,0,255)
            self.palette[rgb] = u,v
        u,v = self.palette[rgb]
        tone = np.clip(np.asarray(value),.42,1.15)
        return np.stack([u+(tone-.41)*200, v+20+tone*0],-1)

    def grid(self, p, uv, wrap=True):
        h,w = p.shape[:2]
        a = np.arange((h-1)*w).reshape(h-1,w)
        b = np.roll(a,-1,axis=1)
        if not wrap:
            a,b = a[:,:-1],b[:,:-1]
        a,b = a.ravel(),b.ravel()
        f = np.vstack([np.stack([a,b,b+w],1),np.stack([a,b+w,a+w],1)])
        pos = p.reshape(-1,3)
        # Orient by the radial vector of each ring in modelling coordinates.
        delta = (p-p.mean(1,keepdims=True)).reshape(-1,3)
        tri = pos[f]
        if (np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])*delta[f[:,0]]).sum()<0:
            f = f[:,::-1]
        self.p.append(pos)
        self.uv.append(np.broadcast_to(uv,p.shape[:2]+(2,)).reshape(-1,2))
        self.f.append(f+self.count)
        self.count += len(pos)

    def loft(self, rows, pigment, n=20, sculpt=None, tilt=0, cloth=False):
        # Each row is y, x radius, z radius, z centre, optional x centre.
        for back in (range(2) if cloth else [0]):
            t = (np.linspace(-np.pi/2,np.pi/2,n//2+1)+back*np.pi if cloth
                 else np.arange(n)*2*np.pi/n)
            data = np.array(rows,float).T[:,:,None]
            y,rx,rz,z0 = data[:4]
            x0 = data[4] if len(data)>4 else 0
            x,z = rx*np.sin(t)+x0, rz*np.cos(t)+z0
            y = y + tilt*(z-z0)
            if sculpt:
                x,y,z = sculpt(x,y,z)
            p = np.stack([x,y,z],-1)
            if cloth:
                # Avoid the white space between legs and the exposed skin
                # above the collar seam when wrapping the cloth around.
                u = x*.95
                if np.isscalar(x0):
                    u = np.clip(u,-np.interp(y,[280,315,405,475,535],[64,119,121,137,147]),
                                  np.interp(y,[280,315,405,475,535],[64,119,121,137,147]))
                else:
                    u = np.sign(x0)*np.clip(abs(u),np.interp(y,[700,780,825,856],[26,16,22,49]),
                                            np.interp(y,[710,772,820,856],[150,163,147,109]))
                uv = np.stack([256+back*512+(1-2*back)*u, np.clip(y,275,851)-240],-1)
            else:
                uv = pigment(x,y,z) if callable(pigment) else self.color(pigment)
            self.grid(p,uv,not cloth)

    def oval(self, center, size, c, n=14, rings=9, angle=0):
        x,y,z = center
        a,b,d = size
        t = np.linspace(-1.567,1.567,max(6,rings-2))
        def rotate(X,Y,Z):
            co,si = np.cos(angle),np.sin(angle)
            return x+co*(X-x)-si*(Y-y), y+si*(X-x)+co*(Y-y), Z
        self.loft([(y+b*np.sin(i),a*np.cos(i),d*np.cos(i),z,x) for i in t], c,max(8,n-5),rotate)

    def sweep(self, rows, c, n=10, steps=0):
        # Parallel-transport a round or flattened cross-section down a curve.
        data = np.array(rows,float)
        if steps:
            data = PchipInterpolator(np.arange(len(rows)),data)(np.linspace(0,len(rows)-1,max(len(rows),steps-3)))
        p = data[:,:3]
        tangent = unit(np.gradient(p,axis=0))
        axis = np.eye(3)[np.argmin(abs(tangent).max(0))]
        u=[]
        for d in tangent:
            axis = unit(axis - np.dot(axis,d)*d)
            u.append(axis)
        w = np.cross(tangent,u)
        n = max(6,n-3)
        t = np.arange(n)*np.pi*2/n
        side = np.array(u)*data[:,3,None]
        v = w*data[:,-1,None]
        points = p[:,None]+side[:,None]*np.sin(t)[:,None]+v[:,None]*np.cos(t)[:,None]
        self.grid(points,self.color(c))

    def finish(self):
        pos, f, uv = np.vstack(self.p), np.vstack(self.f)[:,::-1], np.vstack(self.uv)
        pos[:,1] = 1000-pos[:,1]
        pos[:,1] = np.minimum(pos[:,1],1000)
        pos *= .0025
        v = pos[f]
        fn = np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])
        normal = np.zeros_like(pos)
        np.add.at(normal,f.ravel(),np.repeat(fn,3,axis=0))
        normal = unit(normal)
        assert np.linalg.norm(normal,axis=1).min()>.99
        # Discard unused sheet borders. The head and arms have their own
        # materials, so the atlas doesn't need the old photographic face.
        for start in (0,512):
            self.atlas[:760,start:start+78] = 0
            self.atlas[:760,start+434:start+512] = 0
        self.atlas[630:760] = 0
        ok, jpg = cv2.imencode('.jpg',self.atlas,[cv2.IMWRITE_JPEG_QUALITY,86,cv2.IMWRITE_JPEG_OPTIMIZE,1])
        assert ok
        data = glb('SeyyarSatici',pos.astype('f'),normal.astype('f'),uv/1024,f,jpg,
                   {'regions':self.regions})
        Path(__file__).with_name('satici.glb').write_bytes(data)
        print('SeyyarSatici',len(pos),len(f),len(data))


def face(s):
    s.mark('Head')
    # Cheekbones, orbital hollows, smile pads and lower lip are part of the skull.
    def bumps(x,y,z):
        front = np.clip((z+14)/55,0,1)
        def mound(cx,cy,w,h):
            return np.exp(-((abs(x)-cx)/w)**2-((y-cy)/h)**2)
        dz = (10*mound(46,207,29,21) - 10*mound(34,177,24,16) +
              6*mound(34,149,34,11) + 9*mound(0,228,37,20) +
              8*mound(0,273,29,14) + 3*mound(0,253,23,4))
        return x,y,z+front*dz

    def complexion(x,y,z):
        shade = 1.03-.16*np.exp(-((y-130)/20)**2)-.20*np.clip((y-249)/57,0,1)
        shade -= .15*np.exp(-((abs(x)-33)/27)**2-((y-173)/16)**2)
        shade -= .1*np.exp(-((y-243)/8)**2)*np.clip((z-30)/28,0,1)
        flush = np.exp(-((abs(x)-54)/23)**2-((y-206)/18)**2)*np.clip(z/34,0,1)
        return np.stack([780+230*np.clip((shade-.56)*2,0,1),780+230*flush],-1)
    profile = np.array([(86,12,24,-20),(114,69,73,-14),(140,77,82,-12),
                        (175,79,83,-10),(210,85,86,-9),(244,83,83,-6),
                        (260,78,77,0),(277,68,67,7),(296,46,43,20),
                        (305,23,22,32),(308,1,1,36)])
    curve = PchipInterpolator(profile[:,0],profile[:,1:])
    rows = [86,103,116,127,136,144,151,158,165,171,177,183,190,197,205,213,
            220,228,237,242,248,253,258,264,270,276,282,289,296,301,305,308]
    s.loft([(y,*curve(y)) for y in rows],complexion,36,bumps)
    # Sculpted nasal bridge with a broad rounded tip and nostrils.
    s.loft([(154,2,3,66),(164,9,10,68),(179,12,15,72),(191,18,20,80),
            (201,22,24,87),(210,22,22,89),(218,18,18,88),(224,10,10,85),
            (226,1,1,84)],lambda x,y,z:s.color(pink,1.04-.14*np.clip((y-210)/15,0,1)),20)
    s.oval((0,247,80),(23,6,5),0x672b28)
    s.sweep([(-18,245,82,1),(0,250,85,3),(18,245,82,1)],0xe67961,8,9)
    for sign in [-1,1]:
        def line(data, c, n=9, steps=12):
            s.sweep([(sign*x,y,z,r) for x,y,z,r in data],c,n,steps)
        s.oval((sign*17,209,83),(11,9,12),pink)
        s.oval((sign*16,215,90),(5,2.8,5),0x8b4034,10,6)
        # Ears and inner folds grow out of the sides of the head.
        s.oval((sign*82,201,-8),(17,28,16),pink,14,10,sign*.18)
        s.oval((sign*87,200,3),(9,18,6),warm,12,8,sign*.18)
        line([(80,194,8,1),(88,190,11,3),(91,199,9,2),(86,211,8,.6)],skin)
        s.oval((sign*74,165,-10),(10,30,22),hair)
        # The irises and glints follow real convex eyeballs. Lid arcs anchor
        # the whites to the sockets even when seen from the cart's side.
        s.oval((sign*32,177,60),(18,14,13),0xfff2df,20,12)
        s.oval((sign*30,178,71),(9.1,9.8,3.7),0x79341d,18,10)
        s.oval((sign*30,178,73),(6.5,7,2.5),0x190f17,16,10)
        s.oval((sign*30-2.7,174,75.2),(2.55,2.55,1.2),0xffffff,10,7)
        line([(14,179,65,.4),(20,168,69,2),(32,163,65,2.4),(44,166,62,2),
              (50,179,56,.4)],0x632d29)
        line([(14,181,66,.4),(25,189,67,2.3),(38,190,62,2.3),(50,180,55,.6)],skin)
        line([(12,148,73,2),(19,145,75,8),(35,143,70,8),(51,148,60,5),
              (61,156,48,.5)],hair,12,15)
        # Sweep the moustache down and then curl both tips sharply upward.
        line([(0,226,86,5),(13,228,89,13),(32,235,83,13),
              (53,238,74,10),(67,231,70,6),(71,216,68,1)],dark,14,20)
        line([(7,225,97,.2),(23,225,96,1.4),(44,234,90,1.1),
              (59,235,81,.15)],0x53323a,6,12)
    # Hair, slanted felt cap and individually wound silk bands.
    s.oval((0,160,-50),(81,70,74),hair,26,14)
    s.loft([(8,1,1,-45),(8,49,45,-45),(10,60,55,-45),(16,64,58,-44),
            (90,78,74,-27),(123,82,74,-23)],scarlet,28,tilt=.15)
    for offset, slope, tint in [(105,.28,0xe9c798),(116,-.27,cream),(106,-.27,ivory)]:
        path=[]
        for t in np.linspace(np.pi,3*np.pi+.045,31):
            x,z=82*np.sin(t),81*np.cos(t)
            path.append((x,offset-.35*z+slope*x,-23+z,24))
        s.sweep(path,tint,12)
    s.sweep([(0,4,-40,4),(0,3,-68,5),(0,3,-96,6),(0,24,-109,7),
             (0,80,-111,8)],dark,9,14)


def outfit(s):
    s.mark('Neck')
    s.loft([(210,51,58,-26),(257,55,63,-27),(304,60,67,-29),(375,77,79,-20)],skin)
    s.mark('Body')
    s.loft([(271,45,55,-40),(277,74,68,-39),(290,119,82,-35),(314,143,97,-30),
            (350,146,116,-22),(380,141,126,-19),(419,138,133,-13),
            (460,144,144,-7),(496,152,152,0),(528,157,155,1),(544,158,154,1),
            (549,147,150,1),(562,149,151,1),(577,145,146,-2),(586,131,139,-3),
            (594,85,91,0)],None,36,cloth=True)
    s.loft([(565,123,131,-4),(581,146,142,-5),(606,153,145,-8),
            (636,157,139,-12),(661,157,131,-14),(685,150,122,-16),
            (704,125,104,-17),(720,98,86,-18),(737,61,65,-19),(741,1,1,-19)],
           None,32,cloth=True)
    for sign in [-1,1]:
        side='L' if sign==1 else 'R'
        def sweep(rows,c,n=12,steps=0):
            s.sweep([(sign*x,y,z,r) for x,y,z,r in rows],c,n,steps)
        # Shoulders, turned cuffs, elbows and fingers in cart coordinates.
        s.mark('Arm'+side)
        sweep([(94,364,-31,19),(126,363,-29,58),(156,385,-16,65),
               (182,418,10,60),(194,442,35,55),(200,454,50,46)],cream,18,10)
        sweep([(184,424,16,57),(188,431,25,63),(192,438,33,62),
               (197,444,41,65),(201,452,50,63),(205,458,57,53),
               (205,458,57,32)],ivory,20)
        sweep([(188,436,28,40),(205,461,56,47),(218,487,82,44),
               (236,509,114,42),(254,532,148,34),(265,560,177,28)],skin,16,10)
        s.mark('Grip'+side)
        s.oval((sign*268,565,193),(34,27,32),skin)
        s.oval((sign*262,553,176),(29,26,28),skin,12,8)
        for i in range(4):
            x = 248+i*14
            sweep([(x,557,195,7.8),(x,561,209,8.2),(x,575,214,8.4),
                   (x,589,211,7.7),(x,597,198,6),(x,595,192,1)],skin,8,8)
        sweep([(249,554,176,8),(240,564,184,11),(239,576,193,10),
               (243,582,199,4)],pink,9,7)
        s.mark('Leg'+side)
        s.loft([(605,30,50,-6,sign*82),(632,61,99,-7,sign*79),
                (672,78,125,-11,sign*77),(707,84,120,-13,sign*81),
                (752,84,111,-15,sign*88),(777,86,103,-19,sign*90),
                (809,76,91,-20,sign*87),(840,61,80,-24,sign*80),
                (851,54,68,-26,sign*77),(860,46,59,-26,sign*77)],
               None,24,cloth=True)
        def boot(rows,c):
            s.loft([(y,w,d,z,sign*x) for y,w,d,z,x in rows],c,16)
        boot([(841,42,47,-25,77),(851,50,54,-25,77),(867,48,53,-25,77),
              (920,39,46,-25,78),(932,42,48,-24,78),(944,42,54,-17,79),
              (960,45,79,4,82),(975,48,95,14,86),(989,47,97,16,88)],leather)
        boot([(846,49,56,-25,77),(851,54,58,-25,77),(867,53,57,-25,77),
              (871,48,53,-25,77)],0x683025)
        boot([(986,47,97,16,88),(990,49,99,16,88),(998,47,97,16,88),
              (1000,42,90,16,88),(1000,.5,.5,16,88)],sole)


def build_vendor():
    s=Sculpt()
    face(s)
    outfit(s)
    s.finish()
