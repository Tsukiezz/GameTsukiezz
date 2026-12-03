(async()=>{
    const checks=[],views={},S=stationMobility,G=gearSystem,W=crystalWings;
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const key=(name,type='keydown')=>window.dispatchEvent(new KeyboardEvent(type,{key:name,bubbles:true,cancelable:true}));
    const place=p=>{playerGroup.position.copy(p);currentGroundY=p.y;isGrounded=true;};
    const original=playerGroup.position.clone();
    try {
        const rail=moonRailway,terminalName=grandTerminal.station.name;
        const served=new Set(S.benches.map(b=>b.name));
        check('Every station has waiting benches in both directions',rail.stations.every(s=>served.has(s.name)&&
            ['forward','reverse'].every(direction=>S.benches.some(b=>b.name===s.name&&b.direction===direction))),S.benches.length);
        const samples=[
            S.benches.find(b=>b.name==='Ga Bán Đảo Trắng'&&b.direction==='forward'),
            S.benches.find(b=>b.name==='Ga Bán Đảo Trắng'&&b.direction==='reverse'),
            S.benches.find(b=>b.name===terminalName&&b.direction==='hall')
        ];
        for(const [i,bench] of samples.entries()){
            if(!bench){check('Bench sample exists '+i,false);continue;}
            place(bench.pos);
            key('e');
            const entered=S.seatedBench===bench&&isSitting&&S.vertical();
            check('E uses the actual '+bench.direction+' bench',entered&&playerGroup.position.y<bench.top.y&&playerGroup.position.y>bench.pos.y);
            key(i===0?'e':'c');
            check('Bench exit returns the player to its walkway',!S.seatedBench&&!isSitting&&playerGroup.position.distanceTo(bench.pos)<.02);
        }
        if(samples[0]){
            place(samples[0].pos);key('e');key('w');
            await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);key('w','keyup');
            check('Movement stands up from a bench',!S.seatedBench&&!isSitting);
        }
        place(original);
        W.grant();G.reset('wings');W.equip(true);playerGroup.rotation.set(0,0,0);
        const span=()=>new THREE.Box3().setFromObject(W.model).getSize(new THREE.Vector3()).x;
        for(let i=0;i<50;i++)W.update(.02);
        const folded=span();
        const fly=W.toggleFlight();
        for(let i=0;i<50;i++)W.update(.02);
        const spread=span();
        W.stopFlight();
        for(let i=0;i<50;i++)W.update(.02);
        check('Wings open smoothly into a wider profile in flight and close afterward',fly&&folded<spread*.62&&span()<spread*.62,{folded,spread,closed:span()});
        W.equip(false);

        openModal('modal-backpack');
        const oreRows=Object.values(undergroundNetwork.rows);
        const decoded=await Promise.all(oreRows.map(async row=>{
            const img=row.querySelector(':scope > img');
            if(!img)return null;
            await img.decode().catch(()=>{});
            return img.naturalWidth===320&&img.naturalHeight===320?img.src:null;
        }));
        check('The four inventory minerals use distinct local Blender portraits',decoded.every(Boolean)&&new Set(decoded).size===4,decoded.map(s=>s?.split('/').at(-1)));
        closeModal('modal-backpack');

        place(G.repairItem.pos);
        const carriage=G.repairRoot.getObjectByName('RepairScanner'),before=carriage.position.x;
        G.update(.25);
        check('Repair station has its own diagnostics, scanning carriage and turntable',
            Boolean(G.repairRoot.getObjectByName('RepairDiagnosticDisplay')&&G.repairRoot.getObjectByName('RepairTurntable')&&before!==carriage.position.x));
        camera.position.copy(G.repairRoot.position).add(new THREE.Vector3(6.6,4.1,10));
        camera.lookAt(G.repairRoot.position.clone().add(new THREE.Vector3(0,2.3,0)));
        graphicsQuality.update(1);realmScenery.update();
        renderer.render(scene,camera);views['repair-workbench']=renderer.domElement.toDataURL('image/png');
        key('e');
        check('E opens the repair interface and shows gear durability',G.modal.classList.contains('active')&&G.modal.querySelectorAll('.repair-card progress').length===5);
        closeModal(G.modal.id);

        place(original);
        if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
        const arms=heroMotion.viewScene.children.filter(o=>o.isGroup),seen=[];
        technologyCraft.grant();technologyCraft.equip('iron',true);
        for(const skin of Object.keys(HERO_SKINS)){
            applyHeroSelection(skin);
            heroMotion.firstPerson(.016);
            seen.push(arms.every(arm=>arm.userData.wrist?.getObjectByName('GloveDetail_'+skin)));
        }
        check('All five skins have their own hand detail, including while equipped with iron armor',seen.length===5&&seen.every(Boolean));
        const wrist=arms[1],rest=wrist.quaternion.clone();
        triggerAttack();heroAttackElapsed=.14;heroMotion.firstPerson(.016);
        const move=rest.angleTo(wrist.quaternion);
        check('First-person sword swing eases away from idle instead of snapping',move>.002&&move<.30,move);
        isAttacking=false;
        if(explorationUpdate.firstPerson)explorationUpdate.toggleView();

        openModal('modal-settings');
        const picker=document.querySelector('details.language-picker'),select=document.getElementById('setting-language');
        const save=document.getElementById('btn-save-settings');
        const cn=picker.querySelector('[data-language="zh-CN"]');
        check('Five language choices fit in a collapsed picker',!picker.open&&select.options.length===5&&picker.querySelectorAll('.language-options button').length===5);
        picker.querySelector('summary').click();
        await cn.querySelector('img').decode().catch(()=>{});
        check('Simplified Chinese has a local flag',picker.open&&cn.querySelector('img').naturalWidth>0);
        cn.click();save.click();
        const settings=JSON.parse(localStorage.getItem('tsuventure_settings'));
        check('Chinese selection persists and translates menu and gameplay labels',
            !picker.open&&settings.language==='zh-CN'&&document.documentElement.lang==='zh-CN'&&
            document.getElementById('btn-play-game').textContent.includes('开始游戏')&&
            tsuventureSettings.translate('E · Ngồi chờ tàu')==='E · 坐下候车'&&tsuventureSettings.translate('Bàn Sửa Chữa')==='维修工作台');
        picker.querySelector('[data-language="vi"]').click();save.click();
        check('Changing back to Vietnamese restores menu labels',document.documentElement.lang==='vi'&&document.getElementById('btn-play-game').textContent.includes('CHƠI'));
        closeModal('modal-settings');place(original);
    }catch(error){
        check('Gameplay verification completed without throwing',false,error.stack);
    }
    return {checks,views};
})()
