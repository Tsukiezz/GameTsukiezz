"""Enemy sculpts for the four lunar camps, in game coordinates."""


def camp_dwarf():
    bronze, leather, iron, beard = 'b27844', '584034', '495565', '472c28'
    joints['head'] = [0, 1.22, .04]
    add('QuiltedJacket', (0, .87, 0), (.38, .39, .25), leather)
    add('ForgedBreastplate', (0, .92, .156), (.32, .245, .125), iron)
    add('Belt', (0, .65, 0), (.36, .077, .24), '2b222c')
    add('Buckle', (0, .646, .247), (.105, .068, .023), bronze, cube=True)
    add('Head', (0, 1.314, .045), (.25, .254, .225), 'bd805c', 'head')
    add('HelmetDome', (0, 1.465, .025), (.31, .237, .261), iron, 'head')
    add('HelmetBand', (0, 1.414, .05), (.302, .068, .285), bronze, 'head')
    rod('HelmetCrest', (0, 1.46, .279), (0, 1.666, .11), .064, bronze, .037, 'head')
    add('Nose', (0, 1.293, .269), (.083, .062, .075), 'dba06b', 'head')
    for i, side in enumerate((-1, 1)):
        leg_joint, arm = f'leg{i}', 'armL' if side < 0 else 'armR'
        x = side * .20
        joints[leg_joint] = [x, .63, 0]
        rod('BootShaft', (x, .53, 0), (x, .16, .015), .12, leather, .103, leg_joint)
        add('Boot', (x, .12, .081), (.15, .12, .213), iron, leg_joint)
        joints[arm] = [side * .36, 1.09, 0]
        shoulder = side * .41
        add('ShoulderRim', (shoulder, 1.07, 0), (.205, .17, .225), bronze, arm)
        add('ShoulderPlate', (shoulder, 1.122, -.015), (.186, .15, .205), iron, arm)
        rod('Sleeve', (shoulder, 1.02, 0), (side * .50, .71, .045), .127, leather, .10, arm)
        add('Gauntlet', (side * .51, .713, .085), (.14, .154, .13), iron, arm)
        add('Rivet', (shoulder, 1.12, .201), (.043, .043, .022), 'edc07a', arm)
        add('CheekGuard', (side*.225, 1.284, .195), (.072, .137, .072), bronze, 'head')
        add('Eye', (side*.11, 1.347, .246), (.052, .031, .033), 'f5b750', 'head')
        rod('BeardBraid', (side*.148, 1.247, .252), (side*.085, .982, .254),
            .091, beard, .032, 'head')
        add('BraidClasp', (side*.091, 1.021, .258), (.04, .024, .039), bronze, 'head')
    add('Beard', (0, 1.216, .227), (.19, .126, .092), beard, 'head')


def camp_robot():
    shell, steel, joints_color, beacon = '3b6172', '9eafb8', '22303a', '59f9e8'
    joints['head'] = [0, 1.33, 0]
    add('PowerPack', (0, 1.01, -.213), (.32, .29, .135), joints_color, cube=True)
    add('ChassisShell', (0, 1.015, .015), (.37, .276, .229), shell)
    add('ReactorHousing', (0, 1.075, .220), (.217, .16, .06), steel)
    rod('Reactor', (0, 1.075, .258), (0, 1.075, .307), .105, beacon, .084)
    add('HipBlock', (0, .674, 0), (.236, .13, .151), joints_color, cube=True)
    add('Helmet', (0, 1.509, .015), (.308, .233, .256), shell, 'head')
    add('VisorFrame', (0, 1.523, .218), (.27, .133, .075), steel, 'head')
    add('Visor', (0, 1.524, .266), (.231, .092, .05), joints_color, 'head')
    add('VisorStrip', (0, 1.537, .309), (.179, .026, .016), beacon, 'head', cube=True)
    rod('Antenna', (.204, 1.642, -.124), (.269, 1.898, -.135), .026, steel, .017, 'head')
    add('AmberSignal', (.269, 1.894, -.135), (.046, .051, .046), 'ffb947', 'head')
    for i, side in enumerate((-1, 1)):
        x = side * .203
        leg_joint, arm = f'leg{i}', 'armL' if side < 0 else 'armR'
        joints[leg_joint] = [x, .666, 0]
        joints[arm] = [side*.361, 1.177, 0]
        rod('LegPiston', (x, .594, 0), (x, .202, 0), .086, steel, .08, leg_joint)
        add('KneeJoint', (x, .38, .024), (.123, .105, .105), joints_color, leg_joint)
        add('ShinShield', (x, .217, .07), (.109, .157, .093), shell, leg_joint)
        add('Tread', (x, .094, .085), (.128, .094, .207), joints_color, leg_joint, cube=True)
        add('FootHousing', (x, .136, .095), (.134, .117, .201), shell, leg_joint)
        add('ShoulderArmor', (side*.423, 1.15, .015), (.164, .171, .173), steel, arm)
        rod('ArmActuator', (side*.45, 1.07, 0), (side*.52, .836, .054),
            .095, joints_color, .104, arm)
        add('ForearmShell', (side*.52, .788, .075), (.14, .156, .151), shell, arm)
        add('Knuckles', (side*.52, .709, .172), (.10, .062, .066), steel, arm)
        add('StatusLight', (side*.247, .902, .195), (.046, .036, .024), 'ffb947')
        rod('HeadHinge', (side*.26, 1.52, .015), (side*.328, 1.52, .015),
            .09, steel, .075, 'head')


def camp_wolf():
    coat, mane, underside, dark = '627d98', '405672', 'becbd9', '253143'
    joints['head'], joints['tail'] = [0, 1.02, .37], [0, .879, -.57]
    add('TuckedFlank', (0, .777, -.22), (.248, .303, .472), coat)
    add('Shoulders', (0, .875, .24), (.326, .366, .389), mane)
    add('ChestBib', (0, .797, .435), (.256, .297, .217), underside)
    rod('NeckRuff', (0, .771, .26), (0, 1.125, .51), .294, mane, .237)
    add('Skull', (0, 1.129, .518), (.259, .27, .291), coat, 'head')
    add('LongMuzzle', (0, 1.008, .788), (.183, .126, .296), underside, 'head')
    add('Nose', (0, 1.029, 1.038), (.119, .079, .07), dark, 'head')
    add('Jaw', (0, .934, .827), (.15, .062, .213), dark, 'head')
    rod('TailBase', (0, .879, -.552), (.055, .703, -.975), .133, mane, .121, 'tail')
    rod('TailTip', (.055, .706, -.956), (.121, .499, -1.37), .135, underside, .016, 'tail')
    for side in (-1, 1):
        x = side*.177
        rod('Ear', (x, 1.267, .423), (side*.235, 1.575, .389), .121, mane, .007, 'head')
        rod('InnerEar', (x, 1.308, .493), (side*.23, 1.541, .411), .060, coat, .005, 'head')
        add('EyeMask', (side*.172, 1.175, .697), (.09, .084, .079), dark, 'head')
        add('Eye', (side*.182, 1.177, .744), (.055, .039, .044), 'f8ae43', 'head')
        add('Pupil', (side*.185, 1.178, .781), (.018, .030, .010), dark, 'head')
        rod('CheekTuft', (side*.139, 1.082, .63), (side*.355, 1.001, .397),
            .116, underside, .003, 'head')
        rod('Fang', (side*.118, .983, .921), (side*.126, .910, .933),
            .025, 'f3ebdb', .003, 'head')
    for i, (x, z) in enumerate(((-.223,.332),(.223,.332),(-.184,-.43),(.184,-.43))):
        key = f'leg{i}'
        joints[key] = [x, .762, z]
        hock = z + (.046 if i < 2 else -.109)
        add('UpperLeg', (x, .627, z), (.119, .235, .145 if i < 2 else .203), coat, key)
        rod('LowerLeg', (x, .50, hock), (x, .129, z), .09, mane, .062, key)
        add('Paw', (x, .073, z+.06), (.093, .073, .148), underside, key)


def camp_rabbit():
    fur, dark, crest, gem = '665282', '3d304e', 'bf9cca', 'ff71bc'
    joints['head'], joints['tail'] = [0, .68, .17], [0, .40, -.52]
    add('RoundBody', (0, .465, -.12), (.34, .403, .411), fur)
    add('Chest', (0, .532, .19), (.228, .273, .201), crest)
    add('Head', (0, .899, .235), (.292, .278, .258), fur, 'head')
    add('Muzzle', (0, .809, .432), (.178, .126, .115), crest, 'head')
    add('Nose', (0, .861, .526), (.054, .035, .032), dark, 'head')
    add('CottonTail', (0, .402, -.552), (.158, .155, .157), crest, 'tail')
    for i, side in enumerate((-1, 1)):
        x = side*.189
        shoulder = (side*.212, .59, .22)
        front, rear = f'leg{i}', f'leg{i+2}'
        joints[front] = shoulder
        joints[rear] = [side*.249, .42, -.24]
        rod('Foreleg', shoulder, (side*.22,.108,.352), .104, fur, .061, front)
        add('Forepaw', (side*.22,.075,.396), (.078,.075,.136), dark, front)
        add('Haunch', (side*.253,.33,-.24), (.198,.314,.281), fur, rear)
        add('HindPaw', (side*.257,.098,-.102), (.145,.098,.245), dark, rear)
        bend, tip = (side*.243, 1.457 if i==0 else 1.359, .094), (side*.342, 1.76 if i==0 else 1.67, -.004)
        rod('LongEar', (x, 1.067, .168), bend, .116, dark, .092, 'head')
        rod('EarTip', bend, tip, .097, dark, .009, 'head')
        rod('EarLining', (x, 1.13, .249), (side*.29, tip[1]-.09, .079),
            .058, crest, .008, 'head')
        add('EyeSocket', (side*.165, .929, .409), (.087, .088, .062), dark, 'head')
        add('Eye', (side*.169, .937, .451), (.056, .049, .032), gem, 'head')
        add('Pupil', (side*.165, .945, .477), (.018, .033, .011), dark, 'head')
        add('Incisor', (side*.036, .746, .517), (.027,.052,.021), 'f4e5ed', 'head', cube=True)
        rod('Brow', (side*.108, .99, .442), (side*.238, 1.035, .383), .037, dark, .026, 'head')
    for i in range(6):
        a = 0.7 + i*.48
        b = a + .48
        def point(angle):
            return (.061*math.cos(angle), 1.036+.061*math.sin(angle), .444)
        rod('Crescent', point(a), point(b), .014, 'ddd1f8', .012, 'head')


CAMP_SHAPES = {
    'camp_dwarf': camp_dwarf,
    'camp_robot': camp_robot,
    'camp_wolf': camp_wolf,
    'camp_rabbit': camp_rabbit,
}
