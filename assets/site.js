'use strict';
document.addEventListener('DOMContentLoaded',()=>{
const config=window.TRINITY_CONFIG||{preview:true,allowFormSubmission:false};
const toggle=document.querySelector('.menu-toggle'), nav=document.querySelector('#primary-nav');
function menu(open){nav?.classList.toggle('open',open);toggle?.setAttribute('aria-expanded',String(open));toggle?.setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');}
toggle?.addEventListener('click',()=>menu(toggle.getAttribute('aria-expanded')!=='true'));
nav?.addEventListener('click',e=>{if(e.target.closest('a'))menu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle?.getAttribute('aria-expanded')==='true'){menu(false);toggle.focus();}});
document.addEventListener('click',e=>{if(!e.target.closest('.navbar'))menu(false);});
const wide=window.matchMedia('(min-width: 951px)');
const closeWide=e=>{if(e.matches)menu(false);};
if(typeof wide.addEventListener==='function')wide.addEventListener('change',closeWide);else if(typeof wide.addListener==='function')wide.addListener(closeWide);
document.documentElement.classList.add('js-ready');
if(!config.preview){document.querySelector('#preview-label')?.remove();document.querySelectorAll('.beta-note').forEach(el=>el.remove());}
const directory=document.querySelector('[data-directory-tabs]'), panels=[...document.querySelectorAll('[data-directory-panel]')];
function hashKey(){return location.hash.slice(1).split('/')[0];}
function showDirectory(){
 if(!directory||!panels.length)return;
 let key=hashKey();if(key==='insights')key='columns';
 if(!panels.some(p=>p.id===key))key='overview';
 panels.forEach(p=>p.hidden=p.id!==key);
 directory.querySelectorAll('a').forEach(a=>{const active=a.hash==='#'+key;a.setAttribute('aria-current',active?'page':'false');});
 if(key==='article'){directory.querySelector('a[href="#columns"]')?.removeAttribute('aria-current');}
}
showDirectory();window.addEventListener('hashchange',showDirectory);
const serviceOverview=document.querySelector('[data-service-overview]'), serviceDetail=document.querySelector('[data-service-detail]'), servicePanels=[...document.querySelectorAll('[data-service-panel]')],serviceSwitch=document.querySelector('[data-service-switch]'),serviceSelect=document.querySelector('#service-select');
function showService(){if(!serviceOverview||!serviceDetail)return;const key=hashKey(), active=servicePanels.some(x=>x.id===key);serviceOverview.hidden=active;serviceDetail.hidden=!active;serviceSwitch.hidden=!active;servicePanels.forEach(x=>x.hidden=active&&x.id!==key);if(active)serviceSelect.value=key;}
showService();window.addEventListener('hashchange',showService);serviceSelect?.addEventListener('change',()=>location.hash=serviceSelect.value);
function showFaq(){const key=hashKey();if(key.startsWith('q-')){const item=document.getElementById(key);if(item?.tagName==='DETAILS'){item.open=true;requestAnimationFrame(()=>item.scrollIntoView({block:'start'}));}}}
showFaq();window.addEventListener('hashchange',showFaq);
document.querySelectorAll('[data-resource-search]').forEach(input=>{const panel=document.getElementById(input.dataset.resourceSearch);const entries=[...panel.querySelectorAll('a.resource')];const groups=[...panel.querySelectorAll('.resource-group')]; const update=()=>{const term=input.value.trim().toLocaleLowerCase('ko-KR');entries.forEach(a=>a.hidden=!a.textContent.toLocaleLowerCase('ko-KR').includes(term));groups.forEach(g=>g.hidden=![...g.querySelectorAll('a.resource')].some(a=>!a.hidden));input.parentElement.querySelector('.search-count').textContent=entries.filter(a=>!a.hidden).length+'개';};input.addEventListener('input',update);update();});
const selectedField=new URLSearchParams(location.search).get('field');
if(selectedField&&document.querySelector('#inquiry-form')){const labelMap={strategy:'경영전략',finance:'재무',accounting:'회계',manufacturing:'제조',realestate:'부동산',sales:'영업',supply:'구매',legal:'법무',digital:'IT',people:'인사'};if(labelMap[selectedField]){[...document.querySelectorAll('#inquiry-form input[type="checkbox"]')].filter(x=>x.name==='관심분야').forEach(x=>{if(x.value.includes(labelMap[selectedField]))x.checked=true;});}}
const analytics=config.analytics;
if(!config.preview && analytics?.enabled && /^G-[A-Z0-9]+$/.test(analytics.measurementId||'') && location.protocol==='https:'){
  const tag=document.createElement('script');tag.async=true;tag.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(analytics.measurementId);document.head.append(tag);
  window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}
  gtag('js',new Date());gtag('config',analytics.measurementId,{allow_google_signals:false});
  document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const href=a.getAttribute('href')||'';if(!href||href.startsWith('#'))return;
   const url=new URL(href,location.href);gtag('event','trinity_link_click',{link_path:url.protocol==='mailto:'||url.protocol==='tel:'?url.protocol:url.origin===location.origin?url.pathname:url.hostname});});
}
const filters=[...document.querySelectorAll('button.filter')], people=[...document.querySelectorAll('.person-card')];
function filter(value){
  filters.forEach(b=>{const active=b.dataset.filter===value;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));});
  people.forEach(p=>{const areas=(p.dataset.fields||p.dataset.field||'').split(/\s+/);p.hidden=value!=='all'&&!areas.includes(value);});
  const pending=[...document.querySelectorAll('.pending-item')];pending.forEach(p=>p.hidden=value!=='all'&&p.dataset.field!==value);
  const pendingGroup=document.querySelector('#pending-group');if(pendingGroup)pendingGroup.hidden=!pending.some(p=>!p.hidden);
  const empty=document.querySelector('#empty-filter');if(empty)empty.hidden=people.some(p=>!p.hidden)||pending.some(p=>!p.hidden);
}
if(filters.length){filters.forEach(b=>b.addEventListener('click',()=>filter(b.dataset.filter)));const initial=new URLSearchParams(location.search).get('field');filter(filters.some(b=>b.dataset.filter===initial)?initial:'all');}

const profileDialog=document.querySelector('#profile-dialog');
const quickContent=document.querySelector('#quick-content');
const quickFull=document.querySelector('#quick-full');
let profileTrigger=null;
if(profileDialog&&quickContent&&quickFull&&typeof profileDialog.showModal==='function'){
  document.querySelectorAll('a[data-profile]').forEach(a=>{
    a.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
      const template=document.getElementById('quick-'+a.dataset.profile);
      if(!template||!template.content)return;
      try{
        quickContent.textContent='';quickContent.appendChild(template.content.cloneNode(true));
        quickContent.querySelector('[data-quick-name]')?.setAttribute('id','quick-name');
        quickFull.setAttribute('href',a.getAttribute('href'));
        profileDialog.showModal();
        e.preventDefault(); profileTrigger=a;
        document.documentElement.classList.add('dialog-open');
        profileDialog.querySelector('.profile-close').focus();
      }catch(err){document.documentElement.classList.remove('dialog-open');}
    });
  });
  profileDialog.querySelector('.profile-close').addEventListener('click',()=>profileDialog.close());
  profileDialog.addEventListener('click',e=>{if(e.target===profileDialog)profileDialog.close();});
  profileDialog.addEventListener('close',()=>{
    document.documentElement.classList.remove('dialog-open');
    quickContent.textContent='';
    if(profileTrigger)profileTrigger.focus({preventScroll:true});
    profileTrigger=null;
  });
}

const form=document.querySelector('#inquiry-form');
const submit=document.querySelector('#preview-submit');
if(form&&submit){if(!config.preview&&config.allowFormSubmission){form.action=form.dataset.liveAction;submit.type='submit';}else submit.addEventListener('click',()=>{document.querySelector('#form-status').textContent='정식 공개 전 검토본이므로 문의가 전송되지 않았습니다.';});}
form?.addEventListener('submit',e=>{const status=document.querySelector('#form-status');if(config.preview||!config.allowFormSubmission){e.preventDefault();status.textContent='정식 공개 전 검토본이므로 문의가 전송되지 않았습니다.';return;}if(!form.querySelector('input[name="관심분야"]:checked')){e.preventDefault();status.textContent='관심 분야를 하나 이상 선택해 주세요.';}});
const event=config.event,dialog=document.querySelector('#event-dialog');
if(event?.enabled&&dialog&&typeof dialog.showModal==='function'){
const now=Date.now(),start=event.startsAt?Date.parse(event.startsAt):-Infinity,end=event.endsAt?Date.parse(event.endsAt):Infinity;
let dismissed=false;const key='trinity-event-'+new Date().toLocaleDateString('sv-SE')+'-'+event.title;
try{dismissed=localStorage.getItem(key)==='1';}catch{}
if(!dismissed&&now>=start&&now<=end){
dialog.querySelector('#event-title').textContent=event.title;dialog.querySelector('#event-message').textContent=event.message;const link=dialog.querySelector('#event-link');try{const u=new URL(event.url,location.href);if(['http:','https:','file:'].includes(u.protocol))link.href=u.href;else link.hidden=true;}catch{link.hidden=true;}
dialog.showModal();dialog.querySelector('.close-dialog').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{if(dialog.querySelector('#event-dismiss').checked)try{localStorage.setItem(key,'1');}catch{}});
}}
const legacy={'#about':'about.html','#services':'services.html','#network':'consultants.html','#director':'about.html','#inquiry':'contact.html'};
if(/\/(index\.html)?$/.test(location.pathname)&&legacy[location.hash])location.replace(legacy[location.hash]);
});
