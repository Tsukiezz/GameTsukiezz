/* Runs the real standalone WinForms/WebView2 app; no Chrome automation process. */
const fs=require('fs'),path=require('path'),{spawn,execFileSync}=require('child_process'),assert=require('assert');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'.runtime/native-desktop/checks'),client=path.join(area,'client-'+Date.now());fs.mkdirSync(client,{recursive:true});
const exe=path.join(client,'Tsuventure.exe');fs.copyFileSync(path.join(root,'downloads/Tsuventure.exe'),exe);
const progress=path.join(client,'isolated-save.json'),profile=path.join(client,'isolated-profile'),port=Number(process.env.NATIVE_VERIFY_PORT||8896),debug=Number(process.env.NATIVE_VERIFY_DEBUG_PORT||9456);
fs.writeFileSync(progress,JSON.stringify({format:'tsuventure-save',version:1,values:{tsukiezz_graphics_profile:'low',tsuventure_native_probe:'preserved',tsuventure_gift_code_v1:JSON.stringify({claimed:true,unique:{wings:1,flashlight:1,ancientFragment:1}})}}));
if(process.env.NATIVE_VERIFY_SEED_FILE){const seed=JSON.parse(fs.readFileSync(progress));Object.assign(seed.values,JSON.parse(fs.readFileSync(path.resolve(root,process.env.NATIVE_VERIFY_SEED_FILE))));fs.writeFileSync(progress,JSON.stringify(seed));}
const checks=[],errors=[],requests=[];let child,ws,serial=0,pending=new Map();const pause=ms=>new Promise(r=>setTimeout(r,ms));
const check=(name,ok,detail)=>{checks.push({name,ok:!!ok,detail});console.log((ok?'PASS ':'FAIL ')+name);};
function cdp(method,params={}){const id=++serial;return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{pending.delete(id);reject(Error(method+' timeout'));},180000);pending.set(id,{resolve:r=>{clearTimeout(timeout);resolve(r)},reject});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
async function connect(){let pages,page;for(let i=0;i<100;i++){if(child.exitCode!==null)throw Error('Native test app exited before connecting: '+child.exitCode);try{pages=await(await fetch('http://127.0.0.1:'+debug+'/json')).json();page=pages.find(p=>p.type==='page'&&p.url.startsWith('http://127.0.0.1:'+port+'/'));if(page)break;}catch{}await pause(200);}assert(page,'WebView2 game document');ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);if(pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}};await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');for(let i=0;i<30&&!await evaluate('!!window.tsuventureDesktop');i++)await pause(100);}
async function ready(){let last=-1;for(let i=0;i<900;i++){if(child.exitCode!==null)throw Error('Native test app exited during loading: '+child.exitCode);const s=await evaluate('({ready:!!window.gameBoot?.ready,percent:window.gameBoot?.state?.percent,error:window.gameBoot?.state?.error,errorStack:window.gameBoot?.state?.errorStack})');if(s.error)throw Error(s.errorStack||s.error);if(s.percent!==last){last=s.percent;console.log('Loading '+last+'%');}if(s.ready)return;await pause(500);}throw Error('Native game boot timed out');}
async function start(){child=spawn(exe,['--host','--port',String(port),'--user-data-dir',profile,'--save-file',progress,'--test-debug-port',String(debug),'--cache-dir',path.join(area,'bundle-cache')],{cwd:client,windowsHide:false,stdio:'ignore',env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion'}});await connect();if(process.env.NATIVE_VERIFY_HIDE==='1')execFileSync('powershell',['-NoProfile','-Command',`Add-Type -Name TestWindow -Namespace Native -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int n);';$p=Get-Process -Id ${child.pid} -ErrorAction SilentlyContinue;if($p){[Native.TestWindow]::ShowWindow($p.MainWindowHandle,0)}`],{windowsHide:true});}
async function close(){if(ws?.readyState===1){await cdp('Runtime.evaluate',{expression:"chrome.webview.postMessage({type:'save',values:tsuventureDesktop.snapshot()})"});await pause(1100);}
 if(child&&!child.killed){execFileSync('powershell',['-NoProfile','-Command',`$p=Get-Process -Id ${child.pid} -ErrorAction SilentlyContinue;if($p){$null=$p.CloseMainWindow()}`],{windowsHide:true});for(let i=0;i<40&&child.exitCode===null;i++)await pause(100);if(child.exitCode===null)child.kill();}ws?.close();}
(async()=>{try{
 await start();await cdp('Emulation.setFocusEmulationEnabled',{enabled:true});check('Native app owns its window and WebView2 endpoint',!!ws&&child.exitCode===null);
 const version=await cdp('Browser.getVersion');check('Embedded engine is Microsoft WebView2',version.product.includes('Edg')||version.userAgent.includes('Edg'),version);
 check('Desktop bridge restores the isolated save',await evaluate("window.tsuventureDesktop?.host==='webview2'&&['preserved','after-play'].includes(localStorage.getItem('tsuventure_native_probe'))"));
 if(process.env.NATIVE_ACCOUNT_CREDENTIAL_FILE){
  const credentials=JSON.parse(fs.readFileSync(path.resolve(root,process.env.NATIVE_ACCOUNT_CREDENTIAL_FILE),'utf8'));
  check('Game login blocks world construction before authentication',await evaluate("!tsuventureAccount.user&&!gameBoot.ready&&!window.scene&&!document.getElementById('account-screen').hidden"));
  await evaluate(`(()=>{const form=document.getElementById('account-form');form.elements.username.value=${JSON.stringify(credentials.username)};form.elements.password.value=${JSON.stringify(credentials.password)};form.requestSubmit();})()`);
  for(let i=0;i<200&&!await evaluate('Boolean(tsuventureAccount.user)');i++){
   const failure=await evaluate("document.getElementById('account-error').hidden?'':document.getElementById('account-error').textContent");
   if(failure)throw Error(failure);
   await pause(100);
  }
  check('Username and password authenticate through the desktop proxy',await evaluate('Boolean(tsuventureAccount.user)'));
 }

 if(process.env.NATIVE_VERIFY_EARLY_PLAY==='1'){
  const before=await evaluate(`({ready:!!window.gameBoot?.ready,loaderHidden:document.getElementById('game-loading').hidden,
    homeVisible:!document.getElementById('home-screen').classList.contains('hidden'),
    backdrop:getComputedStyle(document.getElementById('home-screen')).backgroundImage})`);
  check('Train lobby is visible while the world loads',!before.ready&&before.loaderHidden&&before.homeVisible&&before.backdrop.includes('lunar-express.webp'),before);
  await evaluate("document.getElementById('btn-play-game').click()");
  check('Early Play opens actual loading progress',await evaluate("!document.getElementById('game-loading').hidden"));
  await ready();await pause(450);
  check('Queued Play enters automatically when ready',await evaluate('gameState.isPlaying'));
  await evaluate('returnToHome()');
 }
 await ready();await pause(800);check('Standalone game loads into the lobby',await evaluate("!gameState.isPlaying&&gameBoot.ready&&!!renderer&&!!moonRailway&&!document.getElementById('home-screen').classList.contains('hidden')&&!document.getElementById('game-hud').classList.contains('active')"));
 await require('../tests/verify_lobby_layout.js').verifyLobby({cdp,evaluate,check,output:area});
 await cdp('Emulation.clearDeviceMetricsOverride');
 await evaluate("document.getElementById('btn-play-game').click()");
 check('Only the Play button starts gameplay',await evaluate("gameState.isPlaying&&document.getElementById('home-screen').classList.contains('hidden')&&document.getElementById('game-hud').classList.contains('active')"));
 if(process.argv.includes('--lobby-only')){
  await evaluate('returnToHome()');
  check('Returning home restores the lobby without gameplay controls',await evaluate("!gameState.isPlaying&&!document.getElementById('home-screen').classList.contains('hidden')&&!document.getElementById('game-hud').classList.contains('active')"));
  await evaluate("document.getElementById('btn-play-game').click()");
  check('Play works again after returning home',await evaluate('gameState.isPlaying'));
  check('No lobby startup runtime exceptions',errors.length===0,errors);
  await close();check('Lobby test closes its own EXE cleanly',child.exitCode===0);assert(checks.every(c=>c.ok));return;
 }
 if(process.env.NATIVE_VERIFY_SCRIPT){const report=await evaluate(fs.readFileSync(path.resolve(root,process.env.NATIVE_VERIFY_SCRIPT),'utf8'));checks.push(...report.checks);const output=path.resolve(root,process.env.NATIVE_VERIFY_OUTPUT||'.runtime/native-feature-checks');fs.mkdirSync(output,{recursive:true});for(const [name,data]of Object.entries(report.views||{}))fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(data.split(',')[1],'base64'));delete report.views;for(const [name,data]of Object.entries(report.assets||{})){
 if(path.basename(name)!==name)throw Error('Invalid asset name');
 fs.writeFileSync(path.join(output,name),data);
 }delete report.assets;if(report.captures){for(const [name,expression]of Object.entries(report.captures)){await evaluate(expression);await pause(650);const capture=await cdp('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(capture.data,'base64'));}delete report.captures;}fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({report,errors},null,2));check('No native feature runtime exceptions',errors.length===0,errors);await close();if(report.restartProbe){await start();check('Feature progress survives EXE close and reopen',await evaluate(report.restartProbe));await close();}assert(checks.every(c=>c.ok));return;}
 check('No Google fonts or remote runtime scripts',await evaluate("![...document.querySelectorAll('script[src],link[href]')].some(e=>/^https?:/.test(e.getAttribute('src')||e.getAttribute('href'))&&new URL(e.src||e.href).origin!==location.origin)"));
 check('Native controls preserve six trains and inventory',await evaluate("moonRailway.trains.length===6&&document.querySelectorAll('#modal-backpack .backpack-item').length>10"));
 await evaluate("localStorage.setItem('tsuventure_native_probe','after-play')");await pause(1300);check('Gameplay saves are mirrored to a regular file',JSON.parse(fs.readFileSync(progress)).values.tsuventure_native_probe==='after-play');
 const before=await cdp('Browser.getWindowForTarget');await evaluate("dispatchEvent(new KeyboardEvent('keydown',{code:'F11',key:'F11',bubbles:true}))");await pause(700);const full=await cdp('Browser.getWindowForTarget');await evaluate("dispatchEvent(new KeyboardEvent('keydown',{code:'F11',key:'F11',bubbles:true}))");await pause(700);const normal=await cdp('Browser.getWindowForTarget');check('F11 changes and restores native window dimensions',(full.bounds.width!==before.bounds.width||full.bounds.height!==before.bounds.height)&&Math.abs(normal.bounds.width-before.bounds.width)<3&&Math.abs(normal.bounds.height-before.bounds.height)<3,{before:before.bounds,after:full.bounds,restored:normal.bounds});
 const gameplay=await evaluate(fs.readFileSync(path.join(root,'tools/tests/world_inventory_update.browser.js'),'utf8'));checks.push(...gameplay.checks);check('Inventory and controls regression passes inside native app',gameplay.checks.every(c=>c.ok),{checks:gameplay.checks.length});
 await cdp('Page.captureScreenshot',{format:'png'}).then(s=>fs.writeFileSync(path.join(area,'native-game.png'),Buffer.from(s.data,'base64')));
 await close();check('Closing game also closes its host process',child.exitCode===0);await start();check('Reopening EXE preserves its own save and profile',await evaluate("localStorage.getItem('tsuventure_native_probe')==='after-play'"));
 check('Observed game requests stay local',requests.filter(u=>/^https?:/.test(u)).every(u=>new URL(u).hostname==='127.0.0.1'),{requests:requests.length,remote:requests.filter(u=>/^https?:/.test(u)&&new URL(u).hostname!=='127.0.0.1')});
 check('No JavaScript runtime exceptions',errors.length===0,errors);
 await close();check('Reopened native game closes cleanly',child.exitCode===0);assert(checks.every(c=>c.ok));
 }finally{if(child?.exitCode===null)await close();fs.writeFileSync(path.join(area,'native-report.json'),JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({checks:checks.length,failures:checks.filter(c=>!c.ok)}));}})().catch(e=>{console.error(e);process.exitCode=1;});
