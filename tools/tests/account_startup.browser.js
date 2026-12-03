(async()=>{
    const checks=[],check=(name,ok,detail)=>checks.push({name,ok:Boolean(ok),detail});
    const response=await fetch('/api/auth/me'),account=await response.json();
    check('Game is running under the authenticated account',response.ok&&tsuventureAccount.user.id===account.user.id);
    check('All routes, both directions and stations survive prepared route loading',
        moonRailway.trains.length===6&&moonRailway.stations.length===87&&moonRailway.reversePlatforms.length===87&&
        moonRailway.points.every(point=>Number.isFinite(point.y)));
    const before=tsuventureAccount.revision;
    const probe=Date.now();
    localStorage.setItem('tsuventure_account_native_test',JSON.stringify({passed:true,probe}));
    await tsuventureAccount.save();
    const stored=await(await fetch('/api/save')).json();
    check('Playing in the EXE writes this account progress to SQL Server',
        stored.revision>before&&JSON.parse(stored.values.tsuventure_account_native_test).probe===probe);
    const early=performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    const shape=JSON.stringify({routes:moonRailway.services.map(s=>({id:s.id,points:s.points.map(p=>[p.x,p.y,p.z,p.terrainMode])})),
        stations:moonRailway.stationPlans.map(p=>[p.name,p.center.toArray(),p.trackY]),
        terminal:window.grandTerminalPlan.center.toArray()});
    const geometryHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(shape)))).map(n=>n.toString(16).padStart(2,'0')).join('');
    return {checks,timing:{readyMs:gameBoot.state.readyAt,firstPaint:early,
        cachedRoutes:gameBoot.state.preparedRoutes||0,preparedWorld:Boolean(gameBoot.state.preparedRailway),geometryHash,
        slowest:gameBoot.state.steps.slice().sort((a,b)=>b.ms-a.ms).slice(0,6)},
        assets:{'route-cache.js':'window.RAILWAY_ROUTE_CACHE='+JSON.stringify(RAILWAY_ROUTE_CACHE)+';\n',
            ...(gameBoot.railwayBuildData?{'railway-plan.json':gameBoot.railwayBuildData}:{})},
        captures:{lobby:'returnToHome()'}};
})()
