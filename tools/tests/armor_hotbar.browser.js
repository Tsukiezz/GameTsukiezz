(async()=>{
    const checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const move=p=>{playerGroup.position.copy(p);currentGroundY=p.y;isGrounded=true;};
    const btn=()=>document.getElementById('btn-toggle-view');
    const scroll=()=>renderer.domElement.dispatchEvent(new WheelEvent('wheel',{deltaY:120,bubbles:true,cancelable:true}));
    if(explorationUpdate.firstPerson)explorationUpdate.toggleView();
    camDistance=18;explorationUpdate.updateCamera();
    check('View 4 restores the fixed gameplay distance',camDistance===4.2&&!explorationUpdate.firstPerson);
    scroll();scroll();
    check('Wheel changes to View 1 once per scroll gesture',explorationUpdate.firstPerson&&camDistance===0);
    await new Promise(r=>setTimeout(r,300));
    scroll();
    check('Next wheel gesture returns to View 4',!explorationUpdate.firstPerson&&camDistance===4.2);
    btn().click();
    explorationUpdate.updateCamera();
    renderer.render(scene,camera);
    for(let i=0;i<20;i++)heroMotion.firstPerson(.05);
    const wrist=heroMotion.viewScene.children[1].userData.wrist;
    const handDirection=new THREE.Vector3(0,-1,0).applyQuaternion(wrist.getWorldQuaternion(new THREE.Quaternion()));
    check('Relaxed first-person fingers point forward rather than down',handDirection.z<-.8,handDirection.toArray());
    views.hands=renderer.domElement.toDataURL();
    btn().click();

    const relic=bachKhuyet.relic;
    check('Bach Khuyet no longer contains the legacy ore stock or pickups',
        !BACH_KHUYET_DATA.ores&&!bachKhuyet.inventory&&!document.getElementById('mountain-minerals')&&
        !interactables.some(o=>o.type==='mountain_ore')&&!document.getElementById('inventory-scrap'));
    move(relic.item.pos);bachKhuyet.interact(relic.item);
    check('The summit Sukas pickup is authored in Blender and collectible once',
        relic.owned&&relic.item.collected&&relic.meteor.userData.source==='Blender'&&!relic.grant());
    for(const id of ['goldOre','diamond','krystal','mothball','oil']){
        const raw=document.querySelector('#cave-raw-'+id+' img').getAttribute('src');
        const refined=document.querySelector('#cave-resource-'+id+' img').getAttribute('src');
        check('Distinct raw model and icon for '+id,raw!==refined&&raw.includes('raw_'+id+'.png')&&
            undergroundNetwork.deposits.find(d=>d.item.kind===id)?.root.name.endsWith('raw_'+id));
    }
    check('Each of the eight Ice Palace rooms has a distinct installation',
        icePalace.rooms.length===8&&['cabinet','display-plinth','music-stage','planter','map-desk','crystal-forge','banquet-table','guard-bunk']
            .every(name=>icePalace.solids.some(c=>c.name==='ice-palace-'+name)));

    openModal('modal-backpack');
    const fragment=mangroveRealm.row,quick=inventoryWorkspace.quick;
    inventoryWorkspace.select(fragment);
    check('Ancient Fragment is a rare item in the Items tab',inventoryWorkspace.category==='items'&&itemRarity.isRare(fragment));
    check('Magic Bean and Void Fragments are rare', ['backpack-magic-bean','void-fragment-inventory'].every(id=>itemRarity.isRare(document.getElementById(id))));
    inventoryWorkspace.select(document.getElementById('inventory-wood'));
    inventoryWorkspace.quickEditor.querySelector('div > button:first-child').click();
    const top=inventoryWorkspace.detail.getBoundingClientRect().top;
    inventoryWorkspace.slots.scrollTop=120;
    check('Quick slots persist the assigned item and item details stay in place',
        quick.children.length===7&&JSON.parse(localStorage.getItem('tsuventure_quick_slots_v1'))[0]==='inventory-wood'&&
        inventoryWorkspace.slots.scrollTop>0&&top===inventoryWorkspace.detail.getBoundingClientRect().top);
    closeModal('modal-backpack');
    check('Quick slot holds the assigned item',inventoryWorkspace.useQuick(0)&&inventoryWorkspace.heldRow?.id==='inventory-wood');
    closeModal('modal-backpack');

    mangroveRealm.grant();
    monsterCamps.stock.iron=41;
    monsterCamps.stock.silicon=101;
    move(technologyBase.bench.pos);openModal(riverBoat.modal.id);
    const legend=technologyCraft.craft('legendary');
    check('Legendary recipe consumes its Ancient Fragment, 40 iron, and 100 silicon',
        legend&&!mangroveRealm.owned&&monsterCamps.stock.iron===1&&monsterCamps.stock.silicon===1&&gameState.maxArmor===500);
    closeModal(riverBoat.modal.id);
    let reflected=0;
    const health=gameState.health;
    const hit=playerLife.hitMonster(20,'guardian',{special:true,counter:n=>{reflected=n;}});
    check('Legendary armor returns exactly 30% of the incoming attack',hit&&reflected===9&&gameState.health===health-9,{reflected});
    check('Legendary armor renders on the player and is repairable',playerExperience.overlay.mode==='legendary'&&gearSystem.quote('legendary')?.missing>0);
    openModal(riverBoat.modal.id);
    const titan=technologyCraft.craft('titan');
    closeModal(riverBoat.modal.id);
    check('Titan consumes Sukas and equips a 500 armor model',titan&&!relic.owned&&playerExperience.overlay.mode==='titan'&&gameState.maxArmor===500);
    const s=worldExpansion.segments.find(s=>s.kind==='strait').a;
    const water=playerSurvival.surfaceAt(s.x,s.z);
    move(new THREE.Vector3(s.x,water-PLAYER_HEIGHT-2,s.z));
    gameState.oxygen=21;playerSurvival.update(.1,false);
    check('Titan stays underwater with full oxygen and faster swimming',playerSurvival.underwater&&gameState.oxygen===100&&playerSurvival.speed>=6.3);

    const rover=lunarRover;
    rover.grant();rover.grantFuelCans(2);
    let placed=false;
    for(const x of [-12,12,-23,23]){
        move(technologyBase.center.clone().add(new THREE.Vector3(x,0,17)));playerGroup.rotation.y=0;
        if(rover.place()){placed=true;break;}
    }
    if(placed){move(rover.boarding.pos);rover.board();}
    renderer.domElement.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',key:'f',bubbles:true,cancelable:true}));
    check('F refuels exactly one can while seated in the rover',rover.aboard&&rover.fuelCans===1&&rover.rangeMeters===500000);
    rover.packForTravel();
    return {checks,views,restartProbe:`(()=>{const armor=JSON.parse(localStorage.getItem('tsuventure_technology_equipment_v1'));return armor.legendaryOwned&&armor.titanOwned&&
        !JSON.parse(localStorage.getItem('tsuventure_sukas_v1')).owned&&JSON.parse(localStorage.getItem('tsuventure_quick_slots_v1'))[0]==='inventory-wood';})()`};
})()
