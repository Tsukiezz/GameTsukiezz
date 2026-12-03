(async()=>{
    const checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:!!ok,detail});
    const cave=evilCavern,{near,far,left,right}=cave.cut,x=cave.data.tunnel.x;
    scene.updateMatrixWorld(true);
    const sampleZ=[near-.25,near-1.9,near-4,near-10,far+.25];
    const downward=(x,z,target)=>new THREE.Raycaster(
        new THREE.Vector3(x,50,z),new THREE.Vector3(0,-1,0),0,100
    ).intersectObject(target,false)[0];
    check('A continuous stone roof covers the descent from above',sampleZ.every(z=>
        [left+.1,x,right-.1].every(sx=>{
            const hit=downward(sx,z,cave.mouthRoof);
            return hit&&Math.abs(hit.point.y-cave.coverTop(sx,z))<.14;
        })));
    check('Gallery walls support the roof and enclose the stairs',sampleZ.every(z=>{
        const floor=cave.stairY(z);
        return [left-.2,right+.2].every(sx=>checkCollision(sx,z,floor,.1));
    }));
    check('The lunar floor is intact beside and behind the gallery',
        sampleZ.every(z=>downward(left-.2,z,ground)&&downward(right+.2,z,ground))&&downward(x,far-.25,ground));
    check('The later terrain pass uses the same opening as the roof',
        explorationUpdate.opening.z0===far&&explorationUpdate.opening.z1===near&&
        explorationUpdate.opening.x0===left&&explorationUpdate.opening.x1===right);
    check('Walkable stairs continue under the cover into the original passage',
        [...sampleZ,far-.25,cave.data.tunnel.z1+.25].every(z=>{
            const floor=cave.stairY(z);
            return Math.abs(getGroundElevation(x,z,floor)-floor)<.02&&!checkCollision(x,z,floor,.25);
        }));
    const stairRoute=Array.from({length:Math.ceil((near-far+1)*4)},(_,i)=>near+.45-i*.25);
    let foot=getGroundElevation(x,stairRoute[0],cave.data.tunnel.top);
    check('Walking down from ground level follows the stairs without a step-height break',
        stairRoute.slice(1).every(z=>{
            const next=getGroundElevation(x,z,foot);
            if(!Number.isFinite(next)||Math.abs(next-foot)>MAX_STEP_HEIGHT||checkCollision(x,z,next,.25))return false;
            foot=next;
            return true;
        })&&foot<cave.data.tunnel.top-8);
    check('The entrance roof collision prevents flight through the stone',
        sampleZ.every(z=>{
            const floor=cave.stairY(z),top=cave.coverTop(x,z);
            return cave.ground(x,z,top+1)===top&&cave.ceiling(x,z,floor,top)<top;
        }));
    const capture=(position,target)=>{
        const view=camera.clone();
        view.position.fromArray(position);view.layers.set(0);
        view.lookAt(new THREE.Vector3(...target));view.updateMatrixWorld(true);
        renderer.render(scene,view);
        return renderer.domElement.toDataURL();
    };
    views.caveAbove=capture([x+15,16,near-7],[x,1,near-9]);
    views.caveEntrance=capture([x+1,3,near+11],[x,0,near-7]);

    const camps=monsterCamps;
    for(const kind of Object.keys(camps.specs)){
        const id='camp_'+kind,data=CREATURE_STUDIO_DATA.models[id];
        const actor=camps.actors.find(actor=>actor.kind===kind);
        const preview=camps.preview(kind);
        const bounds=new THREE.Box3().setFromObject(preview);
        const portrait=libraryPreviews.get(id);
        check(id+' uses its Blender mesh and animated leg pivots in the world',
            data?.triangles>=1000&&data.triangles<=6500&&actor?.legs.length>=2&&
            Object.keys(data.parts).every(part=>preview.getObjectByName('BlenderSurface_'+id+'_'+part))&&
            bounds.min.y>=-.025&&bounds.max.y>1.2&&bounds.max.y<2.4,
            {triangles:data?.triangles,minY:bounds.min.y,maxY:bounds.max.y});
        check(id+' has an updated library portrait',typeof portrait==='string'&&portrait.startsWith('data:image/'));
        if(portrait)views[id]=portrait;
    }
    const active=camps.camps.filter(camp=>!camp.respawnAt&&camp.actors.every(actor=>actor.health>0));
    for(const [i,random,expected] of [[0,.02,1],[1,.98,5]]){
        const camp=active[i],initial=camps.stock.goldCoin;
        const survivors=camp.actors.slice();
        const final=survivors.pop();
        for(const actor of survivors)camps.hit(actor,100000,true);
        check('No coins awarded before the final enemy',camps.stock.goldCoin===initial);
        const original=Math.random;
        try{Math.random=()=>random;camps.hit(final,100000,true);}
        finally{Math.random=original;}
        const saved=JSON.parse(localStorage.getItem('tsuventure_camps_v1'));
        check('A clear awards '+expected+' coins and saves the exact balance',
            camps.stock.goldCoin===initial+expected&&saved.stock.goldCoin===initial+expected);
        check('One chest and one payout per clear',
            camps.drops.filter(drop=>drop.item.actor.camp===camp).length===1&&
            !camps.hit(final,100000,true)&&camps.stock.goldCoin===initial+expected&&camp.respawnAt>Date.now());
    }
    return {checks,views};
})()
