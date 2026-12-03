(()=>{
    const checks=[],views={};
    const check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const cave=undergroundNetwork;
    const position=p=>{playerGroup.position.copy(p);currentGroundY=p.y;isGrounded=true;jumpY=jumpVelocityY=0;};
    const railway=moonRailway;
    check('The startup railway index preserves both tracks, stops, and the six active trains',
        railway.trains.length===6&&railway.stations.length>70&&railway.reversePlatforms.length>70&&
        railway.points.every(p=>Number.isFinite(p.y))&&
        railway.networkPaths.some(p=>p.lineId==='return')&&railway.networkPaths.some(p=>p.lineId==='red'),
        {stations:railway.stations.length,reverse:railway.reversePlatforms.length,trains:railway.trains.length});
    const graph=cave.nodes.map(()=>[]);
    for(const {a,b} of cave.links){graph[a].push(b);graph[b].push(a);}
    const visited=new Set([0]),queue=[0];
    for(let i=0;i<queue.length;i++)for(const neighbor of graph[queue[i]])
        if(!visited.has(neighbor)){visited.add(neighbor);queue.push(neighbor);}
    check('Cave graph connects every junction across the expanded White Sea map',
        visited.size===cave.nodes.length&&cave.nodes.length===225&&
        ['x','z'].every(axis=>[-1,1].every(side=>cave.nodes.some(p=>p[axis]*side>whiteSea.half-320))),
        {junctions:cave.nodes.length,entrances:cave.entrances.length,links:cave.links.length});
    const cellKey=p=>{
        const q=cave.unwarp(p.x,p.z);
        return Math.floor(q.x/cave.cell)+','+Math.floor(q.z/cave.cell);
    };
    const start=cellKey(cave.nodes[0]),rockRoute=[start],walkable=new Set(rockRoute);
    for(let i=0;i<rockRoute.length;i++){
        const {x,z}=cave.tiles.get(rockRoute[i]);
        for(const next of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
            const key=next.join(',');
            if(cave.tiles.has(key)&&!walkable.has(key)){walkable.add(key);rockRoute.push(key);}
        }
    }
    check('Excavated tiles form real routes between all 225 junctions',cave.nodes.every(p=>walkable.has(cellKey(p))),walkable.size);
    check('Outer entrances connect dry ground to matching underground junctions',
        ['x','z'].every(axis=>[-1,1].every(side=>cave.entrances.some(e=>e.spot[axis]*side>worldExpansion.half)))&&
        cave.entrances.every(e=>e.walkPoints?.length>3&&cave.occupied(e.landing.x,e.landing.z)),
        cave.entrances.map(e=>[Math.round(e.spot.x),Math.round(e.spot.z)]));
    check('Full cave rock geometry stays unloaded until entering a mine',
        cave.chunks.length>100&&cave.chunks.every(chunk=>!chunk.mesh));
    const ore=cave.deposits.find(d=>d.item.kind==='oil');
    const raw=JSON.stringify(cave.rawStock);
    position(ore.item.pos);
    cave.update(0);
    check('Only the nearby cave is meshed on entry',
        cave.chunks.some(chunk=>chunk.mesh?.visible)&&cave.chunks.filter(chunk=>chunk.mesh).length<cave.chunks.length/4);
    gearSystem.unequipPick();
    cave.interact(ore.item);
    for(let i=0;i<45;i++)cave.update(.1);
    check('Ore cannot be collected without an equipped pickaxe',!ore.item.collected&&JSON.stringify(cave.rawStock)===raw);
    const cache=cave.chests.find(c=>!c.item.collected);
    position(cache.item.pos);
    check('Cave chests grant only supplies, leaving raw ore unchanged',
        cave.chests.every(c=>c.loot.every(([item])=>!item.startsWith('ore:')))&&
        cave.interact(cache.item)&&cache.item.collected&&JSON.stringify(cave.rawStock)===raw);
    gearSystem.grantCommon(1);
    gearSystem.equipPick(true);
    const before=cave.rawStock.oil,initialSite=ore.site;
    position(ore.item.pos);
    cave.interact(ore.item);
    for(let i=0;i<19;i++)cave.update(.05);
    check('Mining a natural vein gives raw ore and reserves a new growth site',
        cave.rawStock.oil===before+ore.item.quantity&&ore.item.collected&&ore.site!==initialSite);

    const guardian=forestGuardian, heart=()=>monsterCamps.stock.forestHeart;
    position(guardian.position.clone().add(new THREE.Vector3(3,0,0)));
    guardian.hit(100000,true);
    const defeated=JSON.parse(localStorage.getItem('tsuventure_encounters_v1')).forest_guardian;
    check('Forest Guardian gives its unique heart on the first defeat',guardian.health===0&&heart()===1);
    monsterCamps.spend('forestHeart',1);
    monsterRevivals.update(defeated-1);
    check('Forest Guardian remains dead until the hour ends',guardian.health===0);
    monsterRevivals.update(Date.now()+monsterRevivals.delay+1);
    check('Forest Guardian revives with full HP and active collision',
        guardian.health===10000&&guardian.state==='tree'&&!guardian.collider.disabled);
    guardian.hit(100000,true);
    const saved=JSON.parse(localStorage.getItem('tsuventure_encounters_v1'));
    check('A second Forest Guardian defeat never grants another heart',guardian.health===0&&heart()===0&&saved.forest_guardian>Date.now());

    const camp=monsterCamps.camps.find(c=>!c.suspended);
    position(camp.center);
    const balance=()=>monsterCamps.stock.goldCoin;
    const coins=balance();
    for(const actor of camp.actors)monsterCamps.hit(actor,100000,true);
    check('First camp clear awards 1–5 coins and one chest',balance()-coins>=1&&balance()-coins<=5&&
        monsterCamps.drops.filter(drop=>drop.item.actor.camp===camp).length===1);
    monsterCamps.update(0);
    check('Camp UI hides the respawn countdown',document.getElementById('camp-encounter').textContent.includes('Đã dọn sạch')&&
        !/\d+:\d+/.test(document.getElementById('camp-encounter').textContent));
    const after=balance();
    monsterCamps.refresh(camp.respawnAt);
    check('Cleared camps revive at one hour while preserving the first chest',
        monsterCamps.respawnMs===3600000&&camp.actors.every(a=>a.health===a.maxHealth)&&
        monsterCamps.drops.filter(drop=>drop.item.actor.camp===camp).length===1);
    for(const actor of camp.actors)monsterCamps.hit(actor,100000,true);
    check('Repeat camp clears award no additional chest or coins',balance()===after&&
        monsterCamps.drops.filter(drop=>drop.item.actor.camp===camp).length===1);
    for(const [library,kind,expected] of [['space_sabertooth','sabertooth',8.4],['speed_wolf','speed_wolf',6],
        ['santa_claus','santa',4],['flying_reindeer','reindeer',2.2]]){
        const actor=creatureRefresh.actors.find(a=>a.kit.root.userData.blenderCreature===kind);
        const data=CREATURE_STUDIO_DATA.models[kind];
        let min=Infinity,max=-Infinity;
        for(const {p} of Object.values(data.parts))for(let i=1;i<p.length;i+=3){
            min=Math.min(min,p[i]);max=Math.max(max,p[i]);
        }
        const height=(max-min)*actor.kit.root.scale.y;
        check('Blender model, complete authored head and scale for '+kind,
            Math.abs(height-expected)<.03&&data.triangles>=3000&&data.triangles<7000&&
            actor.kit.legs.length>=2&&creatureMotionRig(kind)===data&&
            actor.kit.rig.head.children[0].geometry.attributes.position.count===data.parts.head.p.length/3,{height});
        const portrait=libraryPreviews.get(library);
        check('Library portrait renders for '+kind,portrait?.startsWith('data:image/png'));
        if(portrait)views[kind]=portrait;
    }
    return {checks,views,timing:{readyMs:gameBoot.state.readyAt,
        firstPaint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
        heartbeatDelay:gameBoot.state.maxHeartbeatDelay,
        slowest:gameBoot.state.steps.slice().sort((a,b)=>b.ms-a.ms).slice(0,5)},
        captures:{lobby:'returnToHome()'}};
})()
