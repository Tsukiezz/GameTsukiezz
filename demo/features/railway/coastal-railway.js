const coastalGroundStations=new Set([
    'Ga Bán Đảo Trắng','Ga Kim Tự Tháp','Ga Eo Biển Tsukiezz','Ga Cồn Cát',
    'Ga Bờ Bắc','Ga Vịnh Đá','Ga Vách Trăng','Ga Bến Pha Lê','Ga Bờ Băng','Ga Bãi Sao Đông','Ga Bờ Đông',
    'Ga Cung Điện Băng','Ga Vườn Băng'
]);

/* Insert the coastal railway between two dry leads of the existing east line. */
async function extendCoastalRailway(services,paths,plans,height,waterAt,survey,rebuildTerrain){
    if(!window.whiteSea)return null;
    const [forward,reverse]=services,old=forward.points,back=reverse.points,n=old.length;
    const oldIndices=new Map(old.map((p,i)=>[p,i]));
    const east=paths.filter(path=>path.lineId===forward.id&&path.points[0].x>2990&&
        path.points.at(-1).x>2990&&Math.min(path.points[0].z,path.points.at(-1).z)<-2920&&
        Math.max(path.points[0].z,path.points.at(-1).z)>-1600)
        .sort((a,b)=>b.points.length-a.points.length)[0];
    if(!east)throw Error('The east railway has no coastal connection corridor');
    function dryApproach(index){
        for(const offset of [-14,-7,0,7,14]){
            const a=old[index+offset],b=back[n-1-index-offset];
            if(!a||!b||[a,b].some(p=>waterAt(p.x,p.z)!==null||whiteSea.straitAt(p.x,p.z)))return false;
        }
        return true;
    }
    function lead(z){
        let best=null,score=Infinity;
        for(const p of east.points){
            const index=oldIndices.get(p);
            const d=Math.abs(p.z-z);
            if(index!==undefined&&d<score&&dryApproach(index)){best=index;score=d;}
        }
        return best;
    }
    const south=lead(-1440),north=lead(-2690);
    if(south===null||north===null||Math.abs(south-north)<150)throw Error('The coastal railway needs two dry approaches');
    const first=Math.min(south,north),last=Math.max(south,north);
    if(plans.some(p=>p.routeIndex>first&&p.routeIndex<last))throw Error('The coastal connection would replace an existing station');
    const southPoint=old[south],northPoint=old[north],southFirst=south===first;
    const leadVector=(i,sign)=>old[i+sign*12].clone().sub(old[i-sign*12]).setY(0).normalize();
    const southLead=southPoint.clone().addScaledVector(leadVector(south,southFirst?1:-1),185);
    const northLead=northPoint.clone().addScaledVector(leadVector(north,southFirst?-1:1),185);
    const palace=window.icePalace?.center;
    const px=palace?.x??1910,pz=palace?.z??3610;
    const northPalaceRail=pz-183,southPalaceRail=pz+308,eastPalaceRail=px+520,westPalaceRail=px-450;
    const corners=[
        southPoint,southLead,new THREE.Vector3(3780,0,southLead.z),
        ...[[3780,720],[4190,720],[4190,2010],[3820,2010],[3820,3870],
            [eastPalaceRail,3870],[eastPalaceRail,northPalaceRail],[westPalaceRail,northPalaceRail],
            [westPalaceRail,southPalaceRail],[px+290,southPalaceRail],[px+290,4230],[-750,4230],[-750,3720],[-2430,3720],
            [-2430,4190],[-4020,4190],[-4020,1810],[-3670,1810],
            [-3670,-490],[-4070,-490],[-4070,-3930],[-2260,-3930],
            [-2260,-3620],[-510,-3620],[-510,-4150],[1710,-4150],[1710,-3710],
            [3150,-3710],[3510,-3815],[4320,-3815],[4330,northLead.z]].map(([x,z])=>new THREE.Vector3(x,0,z)),
        northLead,northPoint
    ];
    if(!southFirst)corners.reverse();
    const line=corners.map(p=>p.clone().setY(0)),curves=new THREE.CurvePath();
    let prev=line[0];
    for(let i=1;i<line.length-1;i++){
        const node=line[i],a=line[i-1],b=line[i+1];
        const radius=Math.min(125,node.distanceTo(a)*.45,node.distanceTo(b)*.45);
        const enter=node.clone().lerp(a,radius/node.distanceTo(a)),exit=node.clone().lerp(b,radius/node.distanceTo(b));
        curves.add(new THREE.LineCurve3(prev,enter));curves.add(new THREE.QuadraticBezierCurve3(enter,node,exit));prev=exit;
    }
    curves.add(new THREE.LineCurve3(prev,line.at(-1)));
    const samples=[];
    for(const curve of curves.curves){
        const count=Math.max(1,Math.ceil(curve.getLength()/2));
        for(let i=0;i<count;i++)samples.push(curve.getPointAt(i/count));
    }
    samples.push(line.at(-1));
    const total=samples.length,a=old[first],b=old[last],ra=back[n-1-first],rb=back[n-1-last],opposite=[],elevations=[];
    const pointsByStation=new Map(plans.map(p=>[p,old[p.routeIndex]]));
    const blend=THREE.MathUtils.smoothstep;
    function requiredElevation(i,p,q,normal){
        let y=-Infinity;
        for(const t of [p,q])for(const s of [-5,0,5]){
            const x=t.x+normal.x*s,z=t.z+normal.z*s,w=waterAt(x,z);
            const strait=whiteSea.straitAt(x,z);
            y=Math.max(y,height(x,z)+.25,strait?strait.y+11:w===null?-Infinity:w+6.75);
        }
        const desert=whiteSea.desertCenter;
        if(i<340||i>total-340||Math.hypot(p.x-desert.x,p.z-desert.y)<430){
            for(const t of [p,q]){
                const obstacle=survey.top(t.x,t.z,4,y+7.2,y+.5);
                if(Number.isFinite(obstacle))y=Math.max(y,obstacle+1.5);
            }
        }
        return y;
    }
    const normals=[];
    for(let i=0;i<total;i++){
        if(gameBoot.shouldYield())await gameBoot.yield();
        const p=samples[i],d=samples[Math.min(total-1,i+1)].clone().sub(samples[Math.max(0,i-1)]).normalize();
        const normal=new THREE.Vector3(-d.z,0,d.x),offset=normal.clone().multiplyScalar(18);
        if(i<50)offset.lerp(ra.clone().sub(a).setY(0),1-blend(i,0,50));
        if(i>=total-50)offset.lerp(rb.clone().sub(b).setY(0),1-blend(total-1-i,0,50));
        const q=p.clone().add(offset);opposite.push(q);
        normals.push(normal);
        elevations.push(requiredElevation(i,p,q,normal));
    }
    elevations[0]=Math.max(a.y,ra.y);elevations[total-1]=Math.max(b.y,rb.y);
    const stations=[
        ['Ga Bờ Đông',[3780,-600]],['Ga Hải Đăng Đông',[4190,1440]],
        ['Ga Bãi Sao Đông',[3820,2950]],['Ga Bờ Băng',[3010,3870]],
        ['Ga Cung Điện Băng',[px,northPalaceRail]],['Ga Vườn Băng',[px,southPalaceRail]],
        ['Ga Vịnh Trắng',[780,4230]],['Ga Bến Pha Lê',[-1600,3720]],
        ['Ga Mũi Băng Tây',[-3340,4190]],['Ga Vách Trăng',[-4020,2910]],
        ['Ga Bờ Gió Tây',[-3670,570]],['Ga Vịnh Đá',[-4070,-2040]],
        ['Ga Hải Đăng Bắc',[-3270,-3930]],['Ga Bờ Bắc',[-1400,-3620]],
        ['Ga Cửa Sông Bắc',[620,-4150]],['Ga Cồn Cát',[3160,-3710]],
        ['Ga Eo Biển Tsukiezz',[1720,-3990]],['Ga Kim Tự Tháp',whiteSea.pyramidStation.toArray()],
        ['Ga Bán Đảo Trắng',[3860,-3815]]
    ],selected=[];
    for(const [name,[x,z]] of stations){
        let site=null;
        for(let i=48;i<total-48;i+=2){
            if(gameBoot.shouldYield())await gameBoot.yield();
            const p=samples[i],distance=Math.hypot(p.x-x,p.z-z);
            if(distance>410||selected.some(t=>t.p.distanceTo(p)<210))continue;
            const before=samples[i-38],after=samples[i+38],tangent=after.clone().sub(before).normalize();
            if(Math.abs(tangent.x*(p.z-before.z)-tangent.z*(p.x-before.x))>.07)continue;
            if(Math.abs(tangent.dot(samples[i+1].clone().sub(p).normalize()))<.9999)continue;
            const normal=new THREE.Vector3(tangent.z,0,-tangent.x),heights=[];
            let wet=false;
            for(const dz of [-72,-48,0,48,72])for(const dx of [-29,-18,0,14,30]){
                const q=p.clone().addScaledVector(tangent,dz).addScaledVector(normal,dx);
                if(waterAt(q.x,q.z)!==null)wet=true;
                heights.push(height(q.x,q.z));
            }
            if(wet)continue;
            const low=Math.min(...heights),high=Math.max(...heights),score=distance+(high-low)*95;
            const level=Math.max(...elevations.slice(i-35,i+36),high+.21);
            const maxRise=name==='Ga Kim Tự Tháp'?4.5:2.6;
            if(level-low>maxRise||site&&site.score<=score)continue;
            const flushYard=coastalGroundStations.has(name);
            const yardY=flushYard?heights.sort((a,b)=>a-b)[Math.floor(heights.length/2)]:null;
            site={p,i,tangent,normal,low,high,level,score,name,flushYard,yardY};
        }
        if(site)selected.push(site);
    }
    const yards=selected.filter(site=>site.flushYard);
    const terrain=whiteSea.terrain.geometry,positions=terrain.attributes.position;
    for(let i=0;i<positions.count;i++){
        if(gameBoot.shouldYield())await gameBoot.yield();
        const x=positions.getX(i),z=positions.getZ(i),y=positions.getY(i);
        if(y<=whiteSea.waterY+.25)continue;
        for(const site of yards){
            const dx=x-site.p.x,dz=z-site.p.z;
            if(Math.abs(dx)>155||Math.abs(dz)>155)continue;
            const along=dx*site.tangent.x+dz*site.tangent.z,across=dx*site.normal.x+dz*site.normal.z;
            const weight=1-Math.max(blend(Math.abs(along),91,128),blend(Math.abs(across+3),43,66));
            if(weight>0)positions.setY(i,THREE.MathUtils.lerp(y,site.yardY,weight));
        }
    }
    positions.needsUpdate=true;terrain.computeVertexNormals();terrain.computeBoundingSphere();
    await rebuildTerrain();
    for(const site of yards){
        site.level=site.yardY+.25;
        for(let i=site.i-75;i<=site.i+75;i++){
            const p=samples[i];
            if(p)elevations[i]=requiredElevation(i,p,opposite[i],normals[i]);
        }
    }
    elevations[0]=Math.max(a.y,ra.y);elevations[total-1]=Math.max(b.y,rb.y);
    const grade=.19;
    for(let pass=0;pass<8;pass++){
        for(const {i,level} of selected){
            const y=Math.max(level,...elevations.slice(i-35,i+36));
            for(let j=i-35;j<=i+35;j++)elevations[j]=y;
        }
        for(const dir of [1,-1])for(let i=dir>0?1:total-2;i>0&&i<total-1;i+=dir)
            elevations[i]=Math.max(elevations[i],elevations[i-dir]-grade*samples[i].distanceTo(samples[i-dir]));
    }
    for(let i=1;i<total-1;i++){
        for(const [p,id] of [[samples[i],forward.id],[opposite[i],reverse.id]]){
            p.y=elevations[i];p.lineId=id;p.terrainMode=p.y-height(p.x,p.z)>1.05?'bridge':'ground';
        }
    }
    const forwardPoints=[a,...samples.slice(1,-1),b],returnPoints=[rb,...opposite.slice(1,-1).reverse(),ra];
    const pathFirst=east.points.indexOf(a),pathLast=east.points.indexOf(b);
    if(pathFirst<0||pathLast<0)throw Error('Coastal rail render corridor lost its survey anchors');
    east.points.splice(Math.min(pathFirst,pathLast),Math.abs(pathLast-pathFirst)+1,...(pathFirst<pathLast?forwardPoints:[...forwardPoints].reverse()));
    old.splice(first,last-first+1,...forwardPoints);
    back.splice(n-1-last,last-first+1,...returnPoints);
    const backPath=paths.find(path=>path.lineId===reverse.id);
    backPath.points=[...back,back[0]];
    const indices=new Map(old.map((p,i)=>[p,i]));
    for(const plan of plans){plan.routeIndex=indices.get(pointsByStation.get(plan));plan.index=plan.routeIndex;}
    for(const site of selected){
        const {p,name,tangent,low,high,flushYard,yardY}=site,routeIndex=indices.get(p);
        const grounded=p.y-(yardY??high)<1.05;
        plans.push({name,center:p.clone(),grade:yardY??high,nativeSite:{low,high,median:(high+low)/2},
            routeIndex,index:routeIndex,lineId:forward.id,straight:true,grounded,
            flushYard,yaw:Math.atan2(tangent.x,tangent.z),
            groundAudit:{eligible:true,oldY:p.y,newY:p.y,lowered:0,grounded,reason:flushYard?'coastal-ground-yard':'coastal-platform'}});
    }
    return {forwardPoints,returnPoints,stations:selected.map(s=>s.name),first:a,last:b};
}
