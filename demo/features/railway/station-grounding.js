const groundYardNames=new Set(['Ga Viễn Du 4','Ga Hồ Băng']);
const infieldVillageNames=new Set([
    'Ga Làng Trăng Khuyết Tây','Ga Làng Thạch Nguyệt Tây','Ga Làng Vân Đỉnh Tây',
    'Ga Làng Sao Bạc Tây','Ga Làng Sương Lam Tây','Ga Làng Tinh Thạch Tây','Ga Làng Nguyệt Quế Tây',
    'Ga Làng Vân Đỉnh Tây Thượng','Ga Làng Sao Bạc Tây Thượng',
    'Ga Làng Tinh Thạch Tây Thượng','Ga Làng Nguyệt Quế Tây Thượng'
]);
const groundTransferNames=new Set([...groundYardNames,...infieldVillageNames,'Ga Làng Thạch Nguyệt Đông Thượng']);

/* The two low yards get a shared grade. At steep west stations the opposite
   platform uses the shoulder BETWEEN the rails instead of the outer cliff. */
async function fitRequestedStationYards(services,plans,meshes,height,waterAt,survey,rebuild){
    const yards=plans.filter(p=>groundYardNames.has(p.name)||infieldVillageNames.has(p.name));
    const low=yards.filter(p=>groundYardNames.has(p.name));
    const iceLake=low.find(p=>p.name==='Ga Hồ Băng');
    if(iceLake){
        // Leave room for the approach to climb toward the ice plateau at its
        // existing grade. The stop stays on the same straight, dry shore.
        const lane=services.find(s=>s.id===iceLake.lineId);
        const target=iceLake.center.clone().add(new THREE.Vector3(30,0,0));
        const index=lane.points.findIndex(p=>Math.hypot(p.x-target.x,p.z-target.z)<1&&waterAt(p.x,p.z)===null);
        if(index>=0){iceLake.routeIndex=index;iceLake.center.copy(lane.points[index]);}
    }
    for(const plan of yards){
        plan.infield=infieldVillageNames.has(plan.name);
        plan.yardY=plan.infield?services[0].points[plan.routeIndex].y-.15:plan.nativeSite.high;
    }
    async function gradeTerrain(onlyLow=false){
        for(const mesh of meshes){
            const positions=mesh.geometry.attributes.position,inverse=mesh.matrixWorld.clone().invert();
            let touched=false;
            for(let i=0;i<positions.count;i++){
                if(gameBoot.shouldYield())await gameBoot.yield();
                const v=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
                for(const plan of onlyLow?low:yards){
                    const dx=v.x-plan.center.x,dz=v.z-plan.center.z;
                    if(Math.abs(dx)>130||Math.abs(dz)>130)continue;
                    const c=Math.cos(plan.yaw),s=Math.sin(plan.yaw),x=dx*c-dz*s,z=dx*s+dz*c;
                    const edge=plan.infield
                        ?Math.max(THREE.MathUtils.smoothstep(Math.abs(x+5),15,21),THREE.MathUtils.smoothstep(Math.abs(z),47,65))
                        :Math.max(THREE.MathUtils.smoothstep(Math.abs(x+1),38,60),THREE.MathUtils.smoothstep(Math.abs(z),86,114));
                    if(edge>=1||waterAt(v.x,v.z)!==null)continue;
                    const y=plan.infield?Math.max(v.y,plan.yardY):plan.yardY;
                    if(Math.abs(y-v.y)<.001)continue;
                    v.y=THREE.MathUtils.lerp(y,v.y,edge);
                    const q=v.clone().applyMatrix4(inverse);
                    positions.setXYZ(i,q.x,q.y,q.z);touched=true;
                }
            }
            if(touched){
                positions.needsUpdate=true;mesh.geometry.computeVertexNormals();
                mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
            }
        }
        await rebuild();
    }
    await gradeTerrain();
    const cores=new Map(low.map(plan=>[plan,[]])),lanes=[];
    for(const service of services){
        const ps=service.points,n=ps.length,active=new Uint8Array(n),values=ps.map(p=>p.y);
        for(const plan of low){
            let center=0,best=Infinity;
            for(let i=0;i<n;i++){const p=ps[i],d=Math.hypot(p.x-plan.center.x,p.z-plan.center.z);if(d<best){best=d;center=i;}}
            const core=new Set(),span=plan.name==='Ga Hồ Băng'?560:330;
            for(const dir of [-1,1]){
                let index=center,distance=0;
                while(distance<span){
                    if(gameBoot.shouldYield())await gameBoot.yield();
                    const p=ps[index],next=(index+dir+n)%n;
                    const water=waterAt(p.x,p.z),floor=height.maxOverRect(p.x,p.z,4)+.12;
                    let required=Math.max(floor,water===null?-Infinity:water+6.5);
                    const obstruction=survey.top(p.x,p.z,3,required+7.2,required+.35);
                    if(Number.isFinite(obstruction))required=Math.max(required,obstruction+1.5);
                    values[index]=Math.min(values[index],required);
                    active[index]=1;
                    if(distance<=64)core.add(index);
                    distance+=Math.hypot(ps[next].x-p.x,ps[next].z-p.z);index=next;
                }
            }
            cores.get(plan).push({values,core,ps,center});
        }
        lanes.push({ps,active,values});
    }
    for(let pass=0;pass<24;pass++){
        let changed=false;
        for(const groups of cores.values()){
            const level=Math.max(...groups.flatMap(({values,core})=>[...core].map(i=>values[i])));
            for(const {values,core} of groups)for(const i of core)if(values[i]<level-1e-6){values[i]=level;changed=true;}
        }
        for(const {ps,active,values} of lanes)for(const dir of [-1,1]){
            const n=ps.length;
            for(let k=0;k<n;k++){
                const i=(k*dir+n)%n,j=(i+dir+n)%n;
                if(!active[j])continue;
                const floor=values[i]-.32*Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z);
                if(values[j]<floor-1e-6){values[j]=floor;changed=true;}
            }
        }
        if(!changed)break;
    }
    for(const {ps,active,values} of lanes)for(let i=0;i<ps.length;i++)if(active[i])ps[i].y=values[i];
    for(const plan of low){
        const {ps,center}=cores.get(plan)[0],y=ps[center].y;
        plan.yardY=y-.15;plan.grounded=true;plan.lowApproach=true;plan.grade=plan.yardY;
        Object.assign(plan.groundAudit,{newY:y,grounded:true,lowApproach:true,reason:'shared-ground-yard',lowered:plan.groundAudit.oldY-y});
    }
    await gradeTerrain(true);
    for(const plan of low)for(const [lane,{ps,center}] of cores.get(plan).entries()){
        const approach=plan.groundAudit.approaches.find(a=>a.line===services[lane].id);
        const p=ps[center],ground=height(p.x,p.z);
        if(approach)Object.assign(approach,{index:center,y:p.y,ground,gap:p.y-ground,lowered:approach.lowered+approach.y-p.y});
    }
}

/* Retain original terrain while station pads and rail embankments are built. */
function captureStationTerrain(meshes,terrainCells,fallback){
    const cells=new Map(terrainCells),originals=meshes.map(mesh=>({mesh,positions:mesh.geometry.attributes.position.array.slice()})),cache=new Map(),rectCache=new Map(),cell=32;
    function height(x,z){const key=x.toFixed(3)+','+z.toFixed(3);if(cache.has(key))return cache.get(key);let top=-Infinity;for(const {a,b,c,den} of cells.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[]){const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den,w=1-u-v;if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6)top=Math.max(top,u*a.y+v*b.y+w*c.y);}if(!Number.isFinite(top))top=fallback(x,z);cache.set(key,top);return top;}
    function maximum(x,z,radius=7){const key=x.toFixed(2)+','+z.toFixed(2)+','+radius;if(rectCache.has(key))return rectCache.get(key);let top=-Infinity;const seen=new Set();for(let a=Math.floor((x-radius)/cell);a<=Math.floor((x+radius)/cell);a++)for(let b=Math.floor((z-radius)/cell);b<=Math.floor((z+radius)/cell);b++)for(const triangle of cells.get(a+','+b)||[]){if(seen.has(triangle))continue;seen.add(triangle);let poly=[triangle.a,triangle.b,triangle.c];for(const [axis,limit,sign] of [['x',x-radius,1],['x',x+radius,-1],['z',z-radius,1],['z',z+radius,-1]]){const next=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],d=(p[axis]-limit)*sign,e=(q[axis]-limit)*sign;if(d>=0)next.push(p);if((d>=0)!==(e>=0))next.push(p.clone().lerp(q,d/(d-e)));}poly=next;if(!poly.length)break;}for(const p of poly)top=Math.max(top,p.y);}if(!Number.isFinite(top))top=height(x,z);rectCache.set(key,top);return top;}
    async function restore(services,plans,oldProfiles){
        const grid=new Map(),changedGrid=new Set(),padGrid=new Map(),size=64;
        for(const p of plans.filter(p=>p.lowApproach)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let x=Math.floor((p.center.x-120)/size);x<=Math.floor((p.center.x+120)/size);x++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let z=Math.floor((p.center.z-120)/size);z<=Math.floor((p.center.z+120)/size);z++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const key=x+','+z;if(!padGrid.has(key))padGrid.set(key,[]);padGrid.get(key).push(p);}}}
        for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const ps=services[k].points;for(let i=0;i<ps.length;i+=2){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const a=ps[i],j=(i+2)%ps.length,b=ps[j],lowered=oldProfiles[k][i]-a.y>.01||oldProfiles[k][j]-b.y>.01;for(let x=Math.floor((Math.min(a.x,b.x)-100)/size);x<=Math.floor((Math.max(a.x,b.x)+100)/size);x++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let z=Math.floor((Math.min(a.z,b.z)-100)/size);z<=Math.floor((Math.max(a.z,b.z)+100)/size);z++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push({a,b,locked:Boolean(services[k].stationGroundLocks[i]||services[k].stationGroundLocks[j])});if(lowered)changedGrid.add(key);}}}}
        let changes=0;
        for(const {mesh,positions} of originals){if(window.gameBoot.shouldYield())await window.gameBoot.yield();mesh.updateWorldMatrix(true,false);const inverse=mesh.matrixWorld.clone().invert(),attribute=mesh.geometry.attributes.position;let touched=false;
            for(let i=0;i<attribute.count;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const current=new THREE.Vector3().fromBufferAttribute(attribute,i).applyMatrix4(mesh.matrixWorld),key=Math.floor(current.x/size)+','+Math.floor(current.z/size);if(!changedGrid.has(key)&&!padGrid.has(key)||window.westernHighlands?.villages.some(v=>Math.hypot(current.x-v.center.x,current.z-v.center.z)<70))continue;const original=new THREE.Vector3(positions[i*3],positions[i*3+1],positions[i*3+2]).applyMatrix4(mesh.matrixWorld);if(!changedGrid.has(key))original.copy(current);let affected=padGrid.has(key),bed=Infinity,protectedBend=false;
                for(const {a,b,locked} of grid.get(key)||[]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const dx=b.x-a.x,dz=b.z-a.z,t=THREE.MathUtils.clamp(((current.x-a.x)*dx+(current.z-a.z)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(current.x-a.x-t*dx,current.z-a.z-t*dz);if(d>96)continue;affected=true;if(locked&&d<32)protectedBend=true;if(d<=58&&a.terrainMode==='ground'&&b.terrainMode==='ground')bed=Math.min(bed,THREE.MathUtils.lerp(original.y,a.y+(b.y-a.y)*t-.12,1-THREE.MathUtils.smoothstep(d,15,58)));}
                if(!affected)continue;let y=Number.isFinite(bed)?Math.max(original.y,bed):original.y;const river=window.worldExpansion?.nearest(current.x,current.z);if(river&&river.distance<river.width+78&&original.y<worldExpansion.waterY+5)y=original.y;
                else if(!protectedBend)for(const plan of padGrid.get(key)||[]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const q=current.clone().sub(plan.center).applyAxisAngle(new THREE.Vector3(0,1,0),-plan.yaw),paired=plan.center.x>=-2470,weight=1-Math.max(THREE.MathUtils.smoothstep(Math.abs(q.x-(paired?3:14)),paired?38:22,paired?62:48),THREE.MathUtils.smoothstep(Math.abs(q.z),paired?72:56,paired?100:78));if(weight>0)y=THREE.MathUtils.lerp(y,plan.grade,weight);}
                if(Math.abs(y-current.y)>.001){current.y=y;current.applyMatrix4(inverse);attribute.setXYZ(i,current.x,current.y,current.z);changes++;touched=true;}
            }
            if(touched){attribute.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();}
        }
        return changes;
    }
    return {height,maximum,restore,dispose(){cells.clear();originals.length=0;cache.clear();rectCache.clear();}};
}

/* Lower clear station approaches; river, rugged and obstructed bends stay anchored. */
async function groundUnneededStations(services,plans,native,waterAt,survey,refreshTerrain){
    const grade=.32,core=64,oldProfiles=services.map(s=>s.points.map(p=>p.y)),heights=oldProfiles.map(a=>[...a]),curves=[],groups=[],eligible=new Set(),moved=[];
    for(const plan of plans){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const s=plan.nativeSite;plan.groundAudit={eligible:Boolean(s&&s.high-s.low<=5),nativeLow:s?.low,nativeHigh:s?.high,oldY:plan.center.y,grounded:false};if(plan.groundAudit.eligible)eligible.add(plan);}
    for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();
        const ps=services[k].points,n=ps.length,locked=new Uint8Array(n),curve=new Uint8Array(n);
        for(let i=0;i<n;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const a=ps[i].clone().sub(ps[(i+n-4)%n]),b=ps[(i+4)%n].clone().sub(ps[i]);a.y=b.y=0;const length=(a.length()+b.length())/2,curvature=Math.acos(THREE.MathUtils.clamp(a.normalize().dot(b.normalize()),-1,1))/Math.max(.001,length);if(curvature>.001){const p=ps[i],floor=native.maximum(p.x,p.z,7),water=waterAt(p.x,p.z),rugged=floor-native.height(p.x,p.z)>1.5,obstacle=survey.top(p.x,p.z,3,floor+7.2,floor+.4);if(p.x<-2470||water!==null||rugged||Number.isFinite(obstacle))locked[i]=curve[i]=1;}}
        for(const plan of plans){if(window.gameBoot.shouldYield())await window.gameBoot.yield();let index=0,best=Infinity;for(let i=0;i<n;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const d=Math.hypot(ps[i].x-plan.center.x,ps[i].z-plan.center.z);if(d<best){best=d;index=i;}}if(best>90)continue;const ids=new Set([index]);for(const dir of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();let i=index,d=0;while(d<core){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const j=(i+dir+n)%n;d+=Math.hypot(ps[j].x-ps[i].x,ps[j].z-ps[i].z);if(d>core)break;ids.add(j);i=j;}}
            groups.push({k,plan,ids:[...ids],index});if(services[k].id===plan.lineId)plan.groundAudit.oldY=oldProfiles[k][index];if(!eligible.has(plan))for(const i of ids){if(window.gameBoot.shouldYield())await window.gameBoot.yield();locked[i]=1;}
        }
        curves.push(curve);services[k].stationGroundLocks=locked;
    }
    // Start from the native floor. The grade solver joins protected anchors;
    // an arbitrary descending ramp can otherwise intersect overhead tree crowns.
    for(const {k,plan,index} of groups){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(!eligible.has(plan))continue;const ps=services[k].points,n=ps.length,target=plan.nativeSite.high+.12,span=Math.min(1800,Math.max(plan.center.x<-2470?0:650,core+Math.max(0,oldProfiles[k][index]-target)/grade+100));heights[k][index]=Math.min(heights[k][index],target);
        for(const dir of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();let i=index,d=0;for(let count=0;count<n&&d<span;count++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const j=(i+dir+n)%n;d+=Math.hypot(ps[j].x-ps[i].x,ps[j].z-ps[i].z);if(!services[k].stationGroundLocks[j])heights[k][j]=Math.min(heights[k][j],(ps[j].x<-2470?target+Math.max(0,d-core)*grade:Math.max(target,native.maximum(ps[j].x,ps[j].z,7)+.12)));i=j;}}
    }
    // The terrain footprint includes shoulders; the obstacle envelope matches
    // the train body (half width 2.2m plus clearance), not the whole station.
    function waterClearance(p){let top=null;for(const dx of [-6,0,6])for(const dz of [-6,0,6]){const w=waterAt(p.x+dx,p.z+dz);if(w!==null)top=top===null?w:Math.max(top,w);}return top;}
    // Flattening and grade propagation can move a previously clear envelope
    // into an overhead obstacle. Recheck changed heights until the profile settles.
    let checked=heights.map(a=>new Float64Array(a.length).fill(NaN));
    async function clearOverhead(){let changed=false;for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let i=0;i<heights[k].length;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const p=services[k].points[i],y=heights[k][i];if(p.x<-2470||curves[k][i]||checked[k][i]===y)continue;checked[k][i]=y;const top=survey.top(p.x,p.z,3,y+6.8,y+.5);if(top>y+.5){heights[k][i]=top+1.5;changed=true;}}}return changed;}
    for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let i=0;i<heights[k].length;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();
        const p=services[k].points[i];if(services[k].stationGroundLocks[i]){heights[k][i]=oldProfiles[k][i];continue;}if(heights[k][i]>=oldProfiles[k][i]-.001)continue;
        const floor=native.maximum(p.x,p.z,7),water=waterClearance(p),obstacle=survey.top(p.x,p.z,p.x<-2470?7:3,heights[k][i]+7.2,heights[k][i]+.4),bound=Math.max(floor+.12,water===null?-Infinity:water+6.5,Number.isFinite(obstacle)?obstacle+1.5:-Infinity);heights[k][i]=Math.min(oldProfiles[k][i],Math.max(heights[k][i],bound));
    }}
    for(let pass=0;pass<40;pass++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();let changed=await clearOverhead();
        if(services.length===2){const a=heights[0],b=heights[1];for(let i=0;i<a.length;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(services[0].points[i].x<-2470){const j=b.length-1-i,y=Math.max(a[i],b[j]);if(y>a[i]+1e-6||y>b[j]+1e-6)changed=true;a[i]=b[j]=y;}}}
        for(const {k,ids} of groups){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const y=Math.max(...ids.map(i=>heights[k][i]));for(const i of ids){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(heights[k][i]<y-1e-6){heights[k][i]=y;changed=true;}}}
        for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const ps=services[k].points,n=ps.length;for(const dir of [1,-1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let t=0;t<n;t++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const i=(t*dir+n)%n,j=(i+dir+n)%n,y=heights[k][i]-grade*Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z);if(heights[k][j]<y-1e-6){heights[k][j]=y;changed=true;}}}}
        if(!changed)break;
    }
    let curveChanges=0,loweredPoints=0;
    for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let i=0;i<heights[k].length;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const p=services[k].points[i],y=Math.min(oldProfiles[k][i],heights[k][i]);if(curves[k][i]&&Math.abs(y-oldProfiles[k][i])>1e-5)curveChanges++;if(oldProfiles[k][i]-y>.01){loweredPoints++;p.y=y;const water=waterAt(p.x,p.z),obstacle=survey.top(p.x,p.z,3,y+7.2,y+.4);if(water===null&&!Number.isFinite(obstacle))p.terrainMode=p.x<-2470||y-native.height(p.x,p.z)<=1.05?'ground':'station-bridge';}else p.y=oldProfiles[k][i];}}
    for(const plan of plans){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const group=groups.find(g=>g.plan===plan&&services[g.k].id===plan.lineId)||groups.find(g=>g.plan===plan);const y=group?services[group.k].points[group.index].y:plan.center.y,audit=plan.groundAudit;audit.newY=y;audit.lowered=audit.oldY-y;audit.grounded=eligible.has(plan)&&y<=plan.nativeSite.high+.65;audit.reason=audit.grounded?'clear-ground':eligible.has(plan)?'preserve-curves-or-clearance':'rugged-terrain';audit.lowApproach=eligible.has(plan)&&y<=plan.nativeSite.high+3.5;plan.lowApproach=audit.lowApproach;if(audit.lowApproach){plan.grounded=true;plan.grade=y-.12;}if(audit.lowered>.05)moved.push(plan.name);}
    if(curveChanges)throw Error('Station lowering changed protected curves');
    const terrainChanges=await native.restore(services,plans,oldProfiles);native.dispose();
    // Coarse triangles can interpolate a nearby embankment into a lowered
    // straight. Lift only those straight samples; original curves are anchors.
    const actual=await refreshTerrain();let surfaceRepairs=0;checked=heights.map(a=>new Float64Array(a.length).fill(NaN));
    for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let i=0;i<heights[k].length;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();
        const p=services[k].points[i],bound=actual(p.x,p.z)+.12;
        heights[k][i]=p.y;
        if(bound>p.y+.001&&!curves[k][i]){heights[k][i]=bound;surfaceRepairs++;}
    }}
    // Paired station grading may have removed a small native ridge. Fit lowland
    // approaches to the rebuilt terrain too; retaining the pre-grading floor
    // would keep the opposite platform suspended over an already level yard.
    for(const {k,plan,index} of groups){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(!plan.lowApproach||plan.center.x<-2470)continue;const ps=services[k].points,n=ps.length;for(const dir of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();let i=index,d=0;for(let count=0;count<n&&d<650;count++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(!services[k].stationGroundLocks[i]){const p=ps[i],water=waterClearance(p),floor=actual.maxOverRect(p.x,p.z,7)+.12;heights[k][i]=Math.min(heights[k][i],Math.max(floor,water===null?-Infinity:water+6.5));}const j=(i+dir+n)%n;d+=Math.hypot(ps[j].x-ps[i].x,ps[j].z-ps[i].z);i=j;}}}
    for(let pass=0;pass<40;pass++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();let changed=await clearOverhead();
        for(const {k,ids} of groups){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const y=Math.max(...ids.map(i=>heights[k][i]));for(const i of ids){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(heights[k][i]<y-1e-6){heights[k][i]=y;changed=true;}}}
        for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const ps=services[k].points,n=ps.length;for(const dir of [1,-1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let t=0;t<n;t++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const i=(t*dir+n)%n,j=(i+dir+n)%n,y=heights[k][i]-grade*Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z);if(heights[k][j]<y-1e-6){heights[k][j]=y;changed=true;}}}}
        if(!changed)break;
    }
    for(let k=0;k<services.length;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let i=0;i<heights[k].length;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();services[k].points[i].y=curves[k][i]?oldProfiles[k][i]:heights[k][i];}}
    for(const service of services){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(const p of service.points){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(p.terrainMode==='ground'&&p.y-actual(p.x,p.z)>1.05)p.terrainMode='station-bridge';}}
    for(const plan of plans){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const g=groups.find(g=>g.plan===plan&&services[g.k].id===plan.lineId)||groups.find(g=>g.plan===plan);if(g){plan.groundAudit.newY=services[g.k].points[g.index].y;plan.groundAudit.lowered=plan.groundAudit.oldY-plan.groundAudit.newY;}
        plan.groundAudit.approaches=groups.filter(g=>g.plan===plan).map(g=>{const p=services[g.k].points[g.index];return {line:services[g.k].id,index:g.index,y:p.y,ground:actual(p.x,p.z),gap:p.y-actual(p.x,p.z),lowered:oldProfiles[g.k][g.index]-p.y,waterRequired:Math.max(-Infinity,...g.ids.map(i=>{const w=waterClearance(services[g.k].points[i]);return w===null?-Infinity:w+6.5;})),protectedAnchors:g.ids.filter(i=>services[g.k].stationGroundLocks[i]).length};});
    }

    return {surfaceRepairs,stations:plans.map(p=>({name:p.name,...p.groundAudit})),moved,loweredPoints,terrainChanges,curveChanges,protectedCurves:curves.reduce((n,a)=>n+a.reduce((sum,v)=>sum+v,0),0),maxGrade:grade};
}
