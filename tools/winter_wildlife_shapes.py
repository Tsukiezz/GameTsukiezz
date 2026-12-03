"""Lunar winter character meshes in Y-up, forward +Z game coordinates."""

def winter_predator(cat):
    coat, shade, light, dark, eye = (
        ('ac94bb','5b405e','dfc8da','35283e','ff8e58') if cat else
        ('566f88','283e59','9fbed3','1c2a3d','7cf5ec'))
    joints['head'], joints['tail'] = [0,1.15,.53], [0,.94,-.81]
    add('PowerfulShoulder',(0,1.04,.30),(.47,.54,.66),coat)
    add('RibCage',(0,.91,-.32),(.38,.41,.65),shade)
    add('Haunch',(0,.91,-.61),(.39,.37,.39),coat)
    add('ChestBib',(0,.91,.61),(.30,.38,.25),light)
    rod('Neck',(0,.97,.33),(0,1.39,.70),.41,shade,.32)
    add('BrowAndSkull',(0,1.34,.79),(.38,.34,.40),coat,'head')
    add('Muzzle',(0,1.22,1.09),(.30 if cat else .215,.17,.29 if cat else .40),light,'head')
    add('Jawline',(0,1.06,1.12),(.242,.105,.31),dark,'head')
    add('Nose',(0,1.27,1.38 if cat else 1.46),(.15,.085,.074),dark,'head')
    rod('TailBase',(0,.94,-.80),(.08,.77,-1.14),.14,shade,.119,'tail')
    rod('TailTip',(.08,.77,-1.11),(.22,.66,-1.36 if cat else -1.88),.12,light,.025,'tail')
    for side in (-1,1):
        x=side*.236
        if cat:
            add('RoundEar',(x,1.57,.67),(.13,.15,.11),shade,'head')
            add('InnerEar',(x,1.58,.745),(.08,.095,.045),'bb788a','head')
        else:
            rod('AlertEar',(x,1.54,.75),(side*.34,1.95,.59),.14,shade,.006,'head')
            rod('InnerEar',(x,1.62,.83),(side*.32,1.87,.643),.08,light,.006,'head')
        add('EyeShadow',(side*.225,1.40,1.058),(.11,.096,.085),dark,'head')
        add('Iris',(side*.228,1.403,1.118),(.069,.046,.045),eye,'head')
        add('Pupil',(side*.229,1.404,1.157),(.017,.032,.012),dark,'head')
        rod('HeavyBrow',(side*.109,1.445,1.126),(side*.315,1.495,1.035),.067,shade,.051,'head')
        rod('Fang',(side*.183,1.186,1.34),(side*.153,.77 if cat else 1.026,1.305),
            .063 if cat else .033,'f7e7ce',.006,'head')
        for j in range(3):
            rod('CheekRuff',(side*.23,1.331-j*.09,.89-j*.03),
                (side*(.43-j*.018),1.199-j*.095,.655-j*.028),.088,light,.006,'head')
        for j in range(3):
            z=.26-j*.21
            rod('ShoulderMark',(side*.367,1.329,z),(side*.463,1.01,z-.12),.058,
                dark if cat else light,.009)
    for i,(x,z) in enumerate(((-.29,.44),(.29,.44),(-.25,-.62),(.25,-.62))):
        leg=f'leg{i}'
        joints[leg]=[x,.96,z]
        add('UpperLimb',(x,.735,z),(.176,.35,.218),coat,leg)
        rod('Foreleg' if i<2 else 'Hock',(x,.57,z-.055),(x,.154,z),.122,shade,.08,leg)
        add('Paw',(x,.105,z+.092),(.145,.105,.197),light,leg)
        for toe in (-1,0,1):
            rod('Claw',(x+toe*.067,.114,z+.222),(x+toe*.067,.043,z+.30),.033,dark,.008,leg)

def winter_reindeer():
    brown, chest, black, gold = '926044','d0b090','362836','e6af55'
    joints['head'],joints['tail']=[0,1.16,.46],[0,.99,-.75]
    add('Barrel',(0,1.07,-.06),(.325,.356,.73),brown)
    add('Chest',(0,1.14,.42),(.324,.405,.33),chest)
    rod('Neck',(0,1.12,.44),(0,1.72,.64),.29,brown,.18)
    add('Head',(0,1.79,.69),(.235,.257,.275),brown,'head')
    add('Muzzle',(0,1.69,.93),(.179,.137,.285),chest,'head')
    add('Nose',(0,1.73,1.15),(.113,.082,.084),'e45551','head')
    add('Tail',(0,1.02,-.82),(.11,.108,.16),chest,'tail')
    add('Harness',(0,1.18,.28),(.344,.35,.12),'882940')
    for side in (-1,1):
        rod('Ear',(side*.14,1.90,.69),(side*.385,2.05,.63),.091,chest,.012,'head')
        add('Eye',(side*.182,1.82,.875),(.047,.053,.048),black,'head')
        a=(side*.12,1.98,.59);b=(side*.28,2.30,.53);c=(side*.48,2.63,.38);d=(side*.59,2.93,.28)
        for start,end,wide,thin in [(a,b,.062,.057),(b,c,.057,.043),(c,d,.043,.009),
            (b,(side*.27,2.65,.76),.044,.007),(c,(side*.67,2.85,.57),.038,.006)]:
            rod('Antler',start,end,wide,'d2b78f',thin,'head')
        add('SleighBell',(side*.322,1.174,.34),(.081,.084,.071),gold)
    for i,(x,z) in enumerate(((-.219,.40),(.219,.40),(-.194,-.53),(.194,-.53))):
        leg=f'leg{i}'
        joints[leg]=[x,.99,z]
        bend=(x,.53,z-(.14 if i>=2 else -.05))
        rod('Forearm',(x,.98,z),bend,.103,brown,.067,leg)
        rod('CannonBone',bend,(x,.149,z+.036),.064,chest,.043,leg)
        add('Hoof',(x,.087,z+.065),(.078,.087,.116),black,leg)

def winter_santa():
    red, trim, leather, brass = 'a32642','f5ead8','302a3a','eabd65'
    joints['head']=[0,1.45,.04]
    add('WinterCoat',(0,1.02,0),(.52,.55,.38),red)
    add('CoatHem',(0,.665,0),(.48,.105,.36),trim)
    add('Belt',(0,.902,0),(.518,.086,.386),leather)
    add('Buckle',(0,.90,.391),(.122,.101,.038),brass,cube=True)
    add('BuckleInset',(0,.90,.432),(.078,.056,.017),leather,cube=True)
    add('Head',(0,1.66,.064),(.294,.315,.267),'d39778','head')
    add('FullBeard',(0,1.47,.239),(.311,.266,.174),trim,'head')
    add('Nose',(0,1.664,.333),(.078,.068,.072),'dc967c','head')
    add('FurHatBand',(0,1.88,.035),(.32,.099,.277),trim,'head')
    rod('VelvetHat',(0,1.88,.032),(.205,2.19,-.025),.31,red,.093,'head')
    add('HatPompom',(.222,2.19,-.014),(.107,.109,.103),trim,'head')
    for i,side in enumerate((-1,1)):
        arm='armL' if side<0 else 'armR';leg=f'leg{i}'
        joints[arm]=[side*.37,1.32,0];joints[leg]=[side*.24,.70,0]
        rod('Sleeve',joints[arm],(side*.61,1.02,.28),.175,red,.137,arm)
        add('FurCuff',(side*.61,1.02,.26),(.153,.121,.107),trim,arm)
        add('Mitten',(side*.62,1.03,.367),(.125,.112,.128),leather,arm)
        add('Boot',(side*.24,.167,.14),(.168,.167,.273),leather,leg)
        rod('Legging',joints[leg],(side*.24,.289,.035),.157,red,.131,leg)
        add('BootTrim',(side*.24,.35,.041),(.162,.069,.142),trim,leg)
        add('Eye',(side*.109,1.733,.29),(.044,.039,.031),'283746','head')
        add('Eyebrow',(side*.113,1.786,.285),(.072,.029,.027),trim,'head')
        add('Moustache',(side*.076,1.606,.349),(.106,.045,.043),trim,'head')

WINTER_SHAPES = {'sabertooth':lambda:winter_predator(True), 'speed_wolf':lambda:winter_predator(False),
                 'reindeer':winter_reindeer, 'santa':winter_santa}
