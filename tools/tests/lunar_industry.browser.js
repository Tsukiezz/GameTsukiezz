(async()=>{
    const checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const move=target=>{playerGroup.position.copy(target);currentGroundY=target.y;isGrounded=true;};
    const close=id=>{if(document.getElementById(id).classList.contains('active'))closeModal(id);};
    const pressE=()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'e',code:'KeyE'}));
    const cave=undergroundNetwork,station=spaceSmelter,rover=lunarRover;
    const initialOre=JSON.parse(localStorage.getItem('tsuventure_deep_caves_v1')||'{}');
    check('Existing refined materials and engine count survive migration',
        initialOre.version!==2||cave.oreStock.diamond===initialOre.stock.diamond&&cave.oreStock.oil===(initialOre.stock.oil??0)&&
        Object.values(cave.rawStock).every(n=>n===0)&&santaGifts.engines===1);
    check('Industrial equipment and both benches are installed in headquarters',
        station.furnace.parent===technologyBase.group&&station.furnace.userData.source==='Blender'&&
        technologyBase.workstation.parent===technologyBase.group&&gearSystem.repairRoot.parent===technologyBase.group&&
        !technologyBase.group.children.some(o=>/^(Fabricator|Supply_|CentralBlueprintDesk)/.test(o.name)));
    check('Oil veins are present and registered as raw ore',cave.deposits.some(d=>d.item.kind==='oil')&&!!document.getElementById('cave-raw-oil'));
    function walkDescent(points){
        move(points[0]);
        jumpY=jumpVelocityY=0;
        for(let i=1;i<points.length;i++){
            const a=points[i-1],b=points[i],count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.18));
            for(let j=1;j<=count;j++){
                const x=THREE.MathUtils.lerp(a.x,b.x,j/count),z=THREE.MathUtils.lerp(a.z,b.z,j/count);
                movePlayerWithCollisions(x-playerGroup.position.x,z-playerGroup.position.z);
                if(Math.hypot(playerGroup.position.x-x,playerGroup.position.z-z)>.18)
                    return {i,target:[x,z],actual:playerGroup.position.toArray()};
            }
        }
        return null;
    }
    function outside(entrance){
        const p=entrance.walkPoints[0].clone();
        p.z+=1.1;
        p.y=worldSurface.height(p.x,p.z);
        return p;
    }
    const entrances=cave.entrances;
    const mouths=entrances.map(e=>walkDescent([outside(e),...e.walkPoints.slice(0,15)]));
    check('All mine mouths are open to the walking controller from outdoors',
        mouths.length>=15&&mouths.every(p=>p===null),mouths);
    const descents=entrances.map(e=>{
        const blocked=walkDescent([outside(e),...e.walkPoints]);
        return {index:e.index,blocked,reached:cave.inside()&&playerGroup.position.y<-105};
    });
    check('Every shaft can be walked from the surface into the deep mine without using a transfer',
        descents.every(e=>!e.blocked&&e.reached),descents.filter(e=>e.blocked||!e.reached));
    const oil=cave.deposits.find(d=>d.item.kind==='oil');
    const raw=cave.rawStock.oil,refined=cave.oreStock.oil;
    gearSystem.grantCommon(1);gearSystem.equipPick(true);
    move(oil.item.pos);
    cave.interact(oil.item);
    for(let i=0;i<90;i++)cave.update(.05);
    check('Mining oil supplies raw ore only',cave.rawStock.oil===raw+oil.item.quantity&&cave.oreStock.oil===refined);

    move(station.controller.pos);
    pressE();
    check('E opens the furnace from its physical console',station.modal.classList.contains('active'));
    camera.position.copy(station.furnace.position).add(new THREE.Vector3(16,9,29));
    camera.lookAt(station.furnace.position.clone().add(new THREE.Vector3(0,4,0)));
    renderer.render(scene,camera);
    views.smelter=renderer.domElement.toDataURL();
    cave.rawStock.diamond=3;
    monsterCamps.stock.goldCoin=3;
    const diamond=cave.oreStock.diamond;
    check('One coin deposits exactly 100 seconds',station.addFuel()&&station.fuel===100&&monsterCamps.stock.goldCoin===2);
    check('Smelter is the same scale as the two workbenches',Math.abs(station.furnace.scale.x-.37)<.001);
    check('Ore in the backpack is not available to the heater until loaded',
        !station.start('diamond',3)&&cave.rawStock.diamond===3&&station.hopper.diamond===0);
    const oreSelect=station.modal.querySelector('[data-ore]'),amount=station.modal.querySelector('[data-count]');
    oreSelect.value='diamond';oreSelect.dispatchEvent(new Event('change'));
    amount.value='3';amount.dispatchEvent(new Event('input'));
    station.modal.querySelector('[data-load]').click();
    check('The hopper transfers raw ore both ways',
        station.unload('diamond',1)&&station.hopper.diamond===2&&cave.rawStock.diamond===1);
    check('Batch reserves only the ore that was loaded',station.load('diamond',1)&&station.start('diamond',3)&&
        cave.rawStock.diamond===0&&station.hopper.diamond===0);
    station.tick(100);
    check('Insufficient fuel pauses partway without converting the last ore',station.fuel===0&&cave.oreStock.diamond===diamond+2&&station.job?.remaining===20);
    const engines=santaGifts.engines;
    check('Engines stack',santaGifts.addEngines(3)&&santaGifts.engines===engines+3);
    check('Noel threshold is exactly 5 percent',santaGifts.rareChance===.05&&
        santaGifts.rollLoot(()=>.049).some(x=>x.type==='engine')&&!santaGifts.rollLoot(()=>.05).some(x=>x.type==='engine'));
    check('Installing an engine consumes one and is permanent',station.installEngine()&&station.permanent&&santaGifts.engines===engines+2&&!station.installEngine());
    station.tick(20);
    check('The permanent furnace finishes the interrupted batch',!station.job&&cave.oreStock.diamond===diamond+3&&station.fuel===0);
    check('Starting then cancelling returns unrefined ore',station.load('oil',1)&&station.start('oil',1)&&station.cancel()&&cave.rawStock.oil===raw+oil.item.quantity);
    const oilRecipe=CAVE_REFINING.oil;
    const oilStarted=station.load('oil',2)&&station.start('oil',2);
    station.tick(oilRecipe.seconds-1);
    const oilNotFinished=cave.oreStock.oil===refined;
    station.tick(oilRecipe.seconds+1);
    check('Oil ore becomes kerosene after twenty seconds per unit',
        oilStarted&&oilNotFinished&&oilRecipe.seconds===20&&cave.oreStock.oil===refined+2&&
        cave.rawStock.oil===raw&&cave.rows.oil.querySelector('h3').textContent==='Dầu hỏa');
    close(station.modal.id);
    check('The station rejects actions away from the console',!station.addFuel()&&!station.start('oil',1)&&!station.load('oil',1));

    move(technologyBase.bench.pos);
    pressE();
    const canRecipe=workshopUI.catalog.find(r=>r.id==='keroseneCan');
    workshopUI.list.querySelector('[data-recipe="keroseneCan"]').click();
    const canCraft=canRecipe.card.querySelector('button');
    cave.oreStock.oil+=8;workshopUI.render();
    canCraft.click();canCraft.click();
    check('The workbench makes one can for five units of kerosene',
        workshopUI.selected==='keroseneCan'&&canRecipe.cost.oil===5&&rover.fuelCans===2&&cave.oreStock.oil===refined);
    cave.oreStock.oil=0;
    cave.rawStock.oil=1;
    check('Raw oil cannot craft a can and a packed vehicle cannot be refueled',!rover.craftFuelCan()&&!rover.refuel());
    workshopUI.select(workshopUI.catalog.find(r=>r.id==='lunarRover'));
    const diamonds=cave.oreStock.diamond;
    monsterCamps.stock.iron=1000;
    cave.rawStock.diamond=50;
    check('Raw diamonds do not pay for the rover',diamonds>=50||!rover.craft());
    cave.oreStock.diamond=50;
    check('Rover consumes the exact stated recipe',rover.craft()&&rover.owned&&cave.oreStock.diamond===0&&
        cave.rawStock.diamond===50&&monsterCamps.stock.iron===0&&santaGifts.engines===engines+1&&!rover.craft());
    close(riverBoat.modal.id);

    let placed=false;
    for(const x of [-12,12,-23,23]){
        move(technologyBase.center.clone().add(new THREE.Vector3(x,0,17)));
        playerGroup.rotation.y=0;
        openModal('modal-backpack');
        inventoryWorkspace.select(rover.row);
        rover.row.querySelector('button').click();
        placed=rover.deployed;
        close('modal-backpack');
        if(placed)break;
    }
    check('The two-seat rover deploys from the inventory on dry land',placed&&rover.rover.visible&&rover.rover.userData.source==='Blender');
    if(placed){
        move(rover.boarding.pos);
        pressE();
        const boarded=rover.aboard;
        const before=rover.rover.position.clone();
        keys.forward=true;
        rover.drive(.05);
        check('An empty rover stops without consuming cans automatically',
            boarded&&rover.rangeMeters===0&&rover.rover.position.equals(before)&&rover.fuelCans===2);
        rover.rover.updateMatrixWorld(true);
        check('The driver and the steering column are on the cockpit left',
            rover.rover.worldToLocal(playerGroup.position.clone()).x>.40&&rover.steeringWheel.position.x>.40);
        if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
        explorationUpdate.updateCamera();
        const beforeGrip=rover.steeringGrip(0);
        keys.left=true;
        rover.drive(.1);
        keys.left=false;
        explorationUpdate.updateCamera();
        renderer.render(scene,camera);
        heroMotion.firstPerson(.05);
        const gloves=heroMotion.viewScene.children.slice(0,2);
        check('First-person camera uses the driver seat and both articulated gloves follow steering',
            camera.position.distanceTo(rover.driverEye())<.001&&Math.abs(rover.steeringWheel.rotation.z)>.15&&
            beforeGrip.distanceTo(rover.steeringGrip(0))>.03&&gloves.every((arm,i)=>{
                const wrist=arm.userData.wrist;
                return wrist.getObjectByName('GloveThumb')&&wrist.localToWorld(new THREE.Vector3(0,-.108,.081))
                    .distanceTo(camera.worldToLocal(rover.steeringGrip(i)))<.001;
            }));
        views.cockpit=renderer.domElement.toDataURL();
        if(explorationUpdate.firstPerson)explorationUpdate.toggleView();
        for(let i=0;i<50;i++)rover.drive(.05);
        const refuelButton=document.querySelector('.lunar-rover-hud [data-refuel]');
        refuelButton.focus();
        refuelButton.click();
        check('One can gives exactly 500,000 meters of range',rover.rangeMeters===500000&&rover.fuelCans===1);
        check('Refueling restores keyboard control while the button still has cans available',
            !refuelButton.disabled&&document.activeElement===renderer.domElement);
        let driven=0;
        for(let i=0;i<10;i++){
            const previous=rover.rover.position.clone();
            rover.drive(.05);
            driven+=rover.rover.position.clone().sub(previous).setY(0).length();
        }
        keys.forward=false;
        check('Boarded rover moves with WASD and carries the player',boarded&&rover.aboard&&rover.rover.position.distanceTo(before)>1&&playerGroup.position.distanceTo(rover.rover.position)<1.5);
        check('A moving rover cannot be folded',!rover.pack()&&rover.aboard);
        check('Fuel is charged only for the planar distance actually traveled',
            Math.abs((500000-rover.rangeMeters)-driven)<1e-6);
        const snapshot=JSON.parse(tsuventureDesktop.snapshot().tsuventure_deep_caves_v1);
        check('Saving while driving includes the most recent fuel consumption',snapshot.industry.rangeMeters===rover.rangeMeters);

        // Exercise the last fraction of a meter without driving 500 km in a test.
        cave.industryState.rangeMeters=.05;
        const nearEmpty=rover.rover.position.clone();
        keys.forward=true;
        rover.drive(.05);
        rover.drive(.05);
        keys.forward=false;
        check('The final movement is clipped at exactly zero fuel',
            rover.rangeMeters===0&&Math.abs(rover.rover.position.clone().sub(nearEmpty).setY(0).length()-.05)<1e-7);
        pressE();
        check('E exits onto dry ground',!rover.aboard&&!riverBoat.waterAt(playerGroup.position.x,playerGroup.position.z));
        openModal('modal-backpack');
        inventoryWorkspace.select(rover.canRow);
        rover.canRow.querySelector('button').click();
        check('A parked nearby rover can be refueled from the backpack',
            rover.rangeMeters===500000&&rover.fuelCans===0);
        close('modal-backpack');
        move(rover.boarding.pos);
        const packFuel=rover.rangeMeters;
        const packButton=document.querySelector('.lunar-rover-hud [data-pack]');
        rover.board();
        packButton.click();
        check('Stopped rover folds into the backpack without losing ownership or fuel',
            !rover.deployed&&!rover.aboard&&!rover.rover.visible&&rover.owned&&rover.rangeMeters===packFuel);
        if(rover.deployed)rover.packForTravel();
    }
    const bridges=realmTransitUpdate.bridges;
    check('Expansion river bridges have widened decks and matching guard rails',bridges.length>0&&bridges.every(b=>b.width===7.6&&b.details.width===7.6));
    check('Thermal river bridge meshes and support use the widened dimensions',
        riverRealm.activeBridges.length>0&&riverRealm.activeBridges.every(bridge=>{
            const source=riverRealm.data.bridges.find(b=>b.id===bridge.id);
            const edge=bridge.width/2-.1;
            return Math.abs(bridge.width/source.width-1.32)<1e-6&&
                riverRealm.support(bridge.x-bridge.nz*edge,bridge.z+bridge.nx*edge,bridge.top)===bridge.top;
        }));
    const thermalDecks=riverRealm.activeBridges.filter(bridge=>{
        const heading=Math.atan2(bridge.nx,bridge.nz);
        return [-.65,0,.65].every(fraction=>{
            const d=fraction*bridge.half;
            return rover.survey(bridge.x+bridge.nx*d,bridge.z+bridge.nz*d,heading,bridge.top);
        });
    });
    check('Rover clearance verified on the wooden bridge decks',thermalDecks.length>0,
        {clear:thermalDecks.length,total:riverRealm.activeBridges.length});
    const blockedSamples=[];
    const driveable=bridges.filter(bridge=>{
        const a=bridge.rows[0].p,b=bridge.rows.at(-1).p;
        const yaw=Math.atan2(b.x-a.x,b.z-a.z);
        const blocked=bridge.rows.slice(2,-2).find(({p})=>!rover.survey(p.x,p.z,yaw,p.y));
        if(blocked)blockedSamples.push({center:bridge.center.toArray(),point:blocked.p.toArray()});
        return !blocked;
    });
    check('Rover fits along complete widened bridge spans',driveable.length===bridges.length&&bridges.length>0,
        {driveable:driveable.length,total:bridges.length,blockedSamples});
    let crossed=false;
    for(const bridge of driveable.slice(0,8)){
        const a=bridge.rows[2].p,b=bridge.rows.at(-3).p;
        const direction=b.clone().sub(a).setY(0).normalize();
        const yaw=Math.atan2(direction.x,direction.z);
        move(a.clone().addScaledVector(direction,-2));
        playerGroup.rotation.y=yaw;
        if(rover.place()){
            move(rover.boarding.pos);
            if(rover.board()){
                const distance=b.clone().sub(rover.rover.position).dot(direction);
                keys.forward=keys.shift=true;
                for(let t=0;t<(distance/18+4)/.05;t++){
                    rover.drive(.05);
                    const pos=rover.rover.position;
                    if(!views.rover&&b.clone().sub(pos).dot(direction)<distance*.5){
                        camera.position.set(pos.x+direction.x*5+direction.z*3.3,pos.y+3.3,pos.z+direction.z*5-direction.x*3.3);
                        camera.lookAt(pos.x,pos.y+.75,pos.z);
                        renderer.render(scene,camera);
                        views.rover=renderer.domElement.toDataURL();
                    }
                }
                keys.forward=keys.shift=false;
                crossed=b.clone().sub(rover.rover.position).dot(direction)<2;
            }
            rover.packForTravel();
        }
        if(crossed)break;
    }
    check('The rover drives across a river bridge under its own power',crossed);
    check('Blender fauna includes the revised animals and articulated cave bat',
        ['elephant','penguin','polar_bear','fish_3','river_crab','cave_bat'].every(id=>creatureArt.create(id)?.root.userData.blenderCreature===id)&&
        cave.bats.every(bat=>bat.root.userData.blenderCreature==='cave_bat'&&bat.rig.wing_L&&bat.rig.wing_R));

    gearSystem.grantIron();
    gearSystem.equipIron(true);
    if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
    explorationUpdate.updateCamera();
    renderer.render(scene,camera);
    for(let i=0;i<16;i++)heroMotion.firstPerson(.05);
    const sword=heroMotion.viewScene.children[1].userData.wrist.children.find(o=>o.name===gearSystem.ironModel.name);
    function visibleVertices(mesh){
        let visible=0,total=0;
        mesh?.traverse(o=>{
            if(!o.isMesh)return;
            const position=o.geometry.getAttribute('position'),p=new THREE.Vector3();
            for(let i=0;i<position.count;i++){
                o.localToWorld(p.fromBufferAttribute(position,i)).project(heroMotion.viewCamera);
                total++;
                if(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1)visible++;
            }
        });
        return {visible,total};
    }
    const swordVisibility=visibleVertices(sword);
    check('The right hand presents the entire sword in first person',
        swordVisibility.total>100&&swordVisibility.visible/swordVisibility.total>.96,swordVisibility);
    check('First-person sleeves extend out of the bottom of the frame and stay attached to the wrists',
        heroMotion.viewScene.children.slice(0,2).every(arm=>{
            const sleeve=arm.userData.sleeve,wrist=arm.userData.wrist;
            const base=sleeve.localToWorld(new THREE.Vector3(0,.5,0)).project(heroMotion.viewCamera);
            return base.y< -1&&sleeve.localToWorld(new THREE.Vector3(0,-.5,0))
                .distanceTo(wrist.localToWorld(new THREE.Vector3(0,-.012,0)))<.001;
        }));
    views.firstPersonSword=renderer.domElement.toDataURL();
    gearSystem.equipIron(false);
    if(explorationUpdate.firstPerson)explorationUpdate.toggleView();
    const before=gearSystem.durability.ironSword;
    check('Equipment loses half the prior wear',gearSystem.wear('ironSword',10)&&gearSystem.durability.ironSword===before-5);
    const saved=JSON.parse(localStorage.getItem('tsuventure_deep_caves_v1'));
    check('The raw and refined stocks, engine upgrade, rover ownership and fuel are saved',saved.version===3&&
        saved.industry.permanent&&saved.industry.owned&&saved.rawStock.diamond===50&&saved.stock.diamond===0&&
        saved.industry.fuelCans===0&&saved.industry.rangeMeters>0&&saved.industry.rangeMeters<500000);

    const strait=worldExpansion.segments.filter(s=>s.kind==='strait');
    const straitLength=strait.reduce((sum,s)=>sum+s.a.distanceTo(s.b),0);
    check('The enlarged strait has meanders, a wider bed and water at both sea mouths',
        straitLength>4100&&Math.min(...strait.map(s=>s.width))>=181&&
        strait.every(s=>whiteSea.straitAt(s.a.x,s.a.z))&&
        whiteSea.straitAt(strait.at(-1).b.x,strait.at(-1).b.z),
        {length:straitLength,width:[2*strait[0].width,2*strait.at(-1).width]});
    check('The northeast island has a broad dry interior and the pyramid stays on dry land',
        [3200,3500,3800,4100,4350].every(x=>[-4150,-3900,-3600,-3260].every(z=>
            !riverBoat.waterAt(x,z)))&&!riverBoat.waterAt(...whiteSea.desertCenter.toArray()));
    check('New inland tributaries join the strait without a dry seam',
        whiteSea.straitFeeders.length===2&&whiteSea.straitFeeders.every(path=>path.every(([x,z])=>riverBoat.waterAt(x,z))));
    const railCrossings=[moonRailway.coastal.forwardPoints,moonRailway.coastal.returnPoints].map(points=>
        points.filter(p=>whiteSea.straitAt(p.x,p.z)));
    const railObstructions=railCrossings.flat().filter(p=>p.y<whiteSea.waterY+10.99||!moonRailway.isBridge(p));
    check('Both active rail directions clear the enlarged strait and retain coastal stations',
        railCrossings.every(points=>points.length>50)&&railObstructions.length===0&&
        ['Ga Eo Biển Tsukiezz','Ga Kim Tự Tháp','Ga Bán Đảo Trắng'].every(name=>moonRailway.coastal.stations.includes(name)),
        {wetSamples:railCrossings.map(points=>points.length),stations:moonRailway.coastal.stations,
            obstructions:railObstructions.slice(0,10).map(p=>[...p.toArray(),p.terrainMode])});
    const crossing=realmTransitUpdate.straitBridge;
    check('A separate road suspension bridge spans the strait with dry ends and a navigable channel',
        crossing?.details.suspension&&crossing.rows.length>165&&
        !riverBoat.waterAt(crossing.rows[0].p.x,crossing.rows[0].p.z)&&!riverBoat.waterAt(crossing.rows.at(-1).p.x,crossing.rows.at(-1).p.z)&&
        crossing.rows.some(({p})=>whiteSea.straitAt(p.x,p.z)&&p.y>=whiteSea.waterY+12.49),
        crossing&&{center:crossing.center.toArray(),samples:crossing.rows.length});
    let straitDriven=false,straitDriveDetail=null;
    if(crossing){
        const a=crossing.rows[2].p,b=crossing.rows.at(-3).p;
        const direction=b.clone().sub(a).setY(0).normalize();
        move(a.clone().addScaledVector(direction,-2));
        playerGroup.rotation.y=Math.atan2(direction.x,direction.z);
        const placedOnApproach=rover.place();
        straitDriveDetail={placedOnApproach};
        if(placedOnApproach){
            move(rover.boarding.pos);
            straitDriveDetail.boarded=rover.board();
            if(straitDriveDetail.boarded){
                const distance=b.clone().sub(rover.rover.position).dot(direction);
                keys.forward=keys.shift=true;
                for(let t=0;t<(distance/18+4)/.05;t++)rover.drive(.05);
                keys.forward=keys.shift=false;
                straitDriveDetail.remaining=b.clone().sub(rover.rover.position).dot(direction);
                straitDriven=straitDriveDetail.remaining<2;
            }
            rover.packForTravel();
        }
    }
    check('The rover drives across the new strait bridge from bank to bank',straitDriven,straitDriveDetail);

    const pressM=()=>renderer.domElement.dispatchEvent(new KeyboardEvent('keydown',{key:'m',code:'KeyM',bubbles:true,cancelable:true}));
    pressM();
    check('M shows building footprints and the new palace on the atlas',
        worldAtlas.atlas.classList.contains('active')&&['ice_palace','moonveil_palace','snow_factory','desert_pyramid','void_district']
            .every(id=>worldAtlas.visibleBuildings.some(site=>site.id===id)),
        {open:worldAtlas.atlas.classList.contains('active'),visible:worldAtlas.visibleBuildings.map(site=>site.id)});
    const toggle=worldAtlas.atlas.querySelector('[data-buildings]');
    toggle.click();const hidden=worldAtlas.visibleBuildings.length===0;toggle.click();
    check('The building layer can be hidden and restored',hidden&&worldAtlas.visibleBuildings.length>0);
    views.atlas=worldAtlas.canvas.toDataURL();
    pressM();
    check('M closes the atlas with a single keypress',!worldAtlas.atlas.classList.contains('active'));

    icePalace.travel();
    const palace=icePalace.center;
    check('The destination opens on the dry snowy forecourt with a Blender palace',
        icePalace.group.userData.source==='Blender'&&worldExpansion.snowAt(palace.x,palace.z)>.98&&
        !riverBoat.waterAt(playerGroup.position.x,playerGroup.position.z)&&playerGroup.position.z>palace.z+55,
        {center:palace.toArray()});
    camera.position.copy(palace).add(new THREE.Vector3(18,48,145));
    camera.lookAt(palace.clone().add(new THREE.Vector3(0,28,16)));
    renderer.render(scene,camera);
    views.palace=renderer.domElement.toDataURL();
    move(palace.clone().add(new THREE.Vector3(0,.25,56)));
    for(let i=0;i<660;i++){movePlayerWithCollisions(0,-.145);updatePlayerVertical(1/60);}
    check('Player can walk up the stairs and through both palace arches',
        playerGroup.position.z<palace.z-34&&Math.abs(playerGroup.position.y-palace.y-4)<.12,
        {end:playerGroup.position.toArray()});
    check('Palace roof and side walls block traversal',
        icePalace.ceiling(palace.x,palace.z, palace.y+15,palace.y+33)<palace.y+28.5&&
        checkCollision(palace.x+31,palace.z,palace.y+4,.25));
    const reachedRooms=icePalace.rooms.map(room=>{
        const start=palace.clone().add(new THREE.Vector3(0,4,-12));
        move(start);
        for(let i=0;i<Math.ceil(Math.abs(room.x)/.12);i++)movePlayerWithCollisions(Math.sign(room.x)*.12,0);
        for(let i=0;i<Math.ceil(Math.abs(room.z+12)/.12);i++)movePlayerWithCollisions(0,Math.sign(room.z+12)*.12);
        return {name:room.name,entered:playerGroup.position.distanceTo(
            palace.clone().add(new THREE.Vector3(room.x,4,room.z)))<.5};
    });
    check('Both palace wings have eight furnished rooms accessible on foot',
        reachedRooms.length===8&&reachedRooms.every(room=>room.entered),reachedRooms);
    check('The palace is served by two paired stations and an active line around its north, west and south',
        ['Ga Cung Điện Băng','Ga Vườn Băng'].every(name=>moonRailway.coastal.stations.includes(name))&&
        [moonRailway.coastal.forwardPoints,moonRailway.coastal.returnPoints].every(points=>
            points.filter(p=>Math.abs(p.x-palace.x)<540&&Math.abs(p.z-palace.z)<350).length>850));
    const {star}=icePalace.relics;
    move(star.item.pos);pressE();
    check('Only the Crystal Star is collectible and the legacy Crystal Heart is removed from saves and inventory',
        star.owned&&star.item.collected&&!icePalace.relics.heart&&!document.getElementById('ice-palace-heart')&&
        !JSON.parse(localStorage.getItem('tsuventure_ice_palace_v1')).heart&&
        !icePalace.grant('heart')&&!interactables.some(i=>i.id==='temple_crystal_wings'));

    move(technologyBase.bench.pos);pressE();
    workshopUI.list.querySelector('[data-recipe="crystalWings"]').click();
    const wingsButton=workshopUI.detail.querySelector('article button');
    cave.oreStock.diamond=499;cave.rawStock.diamond=600;workshopUI.render();
    check('Raw diamonds cannot pay the wings recipe',wingsButton.disabled&&!crystalWings.owned&&star.owned);
    cave.oreStock.diamond=500;workshopUI.render();wingsButton.click();
    check('Wings use exactly one Crystal Star and 500 refined diamonds',
        crystalWings.owned&&!star.owned&&star.claimed&&cave.oreStock.diamond===0&&cave.rawStock.diamond===600);
    close(riverBoat.modal.id);
    check('Rover and palace treasure cards are rare in the backpack',
        [rover.row,star.row].every(row=>itemRarity.isRare(row)&&row.dataset.rarity==='rare'));
    const arenaLevel=romanArena.tournament.completed;
    check('Updated gift code grants actual rare, material and gear inventories without skipping arena levels',
        giftCode.redeem('Tsukiezz')&&giftCode.claimed&&!giftCode.redeem('Tsukiezz')&&
        rover.owned&&rover.fuelCans===9999&&star.owned&&crystalWings.owned&&
        gearSystem.pickOwned&&voidDistrict.count===9&&romanArena.tournament.rows.every(row=>row.dataset.owned==='true')&&
        romanArena.tournament.completed===arenaLevel&&cave.oreStock.diamond===9999&&santaGifts.engines>=9999);
    if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
    const baseSkin=activeHeroType;
    const gloveMaterials=new Set();
    for(const skin of Object.keys(HERO_COLLECTION.models).slice(0,5)){
        selectHero(skin);
        explorationUpdate.updateCamera();
        heroMotion.firstPerson(.05);
        gloveMaterials.add(heroMotion.viewScene.children[1].userData.wrist.getObjectByName('GlovePalm').material);
    }
    selectHero(baseSkin);
    check('Each of the five skins gives the articulated first-person gloves its own material',gloveMaterials.size===5);
    const rareSwordVisibility=[];
    for(const [equip,model] of [[weaponSystem.equip,weaponSystem.model],[volcanicValley.setEquipped,volcanicValley.heldSword]]){
        equip(true);
        for(let i=0;i<12;i++)heroMotion.firstPerson(.05);
        const held=heroMotion.viewScene.children[1].userData.wrist.children.find(o=>o.name===model.name);
        rareSwordVisibility.push({name:model.name,...visibleVertices(held)});
        equip(false);
    }
    check('The Deep Forest and Lava swords also fit in first-person view',
        rareSwordVisibility.every(sword=>sword.total>100&&sword.visible/sword.total>.96),rareSwordVisibility);
    if(explorationUpdate.firstPerson)explorationUpdate.toggleView();
    move(station.controller.pos);pressE();
    check('A separately loaded hopper is saved without starting a batch',station.load('oil',1)&&!station.job&&station.hopper.oil===1);
    close(station.modal.id);
    const finalRange=rover.rangeMeters;
    return {checks,views,restartProbe:`(()=>{
        const save=JSON.parse(localStorage.getItem('tsuventure_deep_caves_v1')||'{}');
        const rewards=JSON.parse(localStorage.getItem('tsuventure_ice_palace_v1')||'{}');
        return save.version===3&&save.industry.permanent&&save.industry.owned&&
            save.rawStock.oil===9998&&save.stock.diamond===9999&&save.industry.hopper.oil===1&&
            rewards.star.owned&&!rewards.heart&&save.industry.fuelCans===9999&&
            save.industry.rangeMeters===${finalRange};
    })()`};
})()
