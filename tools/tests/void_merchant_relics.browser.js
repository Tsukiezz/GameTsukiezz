(async()=>{
    const checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const move=position=>{
        playerGroup.position.copy(position);
        currentGroundY=position.y;
        jumpY=jumpVelocityY=0;
        isGrounded=true;
    };
    const merchant=voidMerchant,field=moonRailway.stations.filter(s=>s.name.startsWith('Ga Làng '));
    check('Mountain stations have no foot-to-platform lifts in either direction',field.length>0&&field.every(s=>{
        const reverse=moonRailway.reversePlatforms[moonRailway.stations.indexOf(s)];
        return s.access.kind!=='lift'&&reverse.access?.kind!=='lift';
    }),field.length);

    const noLamp=voidMerchantOffers(()=>.75);
    const withLamp=voidMerchantOffers(()=>.05);
    check('Merchant carries four distinct offers',noLamp.length===4&&new Set(noLamp.map(o=>o.id)).size===4);
    check('Lamp offered below 10 percent draw, once for 3000 coins',
        !noLamp.some(o=>o.id==='lamp')&&withLamp.some(o=>o.id==='lamp'&&o.price===3000&&o.quantity===1));
    check('Increasing quantity charges the arithmetic total',merchant.total({price:3,quantity:3,step:1})===12);
    check('A 50 percent encounter draw produces no merchant',!merchant.spawn(()=>.5));
    let seed=6143,first=true;
    const random=()=>{if(first){first=false;return .21;}seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(const s of moonRailway.stations.slice(0,20)){
        if(merchant.root.visible)break;
        move(s.platform);first=true;merchant.spawn(random);
    }
    check('Merchant finds dry accessible land',merchant.root.visible,merchant.root.position.toArray());
    if(merchant.root.visible){
        move(merchant.root.position);
        nearbyItem=merchant.item;
        handleInteraction();
        const i=merchant.offers.findIndex(o=>o.id!=='lamp'),offer=merchant.offers[i];
        monsterCamps.add('goldCoin',5000);
        const balance=monsterCamps.stock.goldCoin,price=merchant.total(offer);
        check('Interact opens trade and purchase spends the quoted coins',
            merchant.modal.classList.contains('active')&&merchant.buy(i)&&monsterCamps.stock.goldCoin===balance-price&&offer.sold);
        closeModal(merchant.modal.id);
        move(merchant.root.position.clone().add(new THREE.Vector3(120,0,0)));
        merchant.update(.1);
        check('Merchant despawns out of range',!merchant.root.visible);
    }
    merchant.grantLamp();riverBoat.addWood(10);monsterCamps.add('iron',50);undergroundNetwork.grantStock(50);
    move(technologyBase.bench.pos);openModal(riverBoat.modal.id);
    const before={iron:monsterCamps.stock.iron,wood:riverBoat.stock.wood,diamond:undergroundNetwork.oreStock.diamond};
    check('Time sword consumes exact ingredients and equips',merchant.craft()&&merchant.equipped&&!merchant.lamp&&
        monsterCamps.stock.iron===before.iron-50&&riverBoat.stock.wood===before.wood-10&&
        undergroundNetwork.oreStock.diamond===before.diamond-30);
    closeModal(riverBoat.modal.id);
    if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
    explorationUpdate.updateCamera();heroMotion.firstPerson(.05);
    const [left,right]=heroMotion.viewScene.children.slice(0,2).map(arm=>arm.userData.wrist);
    check('New sword is visible in the right hand only',
        right?.getObjectByName('EquippedTimeSword')&&!left?.getObjectByName('EquippedTimeSword'));
    renderer.render(scene,camera);heroMotion.firstPerson(.05);
    views.timeSword=renderer.domElement.toDataURL();
    merchant.equip(false);
    const palms=[];
    for(const skin of ['space_moon_ninja','mars_robot','millennium_dragon','monkey_king','ocean_queen']){
        selectHero(skin);
        explorationUpdate.updateCamera();
        renderer.render(scene,camera);
        heroMotion.firstPerson(.05);
        const hands=heroMotion.viewScene.children.slice(0,2).map(arm=>arm.userData.wrist);
        palms.push(hands[0].getObjectByName('GlovePalm').scale.x);
        check('Ten articulated fingers and raised hands · '+skin,hands.every(wrist=>{
            const wristPosition=wrist.getWorldPosition(new THREE.Vector3()).project(heroMotion.viewCamera);
            return wrist.userData.fingers.length===5&&wrist.userData.fingers
                .filter(finger=>finger.tip.getWorldPosition(new THREE.Vector3()).project(heroMotion.viewCamera).y>wristPosition.y)
                .length>=4;
        }));
        if(skin==='space_moon_ninja'||skin==='mars_robot')views[skin]=renderer.domElement.toDataURL();
    }
    check('All five skins have different palm widths',new Set(palms).size===5);
    merchant.equip(true);
    const camp=monsterCamps.actors.find(actor=>actor.health>0);
    if(camp){
        move(camp.group.position.clone().add(new THREE.Vector3(1,0,0)));
        camp.group.visible=true;
        relicSkills.charge.time=100;
        renderer.domElement.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true,cancelable:true}));
        check('Right mouse freezes the camp enemy in 15 m and spends rage',
            relicSkills.blocksCombat(camp.group)&&relicSkills.charge.time===0);
        weaponSystem.grant();
        weaponSystem.equip(true);
        relicSkills.charge.forest=100;
        const health=camp.health;
        check('Forest skill damages enemies and raises visible roots',
            relicSkills.cast()&&camp.health<health&&relicSkills.zones.at(-1).model.children.length>10);
        volcanicValley.grant();
        volcanicValley.setEquipped(true);
        relicSkills.charge.lava=100;
        check('Lava skill creates a five-second pool',relicSkills.cast()&&
            relicSkills.zones.at(-1).id==='lava'&&relicSkills.zones.at(-1).skill.life===5);
        volcanicValley.setEquipped(false);
    }
    worldWeather.stop();
    const baseline=heroOutgoingDamage(240,undefined,true);
    check('Trăng Máu gives enemies fivefold effective health',
        worldWeather.start('bloodMoon')&&heroOutgoingDamage(240,undefined,true)===baseline/5);
    worldWeather.stop();
    const recipe=workshopUI.catalog.find(r=>r.id==='keroseneCan');
    check('Fuel can recipe requires five oil',recipe?.cost.oil===5,recipe?.cost);
    gearSystem.wear('timeSword',350);
    check('Repair quote charges five gold coins per 10 percent',
        gearSystem.quote('timeSword',1)?.goldCoin===5);
    const train=moonRailway.trains[0],stop=train.stops[train.nextStop],tones=[];
    const audioState={distance:train.distance,speed:train.speed,state:train.state,
        requested:train.requests.has(stop.station),tone:sfx.playTone,muted:sfx.muted};
    move(train.vehicles[0].position.clone());
    sfx.init();sfx.muted=false;sfx.playTone=f=>tones.push(f);
    train.state='moving';train.speed=10;
    train.distance=(stop.distance-40+train.length)%train.length;
    train.requests.delete(stop.station);trainAudio.update();
    train.requests.add(stop.station);trainAudio.update();
    train.state='stopped';train.speed=0;trainAudio.update();
    Object.assign(train,{distance:audioState.distance,speed:audioState.speed,state:audioState.state});
    if(!audioState.requested)train.requests.delete(stop.station);
    sfx.playTone=audioState.tone;sfx.muted=audioState.muted;
    check('Approaching and arriving trains use distinct audio cues',tones.includes(330)&&tones.includes(116),tones);
    const redeemed=giftCode.redeem('Tsukiezz');
    check('Gift code replenishes a used lamp and includes the time sword and all raw ores',redeemed&&merchant.lamp&&merchant.owned&&
        Object.values(undergroundNetwork.rawStock).every(n=>n>=9999)&&lunarRover.fuelCans>=9999,
        {redeemed,lamp:merchant.lamp,timeSword:merchant.owned,raw:undergroundNetwork.rawStock,cans:lunarRover.fuelCans});
    inventoryWorkspace.select(merchant.lampRow);
    const slots=Array.from(inventoryWorkspace.slots.children);
    const firstCommon=slots.findIndex(row=>row.dataset.rarity==='common');
    check('Backpack rare items are ahead of common items',
        firstCommon>0&&slots.slice(firstCommon).every(row=>row.dataset.rarity==='common'));
    itemReceipts.scan();itemReceipts.flush();
    const rect=itemReceipts.element.getBoundingClientRect(),entry=itemReceipts.element.querySelector('li');
    check('Item notification displays icon and quantity at bottom-left',
        entry?.querySelector('.receipt-icon')&&/^\+\d/.test(entry.textContent)&&rect.left<70&&rect.top>innerHeight/2);
    return {checks,views};
})()
