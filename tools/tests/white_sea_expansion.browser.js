(async()=>{
    const checks=[],views={},R=moonRailway,W=whiteSea,C=undergroundNetwork,G=gearSystem;
    const check=(name,ok,detail)=>{checks.push({name,ok:Boolean(ok),detail});console.log((ok?'PASS ':'FAIL ')+name);};
    const place=p=>{playerGroup.position.copy(p);};
    const original=playerGroup.position.clone();
    const v=(x,y,z)=>new THREE.Vector3(x,y,z);
    const sample=(a,b,t)=>[THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t)];

    try {
        check('World area doubled around the intact inland extent',Math.abs((W.size/worldExpansion.size)**2-2)<.001,W.size);
        const sides=[[4700,0],[-4700,0],[0,4700],[0,-4700]];
        check('All four borders have navigable white sea',sides.every(([x,z])=>W.waterAt(x,z)?.kind==='white-sea'&&riverBoat.canSail(x,z,0)));
        const shore=W.coast(4752,0),depth=dx=>W.waterY-W.height(shore+dx,0);
        const deepOffset=Math.min(270,W.half-shore-15);
        check('Ocean bottom slopes away from shore and does not activate caves',depth(35)>0&&depth(100)>depth(35)&&depth(deepOffset)>depth(100)&&!C.inside(v(4715,-110,0)),[depth(35),depth(100),depth(deepOffset)]);
        const strait=W.strait.slice(1,-1);
        check('Strait is connected navigable water',strait.every(([x,z])=>W.waterAt(x,z)?.kind==='strait'&&riverBoat.canSail(x,z,0)));
        const mouths=W.outlets.map(path=>sample(path.at(-2),path.at(-1),.93));
        check('At least twelve former rivers open onto the sea',mouths.length>=12&&mouths.every(([x,z])=>riverBoat.canSail(x,z,0)),mouths.length);
        const channelTests=worldExpansion.segments.filter((s,i)=>s.kind==='estuary'&&i%6===0)
            .map(s=>s.a.clone().lerp(s.b,.5)).filter(p=>Math.abs(p.x)<W.half-25&&Math.abs(p.z)<W.half-25);
        const dryChannels=channelTests.filter(p=>playerSurvival.surfaceAt(p.x,p.z)===null);
        check('Estuary channels remain continuous across the old map seam',dryChannels.length<=channelTests.length*.015,{samples:channelTests.length,dry:dryChannels.slice(0,6).map(p=>p.toArray())});
        const desert=desertRealm.center;
        check('Pyramid moved to dry northeastern desert',desert.x>W.inner&&desert.z< -W.inner&&W.desertWeight(desert.x,desert.z)>.9&&[-95,0,95].every(x=>[-95,0,95].every(z=>W.waterAt(desert.x+x,desert.z+z)===null)),desert.toArray());

        const coastal=R.coastal,coastalStops=R.stations.filter(s=>coastal.stations.includes(s.name));
        check('The doubled loop has seventeen paired stops including Pyramid and Strait',coastalStops.length===17&&['Ga Kim Tự Tháp','Ga Eo Biển Tsukiezz'].every(name=>coastal.stations.includes(name))&&coastalStops.every(s=>Number.isFinite(s.returnDistance)&&s.stopDistances.length),coastal.stations);
        check('All six trains use the new paired loop and stop in the new stations',R.trains.length===6&&R.trains.every(t=>coastalStops.every(s=>t.stops.some(stop=>R.stations[stop.station]===s))));
        const track=coastal.forwardPoints.concat(coastal.returnPoints),wet=track.filter(p=>W.waterAt(p.x,p.z));
        const underwater=wet.filter(p=>p.y<W.waterY+6.65);
        const crossed=wet.filter(p=>W.waterAt(p.x,p.z).kind==='strait');
        check('Both rails stay above river and strait water',wet.length>300&&underwater.length===0&&new Set(crossed.map(p=>p.lineId)).size===2&&crossed.every(p=>p.y>=W.waterY+9.45),{wet:wet.length,low:underwater.slice(0,6).map(p=>p.toArray()),strait:crossed.length});
        check('Blender-style suspension details are attached to the strait spans',R.mountainBridges.spans.filter(s=>s.kind==='strait').length>=2);
        const edges=[coastal.forwardPoints,coastal.returnPoints].flatMap(pts=>pts.slice(1).map((b,i)=>{const a=pts[i],d=Math.hypot(a.x-b.x,a.z-b.z);return [d,Math.abs(b.y-a.y)/Math.max(.01,d),b.toArray()];}));
        const steep=edges.filter(([length,grade])=>length>3.4||grade>.39);
        check('Coastal alignment has continuous leads and no abrupt jumps',steep.length===0,steep.slice(0,8));
        const requested=['Ga Bán Đảo Trắng','Ga Kim Tự Tháp','Ga Eo Biển Tsukiezz','Ga Cồn Cát',
            'Ga Bờ Bắc','Ga Vịnh Đá','Ga Vách Trăng','Ga Bến Pha Lê','Ga Bờ Băng','Ga Bãi Sao Đông','Ga Bờ Đông'];
        const stationAudit=requested.map(name=>{
            const i=R.stations.findIndex(s=>s.name===name),s=R.stations[i],r=R.reversePlatforms[i];
            if(!s||!r)return {name,missing:true};
            const entrances=[s.access,r.access];
            const inspect=(root,x,top)=>[16,24,-16,-24].map(z=>{
                const p=root.localToWorld(v(x,0,z)),ground=R.terrainHeight(p.x,p.z);
                return {gap:top-ground,wet:R.railWaterAt(p.x,p.z)!==null,blocked:checkCollision(p.x,p.z,ground,.25)};
            });
            const edges=[...inspect(s.model,34.3,s.slabTop),...inspect(r.root,13.6,s.returnPlatform.y)];
            const clear=edges.every(e=>Math.abs(e.gap)<MAX_STEP_HEIGHT&&!e.wet&&!e.blocked);
            const direct=s.grounded&&entrances.every(a=>a.direct&&a.root.children.length===0&&!a.solids.length);
            const transfer=stationMobility.transfers.some(t=>t.name===name)||stationMobility.lifts.some(l=>l.name===name);
            return {name,direct,clear,transfer,edges:edges.map(e=>[+e.gap.toFixed(3),e.wet,e.blocked])};
        });
        check('All eleven requested stops have dry ground-level entries from both sides',stationAudit.every(s=>s.direct&&s.clear&&!s.transfer),stationAudit);
        check('Pyramid station retains its stop without a separate path mesh',desertRealm.station?.name==='Ga Kim Tự Tháp'&&!desertRealm.group.getObjectByName('PyramidStationWalkingPath'));
        const smooth=THREE.MathUtils.smoothstep;
        let beforeSand=0,afterSand=0;
        for(let x=1700;x<W.half;x+=40)for(let z=-W.half;z<-1550;z+=40){
            if(Math.max(x,-z)>W.coast(x,z))continue;
            beforeSand+=Number(smooth(x,3190,3480)*(1-smooth(z,-3360,-3020))>.35);
            afterSand+=Number(W.desertWeight(x,z)>.35);
        }
        check('Desert covers about three times its former area, with Pyramid in the core',afterSand/beforeSand>2.85&&afterSand/beforeSand<3.2&&Math.hypot(desert.x-W.desertCenter.x,desert.z-W.desertCenter.y)<1,afterSand/beforeSand);
        check('Desert edges use a graduated sand mask on both terrain meshes',
            lunarSurfaceFinish.sources.includes(W.terrain)&&lunarSurfaceFinish.sources.includes(worldExpansion.terrain)&&
            [W.terrain,worldExpansion.terrain].every(m=>m.geometry.attributes.biomeSand.array.some(weight=>weight>.1&&weight<.9)));
        const winter=[worldExpansion.terrain,W.terrain].every(mesh=>{
            const {position,biomeSnow}=mesh.geometry.attributes;
            for(let i=0;i<position.count;i++)if(position.getZ(i)>=1750&&biomeSnow.getX(i)<.999)return false;
            return true;
        });
        check('Southern terrain is icy from the western coast to the eastern coast',winter);
        const atlasTexture=worldAtlas.relief,atlasPixels=atlasTexture.getContext('2d');
        const straitPalette=W.strait.slice(1,-1).map(([x,z])=>{
            const n=atlasTexture.width,step=W.size/n,col=Math.floor((x+W.half)/step),row=Math.floor((z+W.half)/step);
            const wx=(col+.5)*step-W.half,wz=(row+.5)*step-W.half;
            const depth=smooth(playerSurvival.surfaceAt(wx,wz)-worldSurface.height(wx,wz),0,95);
            const expected=[120-83*depth,184-103*depth,196-69*depth],actual=[...atlasPixels.getImageData(col,row,1,1).data].slice(0,3);
            return {expected,actual};
        });
        check('Atlas shades the strait with the same depth palette as the rivers',straitPalette.every(p=>p.actual.every((c,i)=>Math.abs(c-p.expected[i])<=2)),straitPalette);

        const joins=C.entrances.map(e=>{
            const connected=e.walkSegments.slice(e.connectorStart).filter(s=>s?.network);
            return {count:connected.length,blocked:connected.filter(s=>{const p=s.a.clone().lerp(s.b,.5);return C.blocked(p.x,p.z,p.y,.25);}).length};
        });
        check('Every mine joins the actual walkable mesh',joins.length===15&&joins.every(e=>e.count>5&&!e.blocked),joins);
        check('Every underground torch has a wall bracket, arm and flame',C.torchSites.length>10&&C.torchSites.every(t=>t.fixture.name==='WallMountedMineTorch'&&t.fixture.position.equals(t.anchor)&&t.fixture.children.length===4&&t.distanceTo(t.anchor)>.6));
        check('Twenty-five sparse veins are active across five raw materials',C.deposits.length===25&&C.oreSites.length>C.deposits.length*3&&new Set(C.deposits.map(d=>d.item.kind)).size===5,{active:C.deposits.length,sites:C.oreSites.length});

        const stock=monsterCamps.stock;
        stock.iron=300;
        riverBoat.addWood(20);
        place(technologyBase.bench.pos);
        riverBoat.interact(technologyBase.bench);
        const boats=riverBoat.count;
        check('Two ordinary boats can be crafted from the bench',riverBoat.craft()&&riverBoat.craft()&&riverBoat.count===boats+2);
        check('Two iron armors and two iron picks can be crafted',technologyCraft.craft('iron')&&technologyCraft.craft('iron')&&G.craftWeapon('pickaxe')&&G.craftWeapon('pickaxe')&&stock.iron===120,stock.iron);
        closeModal(riverBoat.modal.id);
        check('Common iron equipment is excluded from repair',G.quote('iron',1)===null&&G.quote('ironSword',1)===null&&G.quote('pickaxe',1)===null);
        const vein=C.deposits.find(d=>d.item.kind==='krystal'),old=vein.item.pos.clone(),count=C.rawStock.krystal;
        place(old);
        G.equipPick(false);
        C.interact(vein.item);for(let i=0;i<10;i++)C.update(.1);
        check('Bare hands take longer than one second to mine',C.rawStock.krystal===count&&vein.item.pos.equals(old));
        G.equipPick(true);C.update(.01);
        C.interact(vein.item);for(let i=0;i<10;i++)C.update(.1);
        check('Blender iron pick mines raw ore in under a second and wears by five',C.rawStock.krystal===count+vein.item.quantity&&G.maxima.pickaxe===1000&&G.durability.pickaxe===995&&G.pickModel.children.length>0);
        check('Mining moves the same ore to a new site with a cooldown',vein.item.pos.distanceTo(old)>240&&vein.item.kind==='krystal'&&vein.item.collected&&vein.availableAt>Date.now()+40000);
        crystalWings.grant();G.reset('wings');crystalWings.equip(true);G.wear('wings',10000);
        check('Broken Crystal Wings stay owned and cannot be equipped',G.maxima.wings===5000&&G.broken('wings')&&crystalWings.owned&&!crystalWings.equipped&&!crystalWings.equip(true));
        stock.goldCoin=20;C.oreStock.krystal=40;place(G.repairItem.pos);G.interact(G.repairItem);
        const quote=G.quote('wings',2);
        check('Repairing wings by twenty percent costs twenty Krystal and ten coins',quote.krystal===20&&quote.goldCoin===10&&quote.iron===0&&G.repair('wings',2)&&G.durability.wings===1000&&C.oreStock.krystal===20&&stock.goldCoin===10);
        closeModal(G.modal.id);
        check('Repaired wings can be equipped',crystalWings.equip(true)&&crystalWings.equipped);
        crystalWings.equip(false);

        const samplePoint=C.entrances[0].walkSegments.slice(C.entrances[0].connectorStart).find(s=>s?.network);
        place(samplePoint.a);
        if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
        C.environment();C.update(0);caveAccess.update();
        camera.position.copy(samplePoint.a).y+=PLAYER_HEIGHT*.86;
        camera.lookAt(samplePoint.b.clone().add(v(0,PLAYER_HEIGHT*.75,0)));
        renderer.render(scene,camera);heroMotion.firstPerson(0);
        const arms=heroMotion.viewScene.children.filter(o=>o.isGroup);
        check('First-person overlay draws both arms and carries the pick in the right wrist',arms.length===2&&arms.every(arm=>arm.children.some(o=>o.isMesh))&&arms[1].userData.wrist.children.some(o=>o.name===G.pickModel.name));
        views['mine-first-person']=renderer.domElement.toDataURL('image/png');
        G.grantIron();G.equipIron(true);heroMotion.firstPerson(0);
        check('Switching equipment puts the sword in the right wrist',arms[1].userData.wrist.children.some(o=>o.name===G.ironModel.name)&&!arms[1].userData.wrist.children.some(o=>o.name===G.pickModel.name));
        if(explorationUpdate.firstPerson)explorationUpdate.toggleView();
        place(original);C.environment();caveAccess.update();
        const entries=fieldGuide.catalog;
        check('Library contains all five skins, ore and the coastal destinations',entries.filter(e=>e.type==='skins').length===5&&entries.filter(e=>e.type==='resources').length>=4&&entries.some(e=>e.id==='gear_pickaxe')&&entries.some(e=>e.id==='place_white_sea')&&entries.some(e=>e.id==='place_tsukiezz_strait'));
        const ctx=worldAtlas.canvas.getContext('2d'),fillText=ctx.fillText;
        let labels=0;ctx.fillText=function(...args){labels++;return fillText.apply(this,args);};
        worldAtlas.open();worldAtlas.draw();ctx.fillText=fillText;
        check('Top-down map renders a terrain raster with no place name overlays',labels===0&&worldAtlas.relief.width>=400&&worldAtlas.atlas.classList.contains('active'),labels);
        const before=R.trains.map(t=>t.vehicles[0].position.clone());
        for(let i=0;i<20;i++)await new Promise(requestAnimationFrame);
        check('Actual trains and their map markers keep moving while atlas is open',R.trains.some((t,i)=>t.vehicles[0].position.distanceTo(before[i])>.05));
        views['white-sea-atlas']=worldAtlas.canvas.toDataURL('image/png');
        closeModal(worldAtlas.atlas.id);
        function capture(name,position,target){
            camera.position.copy(position);camera.lookAt(target);
            place(target);graphicsQuality.update(1);realmScenery.update();
            renderer.render(scene,camera);
            views[name]=renderer.domElement.toDataURL('image/png');
        }
        const peninsula=R.stations.find(s=>s.name==='Ga Bán Đảo Trắng');
        if(peninsula){
            const pos=peninsula.model.localToWorld(v(40,2.65,15));
            const target=peninsula.model.localToWorld(v(14,1.6,-1));
            capture('ground-level-station',pos,target);
        }
        const fog=scene.fog.density;
        scene.fog.density=.00045;
        capture('pyramid-desert',desert.clone().add(v(235,105,275)),desert.clone().add(v(0,12,0)));
        scene.fog.density=fog;place(original);
    } catch(error) {
        check('Gameplay verification completed without throwing',false,error.stack);
    }
    return {checks,views};
})()
