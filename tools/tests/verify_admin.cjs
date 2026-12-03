const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'.runtime/accounts');
const secret=fs.readFileSync(path.join(area,'admin-credentials.txt'),'utf8').trim().split(/\r?\n/);
const credentials={username:secret[1].split(': ')[1],password:secret[2].split(': ')[1]};
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',[
 '--headless=new','--remote-debugging-port=19590','--user-data-dir='+path.join(area,'admin-ui-profile'),
 '--no-first-run','--window-size=1440,1000','https://tsuventure-admin.vercel.app'
],{windowsHide:true,stdio:'ignore'});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),checks=[],errors=[];
let ws,sequence=0;const pending=new Map();
function cdp(method,params={}){
 return new Promise((resolve,reject)=>{
  const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
  setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error(method+' timed out'));}},30000).unref();
 });
}
async function evaluate(expression){
 const result=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.text);
 return result.result.value;
}
function check(name,ok){checks.push({name,ok:!!ok});if(!ok)throw Error(name);}
async function until(expression){
 for(let i=0;i<100;i++){if(await evaluate(expression))return;await wait(100);}
 throw Error('Page did not reach the expected state');
}
async function screenshot(name){
 const shot=await cdp('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(path.join(area,name+'.png'),Buffer.from(shot.data,'base64'));
}
(async()=>{
 try{
  let pages;
  for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:19590/json')).json();break;}catch{await wait(100);}}
  ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  ws.onmessage=event=>{
   const message=JSON.parse(event.data);
   if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);
   if(pending.has(message.id)){const request=pending.get(message.id);pending.delete(message.id);message.error?request.reject(Error(message.error.message)):request.resolve(message.result);}
  };
  await cdp('Runtime.enable');await cdp('Page.enable');
  await until("document.getElementById('login-form')&&document.readyState==='complete'");
  await screenshot('admin-login');
  await evaluate(`(()=>{const form=document.getElementById('login-form');form.username.value=${JSON.stringify(credentials.username)};form.password.value=${JSON.stringify(credentials.password)};form.requestSubmit();})()`);
  await until("!document.getElementById('dashboard').hidden&&document.querySelectorAll('#users-body tr').length>0");
  check('Administrator can sign in on the public Vercel website',await evaluate("document.getElementById('account-name').textContent==="+JSON.stringify(credentials.username)));
  check('SQL-backed account statistics are displayed',await evaluate("/^\\d+$/.test(document.getElementById('stat-users').textContent)"));
  await screenshot('admin-dashboard');
  for(const [width,height] of [[1280,800],[390,844]]){
   await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
   check('Admin layout fits '+width+' pixels',await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
  }
  await cdp('Emulation.clearDeviceMetricsOverride');
  await evaluate("document.getElementById('nav-audit').click()");
  await until("document.querySelectorAll('.audit-entry').length>0");
  check('Audit history loads for the administrator',await evaluate("!document.getElementById('audit-panel').hidden"));
  await evaluate("document.getElementById('logout').click()");
  await until("!document.getElementById('signin').hidden");
  check('Signing out returns to the login screen',await evaluate("document.getElementById('dashboard').hidden"));
  check('No browser runtime errors',errors.length===0);
 }finally{
  if(ws?.readyState===1){await cdp('Browser.close').catch(()=>{});ws.close();}
  chrome.kill();
  fs.writeFileSync(path.join(area,'admin-ui-checks.json'),JSON.stringify({checks,errors},null,2));
  console.log(JSON.stringify({checks:checks.length,failures:checks.filter(c=>!c.ok)}));
 }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
