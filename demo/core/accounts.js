/* Login precedes world construction. Server saves belong to the authenticated user. */
(()=>{
    const screen=document.getElementById('account-screen'),form=document.getElementById('account-form');
    const error=document.getElementById('account-error'),hint=document.getElementById('account-hint');
    let session=null,revision=0,mode='login',previous='',pending=Promise.resolve(),conflict=false;
    let begin;const prepared=new Promise(resolve=>begin=resolve);
    const gameKey=key=>key.startsWith('tsuventure_')||key.startsWith('tsukiezz_');
    const snapshot=()=>Object.fromEntries(Object.keys(localStorage).filter(gameKey).sort().map(key=>[key,localStorage.getItem(key)]));
    const original=snapshot(),owner=localStorage.getItem('tsu_account_owner');
    if(!owner&&Object.keys(original).length&&!localStorage.getItem('tsu_legacy_save_backup'))
        localStorage.setItem('tsu_legacy_save_backup',JSON.stringify(original));
    async function api(path,options={}){
        const response=await fetch('/api'+path,{...options,headers:{
            'Content-Type':'application/json','X-Requested-With':'Tsuventure',
            ...(session?{'X-CSRF-Token':session.csrf}:{}),...options.headers}});
        const data=await response.json().catch(()=>({detail:'Máy chủ tài khoản chưa sẵn sàng.'}));
        if(!response.ok)throw Object.assign(Error(typeof data.detail==='string'?data.detail:'Hãy kiểm tra lại tài khoản và mật khẩu.'),{status:response.status});
        return data;
    }
    function message(text){error.textContent=text;error.hidden=!text;}
    async function apply(data){
        session=data;
        const save=await api('/save');
        const legacy=localStorage.getItem('tsu_legacy_save_backup');
        document.getElementById('account-import').hidden=Boolean(save.values)||!legacy;
        const values=save.values||{};
        for(const key of Object.keys(localStorage))if(gameKey(key))localStorage.removeItem(key);
        for(const [key,value] of Object.entries(values))if(gameKey(key)&&typeof value==='string')localStorage.setItem(key,value);
        localStorage.setItem('tsu_account_owner',session.user.id);
        revision=save.revision;previous=JSON.stringify(snapshot());
        window.chrome?.webview?.postMessage({type:'account',id:session.user.id});
        document.getElementById('account-name').textContent=session.user.username;
        document.getElementById('account-bar').hidden=false;screen.hidden=true;
        begin();return data;
    }
    form.onsubmit=async event=>{
        event.preventDefault();message('');const button=form.querySelector('button[type=submit]');button.disabled=true;
        const values=Object.fromEntries(new FormData(form));
        try{
            if(mode==='register')await api('/auth/register',{method:'POST',body:JSON.stringify(values)});
            const data=await api('/auth/login',{method:'POST',body:JSON.stringify(values)});
            await apply(data);form.reset();
        }catch(failure){message(failure.message);}
        finally{button.disabled=false;}
    };
    document.getElementById('account-mode').onclick=()=>{
        mode=mode==='login'?'register':'login';message('');
        document.getElementById('account-title').textContent=mode==='login'?'Đăng nhập để khám phá':'Tạo tài khoản của bạn';
        form.querySelector('button[type=submit]').textContent=mode==='login'?'Đăng nhập':'Tạo tài khoản và chơi';
        document.getElementById('account-mode').textContent=mode==='login'?'Chưa có tài khoản? Đăng ký':'Đã có tài khoản? Đăng nhập';
        form.elements.password.autocomplete=mode==='login'?'current-password':'new-password';
        hint.textContent=mode==='login'?'Tiến trình của bạn được lưu theo tài khoản.':'Tài khoản 3–32 ký tự. Mật khẩu ít nhất 8 ký tự.';
    };
    function save(){
        if(!session||!window.gameBoot?.ready||conflict)return pending;
        window.dispatchEvent(new Event('tsuventure-before-snapshot'));
        const values=snapshot(),encoded=JSON.stringify(values);
        if(encoded===previous)return pending;
        pending=pending.catch(()=>{}).then(async()=>{
            if(encoded===previous||conflict)return;
            const status=document.getElementById('account-save-status');status.textContent='Đang lưu…';
            try{
                const result=await api('/save',{method:'PUT',body:JSON.stringify({values,revision})});
                revision=result.revision;previous=encoded;status.textContent='Đã đồng bộ';
            }catch(failure){
                status.textContent=failure.status===409?'Có phiên chơi khác. Hãy mở lại game.':'Chưa đồng bộ · Đang giữ bản lưu trên máy';
                if(failure.status===409)conflict=true;
                if(failure.status===401){
                    window.returnToHome?.();screen.hidden=false;
                    message('Phiên đăng nhập đã hết hạn. Hãy mở lại game để đăng nhập.');
                    form.querySelector('button[type=submit]').disabled=true;
                }
                throw failure;
            }
        });
        return pending;
    }
    document.getElementById('account-logout').onclick=async()=>{
        try{await save();await api('/auth/logout',{method:'POST'});location.reload();}
        catch(failure){document.getElementById('account-save-status').textContent=failure.message;}
    };
    document.getElementById('account-import').onclick=async()=>{
        if(!confirm('Nhập tiến trình cũ trên máy vào tài khoản đang đăng nhập?'))return;
        const values=JSON.parse(localStorage.getItem('tsu_legacy_save_backup')||'{}');
        try{
            await api('/save',{method:'PUT',body:JSON.stringify({values,revision})});
            localStorage.removeItem('tsu_legacy_save_backup');location.reload();
        }catch(failure){document.getElementById('account-save-status').textContent=failure.message;}
    };
    setInterval(()=>save().catch(()=>{}),15000);
    addEventListener('tsuventure-ready',()=>save().catch(()=>{}));
    addEventListener('visibilitychange',()=>{if(document.hidden)save().catch(()=>{});});
    addEventListener('pagehide',()=>{
        if(!session||conflict||!window.gameBoot?.ready)return;
        const values=snapshot();
        if(JSON.stringify(values)===previous)return;
        const body=JSON.stringify({values,revision});
        if(body.length<60000)api('/save',{method:'PUT',body,keepalive:true}).catch(()=>{});
    });
    window.tsuventureAccount={prepared,save,async importSave(values){
        if(!session)return false;
        try{await save();const data=await api('/save',{method:'PUT',body:JSON.stringify({values,revision})});revision=data.revision;return true;}
        catch{return false;}
    },get user(){return session?.user;},get revision(){return revision;}};
    api('/auth/me').then(apply).catch(()=>{});
})();
