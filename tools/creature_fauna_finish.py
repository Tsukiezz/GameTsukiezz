"""Wildlife surface forms and species marks, executed by the Blender creature builder."""

FAUNA = {'frog','rabbit','pig','horse','bull','goat','doe','deer','dog','cat','butterfly',
         'elephant','chicken','buffalo','penguin','polar_bear','unicorn','reindeer','monkey','turtle',
         *[f'fish_{i}' for i in range(6)], 'river_shrimp','river_glass_shrimp',
         'river_crab','river_moon_crab','river_snail','river_ice_snail','cave_bat'}


def cave_bat():
    add('Fur',(0,.51,0),(.195,.304,.167),'574659')
    add('Chest',(0,.49,.126),(.142,.21,.084),'8a7080')
    add('Head',(0,.81,.094),(.224,.192,.175),'695365')
    add('Snout',(0,.746,.252),(.116,.077,.073),'4a364a')
    add('Nose',(0,.774,.318),(.058,.032,.028),'bb8192')
    for side in [-1,1]:
        x=lambda v:side*v
        ear=add('Ear',(x(.147),1.028,.061),(.083,.177,.051),'554055')
        ear.rotation_euler.y=side*.24
        inside=add('Ear skin',(x(.15),1.042,.102),(.051,.128,.022),'b87987')
        inside.rotation_euler.y=side*.24
        add('Eye',(x(.104),.829,.245),(.045,.049,.023),'f0ab62')
        add('Pupil',(x(.105),.831,.263),(.025,.031,.012),'231b29')
        add('Eye glint',(x(.097),.846,.273),(.010,.012,.006),'fff4de')
        rod('Foot',(x(.09),.29,-.055),(x(.12),.176,.045),.036,'5c495f',.026)
        for toe in range(3):
            start=x(.093+toe*.024)
            rod('Toe',(start,.179,.032),(start,.154,.10),.012,'927887',.004)

        joint='wing_L' if side<0 else 'wing_R'
        joints[joint]=[x(.145),.66,0]
        wing=[(.145,.66,0),(.43,.91,-.045),(.63,.88,.105),(1.12,.82,.026),
              (.95,.55,-.063),(.84,.635,-.101),(.69,.393,-.126),(.53,.478,-.175),
              (.38,.285,-.188),(.265,.381,-.13),(.125,.302,-.092)]
        wing=[(x(a),b,c) for a,b,c in wing]
        # Thin closed skin keeps the wing visible from below and behind.
        vertices=[V((a,b,c+d)) for d in [-.01,.01] for a,b,c in wing]
        count=len(wing)
        faces=[tuple(reversed(range(count))),tuple(range(count,2*count))]
        faces.extend((i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count))
        if side>0:faces=[tuple(reversed(face)) for face in faces]
        mesh=bpy.data.meshes.new('Scalloped flight membrane')
        mesh.from_pydata(vertices,[],faces)
        mesh.update()
        mesh.materials.append(mat('78556e'))
        # The export groups a joint by vertex color. Bones and membrane share its pivot.
        wing_obj=bpy.data.objects.new(current+'_Flight membrane',mesh)
        bpy.context.collection.objects.link(wing_obj)
        wing_obj['joint']=joint
        objects.append(wing_obj)
        rod('Forearm',wing[0],wing[1],.038,'615264',.021,joint)
        for tip in [3,4,6,8,10]:
            start=wing[1]
            end=wing[tip]
            bend=tuple((a+b)/2 for a,b in zip(start,end))
            rod('Finger bone',start,bend,.018,'a07a8a',.011,joint)
            rod('Finger tip',bend,end,.011,'a07a8a',.003,joint)
        rod('Thumb claw',wing[1],(x(.456),.986,.022),.022,'d8c3ab',.004,joint)


def fauna_shape(name):
    return next((obj for obj in objects if obj.name.split('_',1)[-1].split('.')[0]==name), None)


def fauna_position(obj):
    return (obj.location.x,obj.location.z,-obj.location.y)


def fauna_material(obj):
    return obj.data.materials[0].name.removeprefix('Creature_')


def fauna_detail(kind):
    # Retain the exported skeleton and place new features on the original forms.
    if kind.startswith('fish_'):
        body=next(o for o in objects if '_FishBody' in o.name)
        points=body.data.vertices
        w,h,length=(max(abs(v.co[i]) for v in points) for i in (0,2,1))
        i=int(kind[-1])
        accents=['3a778b','d18347','414d95','874c87','42849b','3f6b65']
        for side in [-1,1]:
            x=side*w*.88
            for k in range(2):
                z=length*(.39-.075*k)
                rod('Gill operculum',(x*.89,h*.44,z),(x,h*.12,z-.055),.018,accents[i],.014)
                rod('Gill lower fold',(x,h*.12,z-.055),(x*.88,-h*.25,z-.038),.014,accents[i],.003)
            if i in (0,1,4,5):
                for n in range(4):
                    z=length*(.13-.19*n)
                    add('Lateral scale highlight',(side*w*(.984-abs(z/length)*.22),h*(.02+.12*(n%2)),z),
                        (.019,h*.05,length*.036),'cream' if i in (0,4) else accents[i])
        if i in (2,3):
            for n in range(3):
                z=length*(.37-.34*n)
                rod('Dorsal fin ray',(0,h*.65,z),(0,h*(1.43-.21*abs(n-1)),z-.12),.018,accents[i],.003)
        return
    if kind.startswith('river_'):
        if 'snail' in kind:
            for i in range(16):
                angle=i*math.pi/10
                radius=.235-i*.009
                add('Nacre on shell whorl',(math.cos(angle)*radius,.42+math.sin(angle)*radius,.252),
                    (.035,.025,.021),'84b4c4' if kind=='river_ice_snail' else 'dfbd84')
        elif 'crab' in kind:
            for side in [-1,1]:
                for i in range(3):
                    add('Carapace ridge',(side*(.17+i*.085),.507-i*.028,-.14+i*.055),
                        (.074,.035,.153),'a0cace' if kind=='river_moon_crab' else 'a85a4f')
                add('Claw hinge',(side*.71,.43,.53),(.105,.092,.112),'486c84' if kind=='river_moon_crab' else '82473e')
        else:
            for i in range(6):
                z=(i-3)*.14
                y=.22+math.sin(i*.35)*.09+.14-i*.01
                add('Prawn shell ridge',(0,y,z),(.135-i*.013,.043,.041),
                    '93c7d8' if kind=='river_glass_shrimp' else 'bd6659')
        return
    if kind in {'chicken','penguin'}:
        h=1.55 if kind=='penguin' else .95
        for side in [-1,1]:
            for i in range(3):
                feather=add('Overlapping wing feather',(side*(.32+i*.012)*h,(.46-i*.054)*h,-(.06+i*.039)*h),
                    (.047*h,.105*h,.165*h),'425b70' if kind=='penguin' else ['e9d8b4','d4aa78','a77451'][i])
                feather.rotation_euler.x=.16+i*.13
            if kind=='penguin':
                add('Golden neck patch',(side*.174*h,.696*h,.18*h),(.066*h,.108*h,.033*h),'e7af66')
        return
    if kind=='butterfly':
        for i,side in enumerate([-1,1]):
            for z in [-.18,.22]:
                add('Wing eyespot',(side*.44,.134,z),(.080,.014,.071),'463750','leg'+str(i))
                add('Eyespot center',(side*.44,.147,z),(.041,.013,.037),'fff0c7','leg'+str(i))
        return
    if kind=='frog':
        for side in [-1,1]:
            add('Dark shoulder patch',(side*.212,.280,-.029),(.069,.056,.127),'2b6659')
            add('Golden eye bridge',(side*.164,.374,.284),(.070,.053,.043),'c7ab6a')
        return
    if kind=='turtle':
        for i in range(6):
            a=i*math.tau/6
            add('Rim scute',(.56*math.cos(a),.435,.72*math.sin(a)),(.12,.060,.129),'bd9e66')
        return
    if kind=='monkey':
        for side in [-1,1]:
            add('Cheek fur',(side*.23,1.033,.273),(.084,.124,.100),'a77556')
            add('Ear rim',(side*.366,1.107,.101),(.085,.10,.03),'cb987b')
        return
    body=fauna_shape('Body')
    head=fauna_shape('Head')
    if not body or not head:
        return
    _,y,z=fauna_position(body)
    w,h,length=(max(abs(v.co[i]) for v in body.data.vertices) for i in (0,2,1))
    _,head_y,head_z=fauna_position(head)
    coat=fauna_material(body)
    for key,pivot in joints.items():
        if not key.startswith('leg'):
            continue
        x,jy,jz=pivot
        add('Shoulder or haunch',(x,jy+h*.19,jz),(.25*w,.65*h,.24*length),coat,key)
    for side in [-1,1]:
        if kind in {'horse','unicorn','goat','deer','doe','reindeer'}:
            add('Long cheek plane',(side*w*.37,head_y-.09*h,head_z+.08*length),
                (.26*w,.47*h,.19*length),'e9d8bd' if kind=='unicorn' else coat)
        if kind in {'deer','doe','reindeer'}:
            for i in range(4):
                add('Dappled coat',(side*w*(.92-i*.035),y+h*(.23+(i%2)*.21),z+length*(.38-i*.24)),
                    (.06*w,.063*h,.063*length),'ead7b5')
        elif kind in {'bull','buffalo','polar_bear'}:
            add('Broad chest plane',(side*w*.51,y+.05*h,z+length*.48),(.39*w,.71*h,.34*length),
                {'bull':'776254','buffalo':'687782','polar_bear':'f0eee4'}[kind])
        elif kind=='elephant':
            rod('Ear fold ridge',(side*w*1.20,head_y+.52*h,head_z+.11*length),
                (side*w*1.43,head_y-.35*h,head_z+.16*length),.065,'a78c96',.024)
        elif kind=='cat':
            for i in range(3):
                add('Tabby side marking',(side*w*.94,y+.15*h,z+length*(.31-i*.32)),
                    (.045*w,.29*h,.064*length),'64788b')
        elif kind in {'rabbit','dog','pig'}:
            add('Cheek profile',(side*w*.57,head_y-.28*h,head_z+.15*length),
                (.26*w,.42*h,.25*length),'f5dfcb' if kind!='pig' else 'e5a3a5')
