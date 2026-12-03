(async()=>{
    const checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const place=p=>{playerGroup.position.copy(p);currentGroundY=p.y;isGrounded=true;jumpY=jumpVelocityY=0;};
    const mouseRight=()=>renderer.domElement.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true,cancelable:true}));
    const keyF=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',key:'f',bubbles:true,cancelable:true}));
    const merchant=voidMerchant,skills=relicSkills;
    merchant.grantSword();weaponSystem.grant();volcanicValley.grant();
    for(const [id,equip] of [['time',merchant.equip],['forest',weaponSystem.equip],['lava',volcanicValley.setEquipped]]){
        equip(true);skills.charge[id]=52;skills.update(0);
        check(id+' displays only its own meter while held',!skills.hud.hidden&&
            skills.hud.dataset.sword===id&&skills.hud.querySelector('progress').value===52);
        equip(false);skills.update(0);
        check(id+' hides its meter when put away',skills.hud.hidden);
    }
    merchant.equip(true);skills.charge.time=100;
    crystalWings.grant();crystalWings.equip(true);
    keyF();
    check('F starts crystal flight without activating the sword',crystalWings.flying&&skills.charge.time===100);
    if(crystalWings.flying)crystalWings.stopFlight();
    mouseRight();skills.update(0);
    check('Right mouse spends rage and activates the time sword',skills.charge.time===0&&skills.zones.at(-1)?.id==='time');
    if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
    explorationUpdate.updateCamera();renderer.render(scene,camera);heroMotion.firstPerson(.06);
    const [left,right]=heroMotion.viewScene.children.slice(0,2).map(arm=>arm.userData.wrist);
    check('Sword handle sits in the right fist',right?.getObjectByName('EquippedTimeSword')&&
        !left?.getObjectByName('EquippedTimeSword')&&right.userData.fingers[0].joint.rotation.x<-.8);
    views.swordGrip=renderer.domElement.toDataURL();

    const worldPos=new THREE.Vector3(40,worldSurface.height(40,70),70);
    place(worldPos);
    worldWeather.stop();worldWeather.start('bloodMoon');playerLife.update(5);
    const id={},nearby=playerGroup.position.clone().addScaledVector(castleLookDirection(camYaw,0),.75);
    const attacked=worldWeather.wildlifeAttack(id,nearby,6);
    for(let i=0;i<2;i++){
        isAttacking=false;triggerAttack();worldWeather.update(.1);worldWeather.update(.1);
    }
    check('Normal combat swings can defeat hostile Blood Moon wildlife',attacked&&worldWeather.wildlifeDown(id));
    worldWeather.stop();
    check('Wildlife state expires with Blood Moon',!worldWeather.wildlifeDown(id));

    const kiln=spaceSmelter;
    place(kiln.controller.pos);
    undergroundNetwork.addRaw('oil',3);undergroundNetwork.addRaw('diamond',2);
    kiln.interact(kiln.controller);
    const oil=kiln.modal.querySelector('[data-ore-kind="oil"]'),diamond=kiln.modal.querySelector('[data-ore-kind="diamond"]');
    check('Smelter shows raw stock across recipes',oil&&!oil.hidden&&oil.textContent.includes('×3')&&
        diamond&&!diamond.hidden&&diamond.textContent.includes('×2'));
    oil?.click();
    check('Clicking stored ore selects the corresponding recipe',kiln.modal.querySelector('[data-ore]').value==='oil');
    closeModal(kiln.modal.id);

    let seed=2381;
    for(const s of moonRailway.stations.slice(0,24)){
        if(merchant.root.visible)break;
        place(s.platform);
        let first=true;
        merchant.spawn(()=>{if(first){first=false;return .25;}seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;});
    }
    check('Merchant and camel use the exported Blender models',merchant.root.visible&&
        merchant.root.getObjectByName('BlenderTraveler')&&merchant.root.getObjectByName('BlenderCamel'));
    if(merchant.root.visible){
        place(merchant.root.position);
        monsterCamps.add('goldCoin',6000);
        merchant.interact(merchant.item);
        const options=merchant.modal.querySelectorAll('.void-trade-list article');
        const index=merchant.offers.findIndex(offer=>offer.id!=='lamp');
        const offer=merchant.offers[index],coins=monsterCamps.stock.goldCoin,total=merchant.total(offer);
        check('Exactly four fixed bundles with no quantity input',options.length===4&&!merchant.modal.querySelector('input')&&
            options[index]?.textContent.includes('×'+offer.quantity));
        check('Buying the bundle pays the fixed total and sells the bundle out',merchant.buy(index,999)&&
            offer.sold&&monsterCamps.stock.goldCoin===coins-total&&!merchant.buy(index));
        closeModal(merchant.modal.id);
    }
    fieldGuide.open();
    const search=document.getElementById('field-guide-search');
    search.value='thuong nhan hu vo';search.dispatchEvent(new Event('input'));
    check('Library search separates result cards from the selected detail',
        document.querySelectorAll('.field-guide-entry').length===1&&
        document.querySelector('.field-guide-details h3')?.textContent==='Thương Nhân Hư Vô'&&
        document.querySelector('.field-guide-details img'));
    const portrait=libraryPreviews.get('void_merchant');
    if(portrait)views.caravan=portrait;
    closeModal('modal-field-guide');

    const cave=evilCavern,opening=cave.cut;
    ground.updateMatrixWorld(true);
    const ray=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,65,z),new THREE.Vector3(0,-1,0),0,100).intersectObject(ground,false).length;
    const middle=(opening.near+opening.far)/2,cx=cave.data.tunnel.x;
    check('Cave exposes only the width of the walking descent',!ray(cx,middle)&&ray(opening.left-.2,middle)&&
        ray(opening.right+.2,middle)&&ray(cx,opening.near+.4)&&cave.mouthWalls.geometry.attributes.position.count>0);
    const palace=moonveilPalace;
    const level=MOONVEIL_PALACE_DATA.waterY,center=palace.center;
    check('Palace shore is high enough around the outer rim',
        [Math.PI*.35,Math.PI*.60,Math.PI,Math.PI*1.53].every(angle=>{
            const x=center.x+216*Math.cos(angle),z=center.z+216*Math.sin(angle);
            return palace.bedHeight(x,z)>level+1&&!palace.waterAt(x,z);
        }));
    check('Lake outlet remains open at the connected river level',palace.waterAt(264,378)?.y===riverRealm.nearest(264,378)?.y);
    const cameraView=(eye,look)=>{
        const view=camera.clone();
        view.position.fromArray(eye);view.layers.set(0);view.lookAt(new THREE.Vector3(...look));view.updateMatrixWorld(true);
        renderer.render(scene,view);
        return renderer.domElement.toDataURL();
    };
    views.caveMouth=cameraView([cx+9,6,opening.near+12],[cx,-2,opening.near-9]);
    views.palaceShore=cameraView([center.x+76,22,center.z+249],[center.x+55,0,center.z+186]);
    check('Palace renders one bed surface and uses it for ground height',
        palace.replacesTerrain(center.x+160,center.z)&&
        Math.abs(worldSurface.height(center.x+160,center.z)-palace.bedHeight(center.x+160,center.z))<.001&&
        palace.terrainSources.every(mesh=>mesh.material.customProgramCacheKey().includes('|moonveil-bed'))&&
        renderer.info.programs.every(program=>program.diagnostics?.runnable!==false));
    const captures={library:`fieldGuide.open();{const input=document.getElementById('field-guide-search');input.value='thuong nhan hu vo';input.dispatchEvent(new Event('input'));}`};
    return {checks,views,captures};
})()
