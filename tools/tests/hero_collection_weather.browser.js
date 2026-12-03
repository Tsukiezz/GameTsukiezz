(async()=>{
    const checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const expected=['space_moon_ninja','mars_robot','millennium_dragon','monkey_king','ocean_queen'];
    const ids=Object.keys(skins.catalog);
    check('Five playable skins replace the old cast',ids.join()===expected.join()&&skins.selected===expected[0]);
    openModal('modal-heroes');
    const cards=[...document.querySelectorAll('#modal-heroes .hero-card')];
    await Promise.all(cards.map(card=>card.querySelector('img').decode()));
    check('All cards have working skin artwork and descriptions',cards.length===5&&cards.every(card=>card.querySelector('.skin-details').textContent.length>30));
    const ninjaThumbnails=['home-hero-avatar','hud-avatar-icon'].map(id=>document.querySelector('#'+id+' img'));
    check('The skin picker loads all five original concept drawings',cards.every((card,i)=>{
        const art=card.querySelector('.hero-img-wrap img');
        return art.naturalWidth===512&&art.naturalHeight===512&&art.src.endsWith('/concepts/'+expected[i]+'.webp');
    }));
    check('The lobby and HUD load the classic Ninja portrait',ninjaThumbnails.every(img=>img?.src.endsWith('/cast/space_moon_ninja.webp')));
    const baseVitals=[gameState.maxHealth,gameState.health,gameState.stamina,gameState.armor];
    const pose={dt:.016,time:0,moving:false,sprint:false,grounded:true,velocity:0,sitting:false,attacking:false,attackProgress:0};
    function movePose(overrides,frames=40){
        for(let i=0;i<frames;i++)updateHeroAnimation(activeLimbs,{...pose,...overrides,time:i*.016});
    }
    for(const [i,id] of ids.entries()){
        if(i)openModal('modal-heroes');
        cards[i].click();
        const actor=heroAnimationBindings.get(activeLimbs).model;
        const meshes=[];
        actor.traverse(o=>{if(o.isMesh)meshes.push(o);});
        const hilt=actor.userData.rightGrip;
        const bounds=new THREE.Box3().setFromObject(actor),height=bounds.max.y-bounds.min.y;
        check(id+' selects the corresponding Blender model',skins.selected===id&&actor.name===id&&meshes.length>=22&&height>1&&height<1.45,{height,parts:meshes.length});
        if(id==='space_moon_ninja'){
            const head=activeLimbs.head;
            const mask=head.getObjectByName('head_carbon').geometry;
            mask.computeBoundingBox();
            check('Ninja uses the original panda concept with a padded mask',
                ['head_moonfur','head_moontrim','head_eye_white'].every(name=>head.getObjectByName(name))&&mask.boundingBox.max.z>.52);
        }
        const forward=new THREE.Vector3(0,0,1).transformDirection(actor.matrixWorld);
        const right=forward.cross(new THREE.Vector3(0,1,0));
        const handSpan=activeLimbs.rightHand.getWorldPosition(new THREE.Vector3()).sub(activeLimbs.leftHand.getWorldPosition(new THREE.Vector3()));
        check(id+' uses a uniform scale and anatomical right hand',playerGroup.scale.x===playerGroup.scale.y&&playerGroup.scale.y===playerGroup.scale.z&&handSpan.dot(right)>.45&&hilt.parent===activeLimbs.rightHand);
        check(id+' carries the default weapon on that same hand',actor.getObjectByName('SkinWeapon').parent===activeLimbs.rightHand);
        const original=hilt.getWorldPosition(new THREE.Vector3());
        movePose({moving:true,speed:.9});
        const walk=activeLimbs.leftKnee.quaternion.clone();
        movePose({moving:true,speed:1,sprint:true});
        check(id+' bends its knees while walking and changes stride while sprinting',Math.abs(walk.x)>.012&&walk.angleTo(activeLimbs.leftKnee.quaternion)>.02);
        movePose({attacking:true,attackProgress:.48},15);
        const hit=hilt.getWorldPosition(new THREE.Vector3());
        check(id+' swings from the right hand',original.distanceTo(hit)>.14);
        movePose({flying:true,moving:true,speed:1,grounded:false,vertical:1});
        const fly=actor.rotation.x;
        movePose({swimming:true,diving:true,moving:true,speed:1,grounded:false});
        check(id+' leans into flight and switches to swim strokes',fly>.22&&actor.rotation.x>fly+.25&&Math.abs(activeLimbs.leftElbow.rotation.x)>.25);
        movePose({sitting:true});
        check(id+' sits with bent knees',Math.abs(activeLimbs.leftKnee.rotation.x)>1.1);
        resetHeroAnimation(actor);
    }
    check('Skin choice preserves shared vitals',baseVitals.every((v,i)=>v===[gameState.maxHealth,gameState.health,gameState.stamina,gameState.armor][i]));
    const frameActor=heroAnimationBindings.get(activeLimbs).model;
    const sample=fps=>{
        resetHeroAnimation(frameActor);
        for(let i=0;i<fps;i++)updateHeroAnimation(activeLimbs,{...pose,dt:1/fps,time:i/fps,moving:true,sprint:true});
        return activeLimbs.leftLeg.quaternion.clone();
    };
    check('The run pose stays consistent at 30 and 120 FPS',sample(30).angleTo(sample(120))<.20);
    resetHeroAnimation(frameActor);
    technologyCraft.grant();
    for(const id of ids){
        selectHero(id);
        for(const gear of ['iron','rage','samurai','diving']){
            for(const other of ['iron','rage','samurai','diving']) technologyCraft.equip(other,false);
            const row=technologyCraft.rows[gear].querySelector('button');
            row.click();
            const overlay=playerExperience.overlay;
            const joints=new Set(overlay.covers.map(piece=>piece.parent));
            check(id+' wears '+gear+' over the full body',overlay.mode===gear&&overlay.covers.every(piece=>piece.visible)&&[activeLimbs.body,activeLimbs.head,activeLimbs.leftArm,activeLimbs.rightArm,activeLimbs.rightHand,activeLimbs.leftLeg,activeLimbs.rightFoot].every(joint=>joints.has(joint))&&overlay.model.userData.outfitBase.every(piece=>!piece.visible));
            const removed=overlay.covers.slice();
            const model=overlay.model;
            row.click();
            check(id+' restores the original outfit after removing '+gear,model?.userData.outfitBase.every(piece=>piece.visible)&&removed.every(piece=>!piece.parent));
        }
    }
    technologyCraft.equip('diving',false);
    technologyCraft.equip('samurai',true);
    const worn=playerExperience.overlay.covers.slice();
    gearSystem.wear('samurai',gearSystem.maxima.samurai*2);
    check('Broken armor restores the original outfit immediately',gearSystem.broken('samurai')&&!playerExperience.overlay.mode&&worn.length>0&&worn.every(piece=>!piece.parent)&&heroAnimationBindings.get(activeLimbs).model.userData.outfitBase.every(piece=>piece.visible));
    gearSystem.reset('samurai');
    crystalWings.grant();
    crystalWings.equip(true);
    for(let i=0;i<15;i++)crystalWings.update(.1);
    const wings=crystalWings.model;
    const icon=crystalWings.row.querySelector('img');
    await icon.decode();
    check('The new crystal wing portrait loads in the backpack',icon.naturalWidth===480&&icon.naturalHeight===480);
    check('Crystal wings mount both sides and the prism clasp to the torso',wings.visible&&wings.parent===activeLimbs.body&&wings.getObjectByName('body_wing_cyan')&&crystalWings.joints.every(j=>j.children.some(m=>m.isMesh)));
    const span=()=>new THREE.Box3().setFromObject(wings).getSize(new THREE.Vector3()).x;
    const folded=span();
    const started=crystalWings.toggleFlight();
    for(let i=0;i<15;i++)crystalWings.update(.1);
    check('Crystal wings spread in flight',started&&crystalWings.flying&&span()>folded+.15,{folded,spread:span()});
    crystalWings.stopFlight();
    crystalWings.equip(false);
    gearSystem.grantIron();
    weaponSystem.grant();
    volcanicValley.grant();
    const swords=[
        ['iron',gearSystem.ironModel,gearSystem.equipIron,.86,.185],
        ['forest',weaponSystem.model,weaponSystem.equip,.94,.195],
        ['lava',volcanicValley.heldSword,volcanicValley.setEquipped,1.02,.22]
    ];
    for(const id of ids){
        selectHero(id);
        for(const [name,sword,equip,length,width] of swords){
            equip(true);
            heroMotion.syncWeapons();
            movePose({attacking:true,attackProgress:.50},15);
            const grip=heroAnimationBindings.get(activeLimbs).model.userData.rightGrip;
            const delta=sword.getWorldPosition(new THREE.Vector3()).distanceTo(grip.getWorldPosition(new THREE.Vector3()));
            sword.updateWorldMatrix(true,true);
            const inverse=sword.matrixWorld.clone().invert(),bounds=new THREE.Box3();
            sword.traverse(mesh=>{
                if(!mesh.isMesh)return;
                mesh.geometry.computeBoundingBox();
                bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
            });
            const size=bounds.getSize(new THREE.Vector3());
            check(id+' holds the compact '+name+' sword in its right hand during the swing',sword.visible&&sword.parent===grip&&grip.parent===activeLimbs.rightHand&&delta<.001&&Math.abs(size.y-length)<.012&&size.x<=width+.01,{delta,size:size.toArray()});
            equip(false);
        }
        resetHeroAnimation(heroAnimationBindings.get(activeLimbs).model);
    }
    heroMotion.syncWeapons();
    selectHero(ids[0]);
    const weather=worldWeather;
    weather.stop();
    check('Most 120-second checks keep ordinary weather',weather.interval===120&&weather.chance===.15&&!weather.roll(()=>.2));
    const sampled={};
    for(const [name,n] of Object.entries(weather.weights)){
        const total=Object.values(sampled).reduce((a,b)=>a+b,0);
        const rolls=[.01,(total+n*.5)/100];
        check('Weighted weather rolls '+name,weather.roll(()=>rolls.shift())&&weather.kind===name,weather.kind);
        weather.stop();
        sampled[name]=n;
    }
    gameState.inDialogue=false;
    gameState.isPlaying=true;
    for(let x=500;x<1300;x+=90){
        playerGroup.position.set(x,worldSurface.height(x,870),870);
        if(!weather.sheltered()&&playerSurvival.surfaceAt(x,870)===null)break;
    }
    const p=playerGroup.position;
    camera.position.copy(p).add(new THREE.Vector3(1.4,1.6,2.5));
    camera.lookAt(p.x,p.y+.7,p.z-4);
    const renderWeather=()=>{
        playerSurvival.environment();
        templeSupplies.environment();
        realmScenery.update();
        weather.environment();
        renderer.render(scene,camera);
    };
    camYaw=0;
    playerGroup.rotation.y=0;
    camera.position.copy(p).add(new THREE.Vector3(-1.05,.99,1.65));
    camera.lookAt(p.x,p.y+.59,p.z);
    worldWeather.start('sun');
    for(let i=0;i<40;i++)worldWeather.update(.1);
    for(const id of ids){
        selectHero(id);
        renderWeather();
        views['cast-'+id]=renderer.domElement.toDataURL();
    }
    for(const [id,skin] of [['iron',ids[1]],['samurai',ids[0]],['rage',ids[2]],['diving',ids[4]]]){
        selectHero(skin);
        technologyCraft.equip(id,true);
        weaponSystem.equip(id!=='diving');
        heroMotion.syncWeapons();
        heroMotion.environment();
        renderWeather();
        views['worn-'+id]=renderer.domElement.toDataURL();
        if(id==='samurai'){
            movePose({attacking:true,attackProgress:.50},15);
            camera.position.copy(p).add(new THREE.Vector3(-.95,.95,-1.72));
            camera.lookAt(p.x,p.y+.60,p.z);
            renderWeather();
            views['samurai-right-hand-swing']=renderer.domElement.toDataURL();
            camera.position.copy(p).add(new THREE.Vector3(-1.05,.99,1.65));
            camera.lookAt(p.x,p.y+.59,p.z);
        }
        technologyCraft.equip(id,false);
    }
    weaponSystem.equip(false);
    heroMotion.syncWeapons();
    selectHero(ids[0]);
    crystalWings.equip(true);
    camera.position.copy(p).add(new THREE.Vector3(.12,1.13,-2.65));
    camera.lookAt(p.x,p.y+.65,p.z);
    for(let i=0;i<15;i++)crystalWings.update(.1);
    renderWeather();
    views['crystal-wings-folded']=renderer.domElement.toDataURL();
    crystalWings.toggleFlight();
    for(let i=0;i<15;i++)crystalWings.update(.1);
    renderWeather();
    views['crystal-wings-spread']=renderer.domElement.toDataURL();
    crystalWings.stopFlight();
    crystalWings.equip(false);
    worldWeather.stop();
    camera.position.copy(p).add(new THREE.Vector3(1.4,1.6,2.5));
    camera.lookAt(p.x,p.y+.7,p.z-4);
    weather.start('sandstorm');
    for(let i=0;i<40;i++)weather.update(.1);
    renderWeather();
    const storm=scene.fog.density, dust=weather.root.getObjectByName('SandstormDust');
    views['sandstorm']=renderer.domElement.toDataURL();
    check('Sandstorm severely restricts outdoor visibility',dust.visible&&storm>.17&&!stars.visible,{density:storm,position:p.toArray()});
    templeSupplies.add('elixir',1);
    openModal('modal-backpack');
    const drank=templeSupplies.consume('elixir');
    closeModal('modal-backpack');
    renderWeather();
    const clear=scene.fog.density;
    views['sandstorm-with-elixir']=renderer.domElement.toDataURL();
    check('Drinking Radiant Elixir increases storm visibility by 70 percent',drank&&dust.visible&&Math.abs(storm/clear-1.7)<.001,{storm,clear});
    const outdoor=p.clone();
    const room=voidDistrict.towers[0];
    p.copy(voidDistrict.world(room.x,0,room.z));
    renderWeather();
    check('Sandstorm stays outside buildings',weather.sheltered()&&!dust.visible&&scene.fog.density<.02);
    p.copy(outdoor);
    weather.stop();
    weather.start('sun');
    for(let i=0;i<40;i++)weather.update(.1);
    renderWeather();
    views['sun']=renderer.domElement.toDataURL();
    const solar=weather.root.getObjectByName('SunlitLunarSky');
    check('Sunny weather renders a bright sky and warm lighting',solar.visible&&!stars.visible&&weather.root.getObjectByName('SolarWeatherLight').intensity>.55&&!renderer.info.programs.some(p=>p.diagnostics?.runnable===false));
    weather.stop();
    renderWeather();
    check('Weather clears and restores the normal sky',!solar.visible&&!dust.visible&&stars.visible&&realmScenery.sky.visible&&scene.fog.density<.02);
    return {checks,views};
})()
