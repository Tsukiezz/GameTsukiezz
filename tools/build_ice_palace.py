"""Build the ice palace, its walkable wings and the Crystal Star in Blender."""
import json
import math
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / ".runtime/ice-palace"
OUTPUT.mkdir(parents=True, exist_ok=True)
PALETTE = {
    "lava": ("a31c0c", .32, .25), "lava_glow": ("ff8121", .25, .17),
    "ice": ("a2d7f5", .26, .23), "silver": ("daf2ff", .25, .40),
    "deep": ("265384", .30, .30), "blue": ("4588c6", .26, .32),
    "floor": ("4379a9", .21, .30), "snow": ("e1f5ff", .75, 0),
    "glow": ("7ee9ff", .31, .12), "banner": ("193e73", .65, 0),
    "violet": ("9f79e3", .23, .32),
    "matrix": ("493f48", .92, .03), "slate": ("746c73", .88, .04),
    "amber": ("e7a746", .38, .48), "oil": ("181e25", .30, .12),
    "mineral_green": ("83f3b8", .31, .19),
}
WING_COLLIDERS = []
ROOMS = []


class MeshSet:
    def __init__(self):
        self.bins = defaultdict(lambda: {"p": [], "i": []})

    def part(self, material, vertices, faces):
        data = self.bins[material]
        start = len(data["p"]) // 3
        for p in vertices:
            data["p"].extend(round(v, 4) for v in p)
        for face in faces:
            for i in range(1, len(face) - 1):
                data["i"].extend(start + j for j in (face[0], face[i], face[i+1]))

    def box(self, x, y, z, w, h, d, material):
        a, b, c = w/2, h/2, d/2
        self.part(material, [(x+u*a,y+v*b,z+t*c) for u,v,t in
            [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
             (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],
            [(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)])

    def ring(self, x, z, sections, material, sides=8):
        vertices = [(x+r*math.cos(i*math.tau/sides),y,z+r*math.sin(i*math.tau/sides))
                    for y,r in sections for i in range(sides)]
        faces = []
        for k in range(len(sections)-1):
            for i in range(sides):
                a,b = k*sides+i,k*sides+(i+1)%sides
                faces.append((a,a+sides,b+sides,b))
        end = len(vertices)-sides
        faces.extend([tuple(range(sides)), tuple(reversed(range(end,end+sides)))])
        self.part(material,vertices,faces)

    def rod(self, a, b, radius, material, tip=None):
        a, b = Vector(a), Vector(b)
        axis = (b-a).normalized()
        u = axis.cross(Vector((0,0,1) if abs(axis.z)<.95 else (1,0,0))).normalized()
        v = axis.cross(u)
        sides = 6
        vertices = [p+r*(u*math.cos(t*math.tau/sides)+v*math.sin(t*math.tau/sides))
                    for p,r in [(a,radius),(b,radius if tip is None else tip)] for t in range(sides)]
        self.part(material,vertices,[(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)])

    def arch(self, x, y, z, width, shoulder, rise, border, material, panel=None):
        contour = [(-1,0),(-1,shoulder)]
        for i in range(1,9):
            t=i/8
            contour.append((-math.cos(t*math.pi/2),shoulder+rise*(.50*t+.50*math.sin(t*math.pi/2))))
        contour += [(-u,v) for u,v in contour[-2::-1]]
        line = [(x+u*width/2,y+v,z) for u,v in contour]
        for a,b in zip(line,line[1:]):
            self.rod(a,b,border,material)
        if panel:
            vertices=[(x,y+shoulder*.65,z-.05)]+[(px,py,z-.05) for px,py,_ in line]
            self.part(panel,vertices,[(0,i+1,i) for i in range(1,len(vertices)-1)])
        return line

    def snowflake(self, x, y, z, radius, material, floor=False):
        def p(r,a):
            u,v=r*math.cos(a),r*math.sin(a)
            return (x+u,y,z+v) if floor else (x+u,y+v,z)
        for i in range(6):
            a=i*math.tau/6
            self.rod(p(0,a),p(radius,a),radius*.022,material)
            for sign in [-1,1]:
                self.rod(p(radius*.54,a),p(radius*.81,a+sign*.26),radius*.016,material)
                self.rod(p(radius*.74,a),p(radius*.94,a+sign*.16),radius*.012,material)


def palace():
    m=MeshSet()
    # Reference axis: broad low stairs, layered portal, symmetrical spires and wings.
    m.box(0,1.95,-8,63,3.9,88,"deep")
    m.box(0,3.92,-8,63,.16,88,"floor")
    m.box(0,.12,72,108,.24,44,"floor")
    m.snowflake(0,.26,71,15,"silver",floor=True)
    for r in [18,21]:
        for i in range(60):
            a,b=i*math.tau/60,(i+1)*math.tau/60
            m.rod((r*math.cos(a),.25,71+r*math.sin(a)),(r*math.cos(b),.25,71+r*math.sin(b)),.07,"silver")
    for i in range(16):
        h=4-i*.25
        m.box(0,h/2,36+(i+.5)*1.25,25+i*.18,h,1.27,"blue")
        m.box(0,h-.02,36+(i+1)*1.25,25+i*.18,.045,.22,"silver")
    for side in [-1,1]:
        m.rod((side*13,5.6,36),(side*15,1.7,57),.31,"silver")
        for i in range(9):
            m.box(side*(13+i*.25),4.7-i*.42,37+i*2.4,.40,2.15,.40,"ice")
        for z in [61,76,91]:
            x=side*40
            m.ring(x,z,[(.24,1.5),(1.6,1.3),(2.3,.83)],"deep")
            m.ring(x,z,[(2.2,.65),(3.3,1.05),(5.2,.06)],"glow",6)
    # Nave and sanctuary. The facade leaves the lower portal open.
    for side in [-1,1]:
        x=side*20
        m.box(x,14.4,30,27,20.8,3,"ice")
        for z,depth in [(-31.5,37),(12.5,35)]:
            m.box(side*31,17,z,3,26,depth,"ice")
        m.box(side*31,22,-12,3,16,8,"ice")
        for z in [-35,-19,-3,13]:
            m.box(side*32,20,z,3,32,3.3,"silver")
        m.box(side*22,13,-47,18,18,2,"ice")
        m.box(side*17,12,-28,23,16,2,"deep")
    m.box(0,21.5,-47,62,35,3,"ice")
    m.box(0,18,-28,57,4,2,"ice")
    m.box(0,29.5,-10,63,2.1,76,"ice")
    m.box(0,33.0,-15,56,6,65,"blue")
    m.box(0,31,30,60,16,4,"deep")
    m.box(0,18.4,30,13.7,6.1,3,"deep")
    for width,border,material,z in [(13.5,.46,"glow",32),(17,.48,"blue",32.3),(20,.46,"silver",33),(23,.38,"ice",32.7)]:
        m.arch(0,4,z,width,9.2,8.6,border,material)
    for w in [13.8,17.1,20.1]:
        m.arch(0,22,32.2,w,5.8,8,.28,"silver","blue" if w==13.8 else None)
    m.snowflake(0,29,32.6,5.4,"glow")
    m.part("deep",[(-14,37,32.4),(14,37,32.4),(0,53,32.4)],[(0,1,2)])
    for side in [-1,1]:
        m.rod((side*14,37,32.65),(0,53,32.65),.38,"silver")
        m.rod((side*12,37,32.67),(0,50.4,32.67),.15,"glow")
        for xx in [side*10,side*23]:
            h=47 if abs(xx)<15 else 42
            m.ring(xx,28,[(23.9,2.1),(h-12,2.1),(h-11,2.4),(h-10,2.2)],"ice",6)
            m.ring(xx,28,[(h-10,2.18),(h-7,1.40),(h,.032)],"blue",6)
            m.arch(xx,25,30.13,2.5,5,2.2,.14,"glow","deep")
            m.rod((xx,33,30.2),(xx,h-7,29.4),.12,"silver")
    for x in [-47,-34,-22,22,34,47]:
        z=31.8 if abs(x)<40 else 31.1
        m.arch(x,7,z,7.5,7.5,4,.27,"silver","deep")
        m.arch(x,8,z+.18,5.7,6.7,3.6,.17,"glow","blue")
        for dx in [-1.5,0,1.5]:
            m.rod((x+dx,8,z+.36),(x+dx,17.3-abs(dx),z+.36),.12,"silver")
        m.box(x,6.6,z,.73,.43,.50,"silver")
    # Tiered octagonal towers, tracery and faceted ice needle roofs.
    for x,z,h,r in [(0,-21,63,9),(-13,-8,48,5.2),(13,-8,48,5.2),
                    (-34,21,42,7),(34,21,42,7),(-52,-1,34,5.4),(52,-1,34,5.4),
                    (-40,-32,41,5.8),(40,-32,41,5.8),(-20,-39,39,4.0),(20,-39,39,4.0)]:
        base=28.3 if abs(x)<=25 else 21.8
        if base>10:
            m.ring(x,z,[(base,r*1.04),(max(base+.4,h-13),r),(h-9,r*1.10)],"ice")
        else:
            m.ring(x,z,[(base,r*1.14),(7,r*1.14),(8.5,r),(h-13,r),(h-11,r*1.10),(h-9,r*1.10)],"ice")
        m.ring(x,z,[(h-10,r*.92),(h-7,r*.80),(h+2,r*.43),(h+12,.035)],"blue")
        m.ring(x,z,[(h-10,r*1.05),(h-8,r*1.05),(h-7,r*.89)],"silver")
        for i in range(8):
            a=i*math.tau/8
            xx,zz=x+r*math.cos(a),z+r*math.sin(a)
            m.rod((xx,max(base,8),zz),(xx,h-8,zz),.25 if r>6 else .16,"silver")
            m.rod((xx,h-8,zz),(x+.37*r*math.cos(a),h+2,z+.37*r*math.sin(a)),.16,"glow",.035)
        m.arch(x,max(base+.1,h-25),z+r*.94,r*.72,5.3,2.8,.19,"silver","deep")
        m.rod((x,h+10,z),(x,h+15,z),.25,"silver",.02)
    for side in [-1,1]:
        for x in [19,29,42,51]:
            xx=side*x
            for y in [6.2,22.5,25]:
                m.box(xx,y,32.25,7.4,.58,.72,"silver")
            m.box(xx,17,32.8,2.3,8.3,.13,"banner")
            m.snowflake(xx,17,32.91,.80,"silver")
        for j in range(11):
            x=side*(27+j*2.32)
            m.ring(x,25,[(24.5,.64),(27,.53),(31.2-(j%3)*.9,.035)],"ice",6)
        for z in [-23,-9,5,19]:
            x=side*16
            m.ring(x,z,[(4,1.35),(5.2,1.35),(5.6,.89),(19,.89),(19.5,1.30)],"ice")
            m.ring(x,z,[(5.3,1.08),(5.7,1.05)],"silver")
            m.ring(x,z,[(9,.98),(10.5,.76),(12.4,.02)],"glow",6)
    # Frost glass tile seams and a sanctuary centered on the Crystal Star.
    for x in range(-28,29,4):
        m.box(x,4.012,-9,.046,.024,73,"ice")
    for z in range(-44,30,4):
        m.box(0,4.015,z,57,.025,.046,"ice")
    m.box(0,4.03,-2,8.4,.05,58,"banner")
    m.snowflake(0,4.07,8,6.2,"silver",floor=True)
    m.arch(0,4,-26.75,9.9,8,5,.32,"silver")
    m.ring(0,-40,[(4,2.15),(4.42,2.15),(4.9,1.34),(5.8,1.34)],"deep")
    m.ring(0,-40,[(5.7,1.50),(5.92,1.42)],"silver")
    palace_wings(m)
    return m


def palace_wings(m):
    def structure(name,x,y,z,w,h,d,material,stand=False,ceiling=False):
        m.box(x,y,z,w,h,d,material)
        WING_COLLIDERS.append([name,x,z,w,d,y-h/2,y+h/2,stand,ceiling])

    for side,names in [
        (-1,["Thư Viện Băng","Kho Lưu Trữ","Phòng Hòa Nhạc","Vườn Mùa Đông"]),
        (1,["Phòng Bản Đồ","Xưởng Pha Lê","Phòng Ngự Yến","Phòng Vệ Binh"])
    ]:
        def build(name,x,y,z,w,h,d,material,stand=False,ceiling=False):
            structure(name,side*x,y,z,w,h,d,material,stand,ceiling)

        build("wing-foundation",74,1.88,-12,85,4.12,94,"deep",True)
        m.box(side*74,3.97,-12,85,.06,94,"floor")
        build("wing-roof",74,19.5,-12,86,2,95,"ice",True,True)
        m.box(side*74,20.66,-12,87,.32,95,"silver")
        for z in [-58,34]:
            build("wing-exterior",74,11.3,z,85,14.6,2.1,"ice")
            for x in [45,59,74,89,103]:
                xx=side*x
                zz=z+(1.13 if z>0 else -1.13)
                m.arch(xx,7.8,zz,7.8,4.2,3.5,.18,"silver","deep")
                m.snowflake(xx,11.8,zz+(.10 if z>0 else -.10),2.1,"glow")
                m.box(xx,18.8,zz,7,.24,.45,"glow")
        for z in [-37.5,13]:
            build("wing-end-wall",116,11.3,z,2.8,14.6,39,"blue")
            build("room-partition",74,11.3,z,1.6,14.6,38,"deep")
        build("side-gate-lintel",116,15.75,-12,2.8,5.5,12,"ice",False,True)
        for i in range(16):
            h=4-.25*i
            build("wing-stair",117.4+(i+.5)*1.18,h/2,-12,1.19,h,11,"blue",True)
            m.box(side*(117.4+(i+1)*1.18),h-.022,-12,.17,.04,10.9,"silver")
        for z in [-18,-6]:
            m.rod((side*116,5.5,z),(side*136,1.35,z),.22,"silver")
            for i in range(7):
                m.box(side*(117+i*2.85),4.75-i*.56,z,.28,1.5,.28,"ice")
        for x in [43,100]:
            for z in [-45,23]:
                xx=side*x
                h=40+(x==100)*7+(z<0)*5
                m.ring(xx,z,[(20.6,6),(h-12,5.7),(h-10,6.2)],"blue")
                m.ring(xx,z,[(h-11,5.8),(h-7,5.2),(h+9,.08)],"silver")
                m.ring(xx,z,[(h+8.7,.24),(h+13,.012)],"glow",6)
                for i in range(8):
                    a=i*math.tau/8
                    m.rod((xx+5.8*math.cos(a),20.5,z+5.8*math.sin(a)),
                          (xx+5.8*math.cos(a),h-9,z+5.8*math.sin(a)),.13,"glow")
        for i,(x,z) in enumerate([(52,-37),(94,-37),(52,12),(94,12)]):
            xx=side*x
            wall=-18 if z<0 else -6
            left,right=(32.5,74) if x<74 else (74,115)
            gap=3.7
            for a,b in [(left,x-gap),(x+gap,right)]:
                build("room-wall",(a+b)/2,11.3,wall,b-a,14.6,1.4,"blue")
            build("room-lintel",x,15.55,wall,2*gap,5.9,1.4,"blue",False,True)
            m.arch(xx,4,wall+(1 if z<0 else -1),7.4,5.9,2.7,.19,"silver")
            m.box(xx,4.04,z,17,.04,21,"banner" if i%2==0 else "deep")
            m.snowflake(xx,4.08,z,6.6,"silver",floor=True)
            ROOMS.append(dict(name=names[i],x=xx,z=z,door=wall))
            far=z+(-12 if z<0 else 13)
            if side<0 and i==0:
                for j in [-1,0,1]:
                    build("cabinet",x+j*8,6.4,far,6.2,4.8,1.9,"deep")
                    for k in range(8):
                        m.box(side*(x+j*8-2.5+k*.64),6.4+(k%2)*.19,far+.97, .39,2.9,.20,
                              ("violet","blue","silver")[k%3])
            elif side<0 and i==1:
                for j in [-1,1]:
                    dx=x+j*9
                    build("display-plinth",dx,4.55,far,4,1.1,4,"deep",True)
                    for k in [-1,0,1]:
                        m.ring(side*(dx+k*.85),far+k*.55,[(5.1,.69),(6.9+1.45*(k==0),.44),(7.9+1.7*(k==0),.03)],
                               "glow" if i==1 else "violet",6)
            elif side<0 and i==2:
                build("music-stage",x,4.52,far,19,1.04,9,"deep",True)
                m.arch(xx,5.05,far-1,12,4,3,.32,"silver")
                for k in range(9):
                    xx2=xx-4.7+k*1.17
                    m.rod((xx2,5.1,far-.95),(xx2,9.6+1.6*math.sin(k*math.pi/8),far-.95),.07,"amber")
                for dx in [-7,7]:
                    build("audience-bench",x+dx,4.48,z+4,4.3,.96,1.8,"blue",True)
            elif side<0:
                for j in [-1,1]:
                    for k in [-1,1]:
                        px,pz=xx+j*10,z+k*7
                        structure("planter",px,4.52,pz,5,1.04,5,"deep",True)
                        for a in range(7):
                            theta=a*math.tau/7
                            m.rod((px,5,pz),(px+2*math.cos(theta),7.5,pz+2*math.sin(theta)),.19,"mineral_green",.03)
            elif i==0:
                build("map-desk",x+9,5,far,10,2,6,"deep",True)
                m.box(xx+9,6.07,far,10,.14,6,"glow")
                for j in range(5):
                    m.rod((xx+5,6.22,far-2+j),(xx+13,6.22,far-2+j),.045,"deep")
                for j in range(8):
                    m.rod((xx+5+j,6.23,far-2),(xx+5+j,6.23,far+2),.043,"deep")
            elif i==1:
                build("crystal-forge",x-9,5.3,z-6,8,2.6,9,"deep",True)
                m.ring(xx-9,z-6,[(6.6,3),(7,2.5),(8.8,.7),(10,.05)],"violet",8)
                for dx in [-5,5]:
                    m.rod((xx-9+dx,4,z-9),(xx-9+dx,9.7,z-9),.25,"amber")
            elif i==2:
                for dx in [-9,9]:
                    build("banquet-table",x+dx,5.1,z,4.2,2.2,18,"banner",True)
                    for dz in [-6,-2,2,6]:
                        m.ring(xx+dx,z+dz,[(6.22,.62),(6.32,.8),(6.4,.52)],"amber")
            else:
                for dz in [5,12,19]:
                    build("guard-bunk",x+11,4.65,z+dz,7,1.3,3.7,"deep",True)
                    m.box(xx+11,5.4,z+dz,6.8,.24,3.4,"banner")
                    m.box(xx+13.5,5.65,z+dz,1.5,.27,3.15,"snow")
            m.ring(xx,z,[(13.4,.28),(13.7,2),(14.2,2.8),(14.6,2.72)],"silver")
            for k in range(8):
                a=k*math.tau/8
                m.ring(xx+2.42*math.cos(a),z+2.42*math.sin(a),[(12.5,.04),(13.5,.34),(14.2,.23)],"glow",5)


def treasure():
    mesh=MeshSet()
    outline=[((.74 if i%2==0 else .33)*math.sin(i*math.pi/5),
              (.74 if i%2==0 else .33)*math.cos(i*math.pi/5)) for i in range(10)]
    colors=("glow","silver","blue")
    for i,a in enumerate(outline):
        b=outline[(i+1)%len(outline)]
        for side in [-1,1]:
            vertices=[(0,0,side*.27),(*a,0),(*b,0)]
            mesh.part(colors[i%len(colors)],vertices,[(0,2,1) if side==1 else (0,1,2)])
    return mesh


def uncut_mineral(kind):
    m=MeshSet()
    for j,(x,z,s) in enumerate([(-.22,.03,.55),(.22,.02,.52),(.05,-.26,.43)]):
        m.ring(x,z,[(.06,s*.63),(.23,s),(.51+j*.08,s*.78),(.73+j*.05,s*.20)],
               "matrix" if j%2==0 else "slate",5+j)
    shades={"goldOre":"amber","diamond":"glow","krystal":"violet","mothball":"snow",
            "oil":"oil","sukas":"mineral_green"}
    for j,(x,z,h) in enumerate([(-.38,.15,.79),(.34,.18,.9),(-.06,.42,.83),(.11,-.24,1.09)]):
        material=shades[kind]
        m.ring(x,z,[(h-.4,.13),(h-.16,.20),(h,.026)],material,5+j%2)
        if kind=="sukas":
            m.rod((x,h-.38,z),(x*.4,.18,z+.24),.024,"amber",.01)
    return m


def relic_sword(kind):
    m=MeshSet()
    tint={"time":"blue","forest":"mineral_green","lava":"lava"}[kind]
    edge={"time":"amber","forest":"amber","lava":"matrix"}[kind]
    widths=[(.30,.056),(.43,.112),(.6,.077),(1.29,.068),(1.50,.002)]
    if kind=="lava":
        widths=[(.30,.063),(.43,.119),(.53,.078),(.67,.104),(.84,.069),
                (.94,.089),(1.10,.064),(1.23,.077),(1.50,.002)]
    for (a,w),(b,v) in zip(widths,widths[1:]):
        for side in [-1,1]:
            for face in [-1,1]:
                m.part(edge,[(side*w,a,0),(side*v,b,0),(side*v*.66,b,face*.035),(side*w*.66,a,face*.035)],[(0,1,2,3)])
                m.part(tint,[(side*w*.66,a,face*.035),(side*v*.66,b,face*.035),(0,b,face*.053),(0,a,face*.053)],[(0,1,2,3)])
    m.ring(0,0,[(-.16,.044),(-.11,.036),(.22,.036),(.26,.052)],"matrix",10)
    m.ring(0,0,[(-.23,.017),(-.19,.061),(-.12,.046)],edge,8)
    m.ring(0,0,[(.21,.084),(.28,.085),(.34,.046)],edge,8)
    for side in [-1,1]:
        m.rod((0,.265,0),(side*.17,.24,0),.039,edge)
        m.rod((side*.17,.24,0),(side*.26,.34,0),.039,edge,.009)
        for face in [-1,1]:
            if kind=="time":
                if side<0:
                    continue
                dial_y,z=.29,face*.105
                m.part("deep",[(0,dial_y,z)]+[(.115*math.cos(a*math.tau/24),
                    dial_y+.115*math.sin(a*math.tau/24),z) for a in range(24)],
                    [(0,1+a,1+(a+1)%24) for a in range(24)])
                for i in range(12):
                    a,b=i*math.tau/12,(i+1)*math.tau/12
                    m.rod((.125*math.cos(a),dial_y+.125*math.sin(a),z),
                          (.125*math.cos(b),dial_y+.125*math.sin(b),z),.008,"amber")
                    m.rod((.092*math.cos(a),dial_y+.092*math.sin(a),z+face*.007),
                          (.111*math.cos(a),dial_y+.111*math.sin(a),z+face*.007),.0035,"silver")
                m.part("amber",[(-.036,dial_y+.048,z+face*.014),
                    (.036,dial_y+.048,z+face*.014),(0,dial_y,z+face*.014),
                    (.036,dial_y-.048,z+face*.014),(-.036,dial_y-.048,z+face*.014)],
                    [(0,1,2),(2,3,4)])
                for i in range(3):
                    y=.59+i*.18
                    m.part("glow",[(-.013,y,z*.49),(0,y-.028,z*.51),
                        (.013,y,z*.49),(0,y+.028,z*.51)],[(0,1,2,3)])
            else:
                path=[(0,.35,face*.058),(side*.021,.57,face*.058),(side*-.026,.73,face*.058),
                      (side*.018,1.03,face*.058),(0,1.39,face*.054)]
                for a,b in zip(path,path[1:]):m.rod(a,b,.009,"glow" if kind=="forest" else "lava_glow")
                if kind=="forest":
                    stem=[(side*.11,.29,face*.063),(side*.22,.23,face*.068),
                          (side*.27,.32,face*.073),(side*.22,.39,face*.076)]
                    for a,b in zip(stem,stem[1:]):
                        m.rod(a,b,.013,"amber",.008)
                    for i in range(3):
                        y=.32+i*.19
                        x=side*(.22 if i==0 else .06)
                        m.part("mineral_green",[(x,y,face*.062),(x+side*.078,y+.038,face*.081),
                            (x+side*.013,y+.066,face*.052),(x+side*.028,y+.028,face*.09)],
                            [(0,1,3),(1,2,3),(2,0,3)])
            if side==1 and kind!="lava":
                color="blue" if kind=="time" else "mineral_green"
                m.part(color,[(0,-.24,face*.055),(.041,-.19,face*.055),(0,-.135,face*.055),
                    (-.041,-.19,face*.055),(0,-.19,face*.089)],
                    [(0,1,4),(1,2,4),(2,3,4),(3,0,4)])
    return m


def genie_lamp():
    m=MeshSet()
    m.ring(0,0,[(.03,.22),(.08,.27),(.14,.12),(.23,.16),(.32,.33),(.45,.35),(.54,.23),(.59,.11)],"amber",16)
    m.ring(0,0,[(.48,.25),(.53,.25),(.60,.13),(.67,.1),(.75,.025)],"amber",12)
    stem=[(.24,.42,0),(.42,.39,0),(.60,.43,0),(.77,.57,0)]
    for a,b in zip(stem,stem[1:]):m.rod(a,b,.08,"amber",.043 if b==stem[-1] else .08)
    for i in range(16):
        a,b=i*math.tau/16,(i+1)*math.tau/16
        m.rod((-.37+.16*math.cos(a),.46+.18*math.sin(a),0),
              (-.37+.16*math.cos(b),.46+.18*math.sin(b),0),.034,"amber")
    m.ring(0,.31,[(.36,.01),(.415,.067),(.48,.01)],"violet",6)
    return m


def sukas_meteor():
    m=MeshSet()
    m.ring(0,0,[(.02,.24),(.13,.53),(.41,.66),(.72,.57),(.92,.37),(1.07,.075)],"matrix",7)
    for i in range(7):
        a=i*math.tau/7
        p=(.55*math.cos(a),.19,.55*math.sin(a))
        q=(.65*math.cos(a+.22),.47,.65*math.sin(a+.22))
        r=(.58*math.cos(a-.15),.68,.58*math.sin(a-.15))
        t=(.35*math.cos(a),.94,.35*math.sin(a))
        for start,end in [(p,q),(q,r),(r,t)]:m.rod(start,end,.026,"lava_glow",.015)
        m.rod(r,(.69*math.cos(a+.1),1.05+(i%3)*.10,.69*math.sin(a+.1)),.14,"slate",.002)
    return m


models={"palace":palace(),"star":treasure(),"sukas":sukas_meteor(),"genie_lamp":genie_lamp(),**{kind+"_relic_sword":relic_sword(kind) for kind in ("time","forest","lava")}}
models.update({"raw_"+kind:uncut_mineral(kind) for kind in ("goldOre","diamond","krystal","mothball","oil")})
destination=ROOT/"demo/features/world/data/ice-palace.js"
destination.write_text("// Generated by Blender with tools/build_ice_palace.py.\nconst ICE_PALACE_ART = "+
    json.dumps({"palette":PALETTE,"models":{k:m.bins for k,m in models.items()},
        "wingColliders":WING_COLLIDERS,"rooms":ROOMS},ensure_ascii=False,separators=(",",":"))+";\n",encoding="utf-8")
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
collections={}
for kind,asset in models.items():
    coll=bpy.data.collections.new("Ice Palace "+kind)
    scene.collection.children.link(coll)
    collections[kind]=coll
    for name,data in asset.bins.items():
        points=[(x,-z,y) for x,y,z in zip(data["p"][0::3],data["p"][1::3],data["p"][2::3])]
        faces=list(zip(data["i"][0::3],data["i"][1::3],data["i"][2::3]))
        geometry=bpy.data.meshes.new(kind+" "+name)
        geometry.from_pydata(points,[],faces)
        geometry.validate()
        geometry.update()
        obj=bpy.data.objects.new(kind+" "+name,geometry)
        coll.objects.link(obj)
        color,roughness,metalness=PALETTE[name]
        def linear(v):
            return v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
        rgba=tuple(linear(int(color[i:i+2],16)/255) for i in (0,2,4))+(1,)
        mat=bpy.data.materials.get("Ice "+name) or bpy.data.materials.new("Ice "+name)
        mat.diffuse_color=rgba
        mat.use_nodes=True
        shader=next(node for node in mat.node_tree.nodes if node.type=="BSDF_PRINCIPLED")
        shader.inputs["Base Color"].default_value=rgba
        shader.inputs["Roughness"].default_value=roughness
        shader.inputs["Metallic"].default_value=metalness
        if name in {"glow","lava_glow"}:
            shader.inputs["Emission Color"].default_value=rgba
            shader.inputs["Emission Strength"].default_value=.85
        geometry.materials.append(mat)

scene.render.engine="CYCLES"
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.world.color=(.22,.29,.41)
bpy.ops.object.camera_add()
camera=bpy.context.object
scene.camera=camera
lighting=[]
for point,power,color in [((-6,-9,12),1800,(.68,.83,1)),((6,-1,8),900,(.48,.70,1)),((2,7,8),1700,(.72,.89,1))]:
    bpy.ops.object.light_add(type="AREA")
    light=bpy.context.object
    light.data.color=color
    lighting.append((light,Vector(point),power))

def stage(kind,focus,view,scale,light_scale,resolution):
    for k,coll in collections.items():
        coll.hide_render=coll.hide_viewport=k!=kind
    center=Vector(focus)
    camera.location=center+Vector(view)
    camera.rotation_euler=(center-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.type="ORTHO"
    camera.data.ortho_scale=scale
    camera.data.clip_end=1000
    for light,point,power in lighting:
        light.location=center+point*light_scale
        light.rotation_euler=(center-light.location).to_track_quat("-Z","Y").to_euler()
        light.data.energy=power*light_scale**2
        light.data.size=7*light_scale
    scene.render.resolution_x,scene.render.resolution_y=resolution
    scene.render.film_transparent=kind!="palace"

stage("palace",(0,-2,29),(70,-263,92),286,24,(1300,820))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"Assets/Art/Blender/Environments/TsuventureIcePalace.blend"),compress=True)
for kind in models:
    if kind!="palace":
        stage(kind,(0,0,.64 if kind.endswith("sword") else 0 if kind=="star" else .47),(-.55,-3,.55),1.95,.3,(256,256))
    scene.render.filepath=str(OUTPUT/(kind+".png"))
    bpy.ops.render.render(write_still=True)
print("ICE_PALACE_TRIANGLES", {k:sum(len(d["i"])//3 for d in v.bins.values()) for k,v in models.items()})
