(()=>{
    const rail=moonRailway, mobility=stationMobility, terminal=grandTerminal, checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const station=name=>rail.stations.find(s=>s.name===name);
    const dry=p=>rail.railWaterAt(p.x,p.z)===null;
    const noTransfer=s=>!mobility.transfers.some(t=>t.name===s.name);
    const close=()=>document.querySelectorAll('.modal-overlay.active').forEach(m=>closeModal(m.id));
    function place(p){
        close();rail.leaveForRespawn();resetGameplayInput();
        playerGroup.position.copy(p);isGrounded=true;currentGroundY=p.y;playerLife.resetFall();
    }
    function walk(points){
        place(points[0]);let count=0;
        for(let i=1;i<points.length;i++){
            const a=points[i-1],b=points[i],segments=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.23);
            for(let n=1;n<=segments;n++){
                const target=a.clone().lerp(b,n/segments);
                for(let step=0;step<8;step++){
                    movePlayerWithCollisions(target.x-playerGroup.position.x,target.z-playerGroup.position.z);
                    updatePlayerVertical(.035);
                    if(Math.hypot(target.x-playerGroup.position.x,target.z-playerGroup.position.z)<.03)break;
                }
                if(Math.hypot(target.x-playerGroup.position.x,target.z-playerGroup.position.z)>.16||
                    Math.abs(target.y-playerGroup.position.y)>1.1)return {count,expected:target.toArray(),actual:playerGroup.position.toArray()};
                count++;
            }
        }
        return {count,complete:true};
    }
    check('No bridge or platform pier reaches a train envelope below it',rail.pillars.length>0&&rail.pillars.every(p=>{
        const half=p.userData.height/2;
        return !rail.intersectsTrack(p.position.x,p.position.z,p.position.y-half,p.position.y+half,.9*p.userData.width);
    }),rail.pillars.length);
    const foundations=colliders.filter(c=>c.name==='suspension-tower-foundation');
    check('Suspension footings leave the railway below clear',foundations.every(c=>!rail.intersectsTrack(c.x,c.z,c.minY,c.maxY,c.radius)),foundations.length);
    for(const [name,max,span] of [['Ga Viễn Du 4',12,320],['Ga Hồ Băng',9,550]]){
        const s=station(name),i=rail.stations.indexOf(s),back=rail.reversePlatforms[i];
        const gaps=[s.platform,s.returnPlatform].map(p=>p.y-rail.terrainHeight(p.x,p.z));
        const trackY=rail.pose(s.distance).position.y;
        check(name+' has two low level boarding platforms',gaps.every(g=>g>=-.12&&g<=.32)&&trackY<max,{gaps,trackY});
        check(name+' opens both ground entrances without lifts or overpass',s.access.direct&&back.access.direct&&noTransfer(s),[s.access.kind,back.access.kind]);
        for(const [p,lane,dist] of [[s.platform,rail.services[0],s.distance],[s.returnPlatform,rail.services[1],s.returnDistance]]){
            const samples=[-51,-34,-17,0,17,34,51].map(d=>rail.pose(dist+d,lane).position);
            check(name+' '+lane.id+' keeps the stopped consist level and above terrain',samples.every(q=>Math.abs(q.y-samples[3].y)<.02&&q.y>rail.terrainHeight(q.x,q.z)+.055&&dry(q)),samples.map(q=>q.y));
            const faults=[];
            for(let d=-span;d<=span;d+=2){
                const q=rail.pose(dist+d,lane).position,water=rail.railWaterAt(q.x,q.z);
                if(water!==null&&q.y<water+6.45)faults.push({d,water,point:q.toArray()});
            }
            check(name+' '+lane.id+' keeps river crossings above water',!faults.length,faults.slice(0,4));
        }
    }
    for(const name of infieldVillageNames){
        const s=station(name),i=rail.stations.indexOf(s),back=rail.reversePlatforms[i],local=s.model.worldToLocal(s.returnPlatform.clone());
        const distance=Math.hypot(back.access.entrance.x-s.returnPlatform.x,back.access.entrance.z-s.returnPlatform.z);
        check(name+' moves the return entrance onto the shared ridge',local.x>-17&&local.x<-6&&distance<39&&back.access.kind==='ground', {position:local.toArray(),kind:back.access.kind,distance});
        check(name+' has no overhead interchange',noTransfer(s));
        const crossing=mobility.crossings.find(c=>c.name===name);
        const result=crossing&&walk([crossing.from,crossing.to]);
        check(name+' can be crossed at walking level',result?.complete,result);
    }
    const west=station('Ga Làng Trăng Khuyết Tây');
    check('Trăng Khuyết Tây has no lift',!mobility.lifts.some(l=>l.name===west.name));
    const east=station('Ga Làng Thạch Nguyệt Đông Thượng');
    check('Thạch Nguyệt Đông Thượng has no overhead interchange',noTransfer(east));
    for(const [name,oldLength] of [['Làng Thạch Nguyệt Đông Thượng',149.02],['Làng Nguyệt Quế Đông',381.29]]){
        const v=westernHighlands.villages.find(v=>v.plan.name===name),route=v.foothillWalkingRoute,p=route.nodes.at(-1);
        const river=worldExpansion.nearest(p.x,p.z),offset=river?.distance-river?.width;
        check(name+' foothill path reaches the dry riverbank',offset>=4&&offset<=26&&dry(p),{point:p.toArray(),offset,length:route.length,oldLength});
        check(name+' uses a local approach from the station entrance',route.nodes[0].distanceTo(v.station.access.entrance)<25&&route.length<300,{length:route.length,start:route.nodes[0].toArray()});
        const course=route.steps.map(s=>new THREE.Vector3(s.x,s.top,s.z));
        const down=walk(course),up=walk([...course].reverse());
        check(name+' trail walks both ways',down.complete&&up.complete,{down,up});
    }
    const stairs=station('Ga Làng Nguyệt Quế Đông').access.waypoints;
    const stairsUp=walk(stairs),stairsDown=walk([...stairs].reverse());
    check('Nguyệt Quế Đông connects the shore trail and boarding platform in both directions',stairsUp.complete&&stairsDown.complete,{stairsUp,stairsDown});
    const fence=station('Ga Làng Sương Lam Đông');
    const fenceWalk=[-36,-24,14].map(z=>fence.model.localToWorld(new THREE.Vector3(33.8,0,z)));
    check('Sương Lam Đông river edge has a physical guardrail',Boolean(fence.riverFence)&&fenceWalk.every(p=>
        rail.blocked(p.x,p.z,Math.max(fence.slabTop,rail.terrainHeight(p.x,p.z)),.22)));
    const {dispatch}=terminal,reserve=terminal.reserves[0],key=()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'u',code:'KeyU',bubbles:true,cancelable:true})),modal=document.getElementById('modal-terminal-fleet');
    for(const [label,p] of [['outdoors',terminal.world(99,0,0)],['above the roof',terminal.world(0,60,0)],['below the hall',terminal.world(0,-5,0)]]){
        place(p);dispatch.refreshFleet();key();
        check('Dispatch is blocked '+label,!dispatch.canDispatch()&&!dispatch.openFleet()&&!dispatch.request(reserve)&&!modal.classList.contains('active')&&getComputedStyle(document.getElementById('terminal-fleet-button')).display==='none');
    }
    place(terminal.entrance);key();
    check('U opens dispatch inside the terminal',dispatch.canDispatch()&&modal.classList.contains('active'));
    check('Reserve commands still work inside the terminal',dispatch.request(reserve)&&dispatch.queue.includes(reserve));
    playerGroup.position.copy(terminal.world(0,60,0));dispatch.refreshFleet();
    check('Leaving the hall closes dispatch and preserves a queued departure',!modal.classList.contains('active')&&dispatch.queue.includes(reserve));
    close();
    gearSystem.grantIron();weaponSystem.grant();volcanicValley.grant();
    const grip=heroAnimationBindings.get(activeLimbs).model.userData.rightGrip;
    for(const [id,sword,equip,length] of [
        ['iron',gearSystem.ironModel,gearSystem.equipIron,.86],
        ['forest',weaponSystem.model,weaponSystem.equip,.94],
        ['lava',volcanicValley.heldSword,volcanicValley.setEquipped,1.02]
    ]){
        equip(true);heroMotion.syncWeapons();
        sword.updateWorldMatrix(true,true);
        const inverse=sword.matrixWorld.clone().invert(),bounds=new THREE.Box3();
        sword.traverse(mesh=>{
            if(!mesh.isMesh)return;
            mesh.geometry.computeBoundingBox();
            bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
        });
        const size=bounds.getSize(new THREE.Vector3());
        check(id+' has the longer blade and stays in the right hand',sword.parent===grip&&grip.parent===activeLimbs.rightHand&&Math.abs(size.y-length)<.04,size.toArray());
        equip(false);
    }
    heroMotion.syncWeapons();
    for(const [name,s] of [['vien-du-4',station('Ga Viễn Du 4')],['ho-bang',station('Ga Hồ Băng')],['trang-khuyet-tay',west],['suong-lam-dong',fence]]){
        place(s.platform);
        camera.position.copy(s.model.localToWorld(new THREE.Vector3(54,30,63)));
        camera.lookAt(s.platform);
        const previous=playerGroup.visible;playerGroup.visible=false;
        graphicsQuality.apply('balanced');graphicsQuality.update(1);realmScenery.update();
        renderer.render(scene,camera);views[name]=renderer.domElement.toDataURL();
        playerGroup.visible=previous;
    }
    return {checks,views,trailFailures:highlandTrails.failures};
})()
