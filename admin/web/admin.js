(()=>{
    let session=null,page=1,total=0,search='',resetId=null,saveData=null;
    const $=id=>document.getElementById(id);
    const showError=(element,message)=>{element.textContent=message;element.hidden=!message;};
    const date=value=>value?new Date(value+'Z').toLocaleString('vi-VN'):'Chưa có';
    async function api(path,options={}){
        const response=await fetch('/api'+path,{...options,headers:{
            'Content-Type':'application/json','X-Requested-With':'Tsuventure',
            ...(session?{'X-CSRF-Token':session.csrf}:{}),...options.headers}});
        const data=await response.json().catch(()=>({detail:'Máy chủ chưa sẵn sàng.'}));
        if(!response.ok){
            if(response.status===401&&path!=='/auth/login')signin();
            throw Error(typeof data.detail==='string'?data.detail:'Hãy kiểm tra lại dữ liệu nhập.');
        }
        return data;
    }
    function signin(){session=null;$('dashboard').hidden=true;$('signin').hidden=false;}
    function element(tag,text,className){
        const node=document.createElement(tag);node.textContent=text;
        if(className)node.className=className;
        return node;
    }
    async function users(){
        const data=await api('/admin/users?page='+page+'&q='+encodeURIComponent(search));
        total=data.total;
        for(const [id,key] of [['stat-users','users'],['stat-active','active'],['stat-saves','saves']])$(id).textContent=data.stats[key];
        $('users-body').replaceChildren();
        for(const user of data.users){
            const row=document.createElement('tr'),name=document.createElement('td');
            name.append(element('strong',user.username),element('small',user.admin?'Quản trị viên':'Người chơi'));
            const status=document.createElement('td');
            status.append(element('span',user.active?'Hoạt động':'Đã khóa','tag'+(user.active?'':' disabled')));
            const save=document.createElement('td');
            save.append(element('strong',user.revision?'Phiên bản '+user.revision:'Chưa lưu'),
                element('small',user.savedAt?date(user.savedAt):''));
            const actions=document.createElement('td'),buttons=element('div','','actions');
            const add=(label,handler)=>{
                const button=element('button',label);
                button.onclick=async()=>{
                    button.disabled=true;showError($('page-error'),'');
                    try{await handler();}catch(error){showError($('page-error'),error.message);}
                    finally{button.disabled=false;}
                };buttons.append(button);
            };
            if(user.revision)add('Xem bản lưu',async()=>{
                saveData=await api('/admin/users/'+user.id+'/save');
                $('save-meta').textContent=user.username+' · '+date(saveData.updatedAt);
                $('save-json').textContent=JSON.stringify(saveData.values,null,2);
                $('save-dialog').showModal();
            });
            add('Mật khẩu',()=>{
                resetId=user.id;$('reset-name').textContent=user.username;
                $('password-form').reset();showError($('password-form').querySelector('.error'),'');
                $('password-dialog').showModal();
            });
            if(!user.admin)add(user.active?'Khóa':'Mở khóa',async()=>{
                await api('/admin/users/'+user.id,{method:'PATCH',body:JSON.stringify({active:!user.active})});
                await users();
            });
            actions.append(buttons);
            row.append(name,status,element('td',date(user.lastLoginAt)),save,actions);$('users-body').append(row);
        }
        if(!data.users.length){
            const row=document.createElement('tr'),cell=element('td','Chưa tìm thấy tài khoản phù hợp.');
            cell.colSpan=5;row.append(cell);$('users-body').append(row);
        }
        $('result-count').textContent=total+' tài khoản';
        $('page-number').textContent=page+' / '+Math.max(1,Math.ceil(total/25));
        $('previous').disabled=page<=1;$('next').disabled=page*25>=total;
    }
    async function enter(data){
        if(!data.user.admin){await api('/auth/logout',{method:'POST',headers:{'X-CSRF-Token':data.csrf}});throw Error('Hãy dùng tài khoản quản trị để truy cập trang này.');}
        session=data;$('account-name').textContent=data.user.username;
        $('signin').hidden=true;$('dashboard').hidden=false;await users();
    }
    $('login-form').onsubmit=async event=>{
        event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;
        showError($('login-error'),'');
        try{await enter(await api('/auth/login',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(event.target)))}));event.target.reset();}
        catch(error){showError($('login-error'),error.message);}
        finally{button.disabled=false;}
    };
    $('logout').onclick=async()=>{try{await api('/auth/logout',{method:'POST'});signin();}catch(error){showError($('page-error'),error.message);}};
    $('search-form').onsubmit=event=>{event.preventDefault();page=1;search=event.target.search.value;users().catch(error=>showError($('page-error'),error.message));};
    for(const [id,step] of [['previous',-1],['next',1]])$(id).onclick=()=>{page+=step;users().catch(error=>showError($('page-error'),error.message));};
    for(const button of document.querySelectorAll('dialog .close'))button.onclick=()=>button.closest('dialog').close();
    $('new-user').onclick=()=>{$('user-form').reset();showError($('user-form').querySelector('.error'),'');$('user-dialog').showModal();};
    for(const [formId,path] of [['user-form',()=>'/admin/users'],['password-form',()=>'/admin/users/'+resetId+'/password']]){
        $(formId).onsubmit=async event=>{
            event.preventDefault();const form=event.target,button=form.querySelector('.primary');button.disabled=true;
            try{
                await api(path(),{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
                form.closest('dialog').close();
                if(resetId===session?.user.id&&formId==='password-form'){signin();showError($('login-error'),'Mật khẩu đã đổi. Hãy đăng nhập lại.');}
                else await users();
            }catch(error){showError(form.querySelector('.error'),error.message);}
            finally{button.disabled=false;}
        };
    }
    $('export-save').onclick=()=>{
        const blob=new Blob([JSON.stringify({format:'tsuventure-save',version:1,values:saveData.values},null,2)],{type:'application/json'});
        const url=URL.createObjectURL(blob),link=document.createElement('a');
        link.href=url;link.download='Tsuventure-save.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    async function audit(){
        const entries=await api('/admin/audit');$('audit-list').replaceChildren();
        const labels={login:'Đăng nhập',register:'Đăng ký','create-user':'Tạo tài khoản','reset-password':'Đổi mật khẩu',activate:'Mở khóa',disable:'Khóa tài khoản'};
        for(const entry of entries){
            const row=element('div','','audit-entry');
            row.append(element('span',(entry.username||'Hệ thống')+' · '+(labels[entry.action]||entry.action)),element('time',date(entry.at)));
            $('audit-list').append(row);
        }
    }
    for(const type of ['users','audit'])$('nav-'+type).onclick=()=>{
        $('users-panel').hidden=type!=='users';$('audit-panel').hidden=type!=='audit';
        $('new-user').hidden=type!=='users';$('page-title').textContent=type==='users'?'Người chơi':'Lịch sử thao tác';
        $('nav-users').classList.toggle('active',type==='users');$('nav-audit').classList.toggle('active',type==='audit');
        (type==='users'?users():audit()).catch(error=>showError($('page-error'),error.message));
    };
    $('refresh-audit').onclick=()=>audit().catch(error=>showError($('page-error'),error.message));
    api('/auth/me').then(enter).catch(()=>signin());
})();
