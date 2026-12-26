'use strict';
(() => {
const cfg=window.TRINITY_CONFIG||{}, cc=cfg.cms||{};
const validLiveConfig=/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(String(cc.url||'')) && /^sb_publishable_[A-Za-z0-9_-]+$/.test(String(cc.publishableKey||''));
const mode=cfg.preview && cc.demo ? 'demo' : (!cfg.preview && validLiveConfig && !cc.demo ? 'live':'off');
const API=mode==='live'?String(cc.url).replace(/\/$/,''):'';
const app=document.querySelector('#cms-app'), modeMsg=document.querySelector('#cms-mode');
if(!app)return;
const names={
 'kang-sb':['강성범','profile-finance-1.html','assets/people/kang-sb.webp'],
 'kim-km':['김경목','profile-accounting.html','assets/people/kim-km.webp'],
 'kim-wb':['김원범','profile-hr.html','assets/people/kim-wb.webp'],
 'kim-jd':['김재두','profile-supply.html','assets/people/kim-jd.webp'],
 'kim-th':['김태형','profile-legal.html','assets/people/kim-th.png'],
 'ryu-sj':['류성주','profile-manufacturing.html','assets/people/yoo-sj.webp'],
 'park-hb':['박희범','profile-finance-2.html','assets/people/park-hb.webp'],
 'seo-jp':['서정표','profile-founder.html','assets/people/seo-jp.jpg'],
 'lee-dw':['이대욱','profile-sales.html','assets/people/lee-dw.png']
};
const areas=['경영전략·글로벌 사업','재무·금융·투자','회계·세무','제조·공장운영','부동산·개발사업','영업·마케팅','구매·물류·공급망','법무·거버넌스·리스크','IT·정보보안','인사·노무·교육','특화 전문 서비스','기타'];
const bookCategories=['경영전략·혁신·산업','IT·디지털 전환·미래 기술','경제·정치·국제정세','인문·역사·사회·자기계발','인사·노무·미래의 일'];
const bookAreaMap={'경영전략·글로벌 사업':bookCategories[0],'제조·공장운영':bookCategories[0],'영업·마케팅':bookCategories[0],'구매·물류·공급망':bookCategories[0],'IT·정보보안':bookCategories[1],'재무·금융·투자':bookCategories[2],'회계·세무':bookCategories[2],'부동산·개발사업':bookCategories[2],'법무·거버넌스·리스크':bookCategories[2],'인사·노무·교육':bookCategories[4]};
function bookCategory(p){return bookCategories.includes(p.book_category)?p.book_category:(bookAreaMap[p.area]||bookCategories[3]);}
function displayArea(p){return p.kind==='book'?bookCategory(p):p.area;}
const stateLabel={draft:'임시저장',pending:'승인 대기',published:'공개 게시',changes_requested:'수정 요청',archived:'비공개'};
const DKEY='trinity-v30-demo-posts-v1';
const samples=[];
const initialPosts=(Array.isArray(window.TRINITY_EDITORIAL_POSTS)?window.TRINITY_EDITORIAL_POSTS:[])
 .filter(p=>p.editorial===true&&/^initial-[a-z0-9-]+$/.test(p.id)&&['column','book'].includes(p.kind)&&areas.includes(p.area));
const postOrder=(a,b)=>String(b.published_at||'').localeCompare(String(a.published_at||''))||(Number(a.order??999)-Number(b.order??999));
let recoveryOpen=false, recoveryEmail='';
let demoMemory=JSON.parse(JSON.stringify(samples)), session=null, member=null, token=null, refreshing=null, publicPosts=[], myPosts=[], busy=false, editor=null, reviewId=null, pwMode=null, uiMsg='', uiError=false, publicLoadError=false;
const pages={column:1,book:1}, PAGE=9;
const $=(sel,ctx=document)=>ctx.querySelector(sel);
const el=(tag,cls='',str='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(str!==undefined&&str!=='')n.textContent=String(str);return n;};
function button(text,fn,cls=''){const b=el('button','cms-btn '+cls,text);b.type='button';b.addEventListener('click',fn);return b;}
function a(text,href,cls='plain-link'){const n=el('a',cls,text);n.href=href;return n;}
function fmt(date){try{return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(date));}catch{return '';}}
function trim(s,n){const t=String(s||'').trim();return t.length>n?t.slice(0,n)+'…':t;}
function safeUrl(s){try{const u=new URL(s);return u.protocol==='https:'?u.href:'';}catch{return '';}}
function safeImage(s){return typeof s==='string'&&s.length<=850000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(s)?s:'';}
function newId(){return globalThis.crypto?.randomUUID?crypto.randomUUID():('d-'+Date.now()+'-'+Math.random().toString(36).slice(2));}
function readDemo(){try{const s=localStorage.getItem(DKEY);if(s){const p=JSON.parse(s);if(Array.isArray(p))demoMemory=p.filter(x=>x&&typeof x.id==='string'&&!x.id.startsWith('sample-')&&!x.id.startsWith('initial-'));}}catch{}return JSON.parse(JSON.stringify(demoMemory));}
function writeDemo(posts){demoMemory=JSON.parse(JSON.stringify(posts));try{localStorage.setItem(DKEY,JSON.stringify(posts));}catch{uiMsg='브라우저 저장공간 제한으로 현재 탭에서만 연습 데이터가 유지됩니다.';}}
function roleAdmin(){return member?.role==='admin';}
function active(){return !!member?.active;}
function now(){return new Date().toISOString();}
const headers=(auth=true,extra={})=>{const h={apikey:cc.publishableKey,...extra};if(auth&&token?.access_token)h.Authorization='Bearer '+token.access_token;return h;};
async function doRefresh(){
 if(mode!=='live'||!token)return;
 if(token.expires_at*1000-Date.now()>45000)return;
 if(!refreshing){
  refreshing=(async()=>{const r=await fetch(API+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:headers(false,{'Content-Type':'application/json'}),body:JSON.stringify({refresh_token:token.refresh_token})});if(!r.ok){token=null;member=null;session=null;throw new Error('로그인 유효기간이 종료되었습니다. 다시 로그인해 주세요.');}token=await r.json();if(!token.expires_at)token.expires_at=Math.floor(Date.now()/1000)+(token.expires_in||3600);})().finally(()=>refreshing=null);
 }await refreshing;
}
async function rest(path,{method='GET',data=null,auth=true}={}){
 if(auth&&token)await doRefresh();
 const opts={method,headers:headers(auth,{'Content-Type':'application/json',Prefer:'return=representation'}),cache:'no-store'};
 if(data!==null)opts.body=JSON.stringify(data);
 const r=await fetch(API+'/rest/v1/'+path,opts);
 if(!r.ok){
  let problem={};try{problem=await r.json();}catch{}
  if(problem.code==='23514'&&String(problem.message).includes('Book catalog is full'))throw new Error('추천도서 100선이 모두 채워졌습니다. 기존 추천도서의 공개를 해제한 후 승인할 수 있습니다.');
  throw new Error(r.status===401||r.status===403?'접근 권한이 없거나 로그인 세션이 만료되었습니다.':'저장 또는 조회에 실패했습니다. 잠시 후 다시 시도하거나 관리자에게 문의하세요.');}
 return r.status===204?[]:await r.json();
}
async function getPublic(){
 if(mode==='demo')return readDemo().filter(p=>p.status==='published');
 if(mode!=='live')return [];
 // Query explicitly only published rows, including when a member is signed in. Never send a private session here.
 let out=[];
 for(let off=0;off<2000;off+=50){
  const rows=await rest('trinity_posts?status=eq.published&select=id,kind,title,body,area,book_author,book_category,external_url,image_data,author_slug,author_name,published_at,status&order=published_at.desc,id.asc&limit=50&offset='+off,{auth:false});
  out=out.concat(rows);if(rows.length<50)break;
 }
 return out;
}
async function getOwn(){
 if(!active())return [];
 if(mode==='demo')return readDemo().filter(p=>roleAdmin()||p.author_id===member.user_id);
 const filter=roleAdmin()?'':'&author_id=eq.'+encodeURIComponent(member.user_id);
 let out=[];
 for(let off=0;off<2000;off+=50){const rows=await rest('trinity_posts?select=*&order=updated_at.desc,id.asc&limit=50&offset='+off+filter);out=out.concat(rows);if(rows.length<50)break;}
 return out;
}
async function loginDemo(kind){
 const admin=kind==='admin';member={user_id:admin?'demo-admin':'demo-member',slug:admin?'seo-jp':'lee-dw',display_name:admin?'서정표 (연습용 관리자)':'이대욱 (연습용 구성원)',role:admin?'admin':'member',active:true};
 session={demo:true};editor=null;reviewId=null;uiMsg='연습 계정으로 로그인했습니다.';
 await reloadOwn();renderWorkspace();
}
async function authenticate(email,password){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(API)||!cc.publishableKey||/service_role|sb_secret_/i.test(cc.publishableKey))throw new Error('인증 설정을 확인해 주세요.');
 const r=await fetch(API+'/auth/v1/token?grant_type=password',{method:'POST',headers:headers(false,{'Content-Type':'application/json'}),body:JSON.stringify({email,password}),cache:'no-store'});
 if(!r.ok)throw new Error('이메일 또는 비밀번호를 확인해 주세요.');
 const result=await r.json();if(!result.expires_at)result.expires_at=Math.floor(Date.now()/1000)+(result.expires_in||3600);return result;
}
async function loadMember(){
 if(!session?.id)throw new Error('로그인 세션을 확인할 수 없습니다.');
 const rows=await rest('trinity_members?select=user_id,slug,display_name,role,active&auth_user_id=eq.'+encodeURIComponent(session.id));
 if(!rows[0]?.active)throw new Error('활성화된 구성원 계정이 아닙니다. 관리자에게 문의하세요.');
 member=rows[0];
}
async function loginLive(email,password){
 token=await authenticate(email,password);session=token.user;
 try{
  await loadMember();recoveryOpen=false;recoveryEmail='';editor=null;reviewId=null;pwMode=null;uiError=false;uiMsg='로그인했습니다.';await reloadOwn();renderWorkspace();
 }catch(err){token=null;session=null;member=null;throw err;}
}
async function doLogout(){
 if(mode==='live'&&token){try{await fetch(API+'/auth/v1/logout',{method:'POST',headers:headers(true)});}catch{}}
 token=null;member=null;session=null;recoveryOpen=false;recoveryEmail='';editor=null;reviewId=null;pwMode=null;myPosts=[];uiError=false;uiMsg='로그아웃했습니다.';renderWorkspace();
}
async function reloadOwn(){myPosts=await getOwn();}
async function reloadPublic(){
 let extra=[];try{extra=await getPublic();publicLoadError=false;}catch{publicLoadError=true;}
 publicPosts=[...initialPosts,...extra.filter(x=>!initialPosts.some(p=>p.id===x.id))];renderPublic();
}
function postImage(p){
 if(p.editorial===true&&initialPosts.includes(p)&&/^assets\/editorial\/[a-z0-9-]+\.(?:png|webp)$/.test(p.image_src||''))return p.image_src;
 return safeImage(p.image_data);
}
function authorMeta(p){
 const m=el('div','post-meta'), mapping=names[p.author_slug];
 if(mapping){const im=el('img');im.src=mapping[2];im.alt='';im.loading='lazy';m.append(im,a(p.author_name||mapping[0],mapping[1]));}
 else m.append(el('span','',p.author_name||'트리니티'));
 if(p.published_at)m.append(el('span','post-date',fmt(p.published_at)));
 return m;
}
function postCard(p,compact=false){
 const card=el('article','post-card');card.append(el('div','label',(p.kind==='book'?'추천 도서':'경영 칼럼')+' · '+displayArea(p)));
 const h=el('h3');h.append(a(p.title,'#article/'+encodeURIComponent(p.id),'post-title'));card.append(h);
 if(p.kind==='book')card.append(el('p','book-biblio',p.book_author));
 const pic=postImage(p);
 if(!compact&&pic){const link=a('','#article/'+encodeURIComponent(p.id),'post-image-link');const im=el('img',p.editorial?'post-thumb editorial-thumb':'post-thumb');im.loading='lazy';im.decoding='async';im.src=pic;im.alt=p.image_alt||(p.kind==='book'?'도서 이미지':'칼럼 이미지');link.append(im);card.append(link);}
 card.append(el('p','',trim(p.body,compact?92:145)));if(!compact)card.append(a(p.kind==='book'?'추천 이유 읽기 →':p.editorial?'칼럼과 카툰 읽기 →':'칼럼 읽기 →','#article/'+encodeURIComponent(p.id),'post-read'));card.append(authorMeta(p));return card;
}
function draw(container,posts,empty,compact=false){
 if(!container)return;container.replaceChildren();
 if(!posts.length){container.append(el('p','muted',publicLoadError?'게시물 조회에 실패했습니다. 잠시 후 다시 시도해 주세요.':empty));return;}
 posts.forEach(p=>container.append(postCard(p,compact)));
}
function filtered(kind){
 const areaval=$('[data-post-filter="'+kind+'"]')?.value||'',search=($('[data-post-search="'+kind+'"]')?.value||'').trim().toLocaleLowerCase('ko-KR');
 return publicPosts.filter(p=>p.kind===kind&&(!areaval||displayArea(p)===areaval)&&(!search||[p.title,p.body,p.author_name,p.book_author].join(' ').toLocaleLowerCase('ko-KR').includes(search))).sort(postOrder);
}
function renderPublic(){
 const sort=(x)=>publicPosts.filter(p=>p.kind===x).sort(postOrder);
 const warning=$('#cms-public-status');if(warning){warning.hidden=!publicLoadError;warning.textContent=publicLoadError?'추가 게시물을 불러오지 못했습니다. 초기 등록 콘텐츠는 계속 열람할 수 있습니다. 잠시 후 페이지를 새로고침해 주세요.':'';}
 const total=sort('book').length, remaining=Math.max(0,100-total);
 const count=$('#book-total');if(count)count.textContent=total+' / 100권';
 const progress=$('#book-progress');if(progress){progress.max=100;progress.value=Math.min(total,100);progress.setAttribute('aria-valuetext',total+'권 등록');}
 const space=$('#book-remaining');if(space)space.textContent=publicLoadError?'서버의 추가 추천도서를 불러오지 못했습니다. 아래 수는 초기 등록 자료 기준입니다.':remaining?('나머지 '+remaining+'권은 구성원의 추천으로 함께 채워 갑니다.'):'추천도서 100선 완성 · 구성원과 함께 지속적으로 보완합니다.';
 draw($('#latest-columns'),sort('column').slice(0,2),'공개 칼럼을 준비 중입니다.',true);draw($('#latest-books'),sort('book').slice(0,2),'구성원 추천 도서를 준비 중입니다.',true);
 for(const [kind,id] of [['column','columns'],['book','books']]){
  const rows=filtered(kind), max=Math.max(1,Math.ceil(rows.length/PAGE));pages[kind]=Math.min(pages[kind],max); if(kind==='book'){const found=$('#book-results');if(found)found.textContent='총 '+rows.length+'권'+(max>1?' · '+pages[kind]+' / '+max+' 페이지':'');}
  draw($('#posts-'+id),rows.slice((pages[kind]-1)*PAGE,pages[kind]*PAGE),'조건에 맞는 공개 게시물이 없습니다.');
  const pag=$('#pagination-'+id);pag.replaceChildren();
  if(max>1){const prev=button('이전',()=>{pages[kind]--;renderPublic();if(kind==='book')$('#posts-books')?.scrollIntoView({block:'start'});},'secondary');prev.disabled=pages[kind]===1;const next=button('다음',()=>{pages[kind]++;renderPublic();if(kind==='book')$('#posts-books')?.scrollIntoView({block:'start'});},'secondary');next.disabled=pages[kind]===max;pag.append(prev,el('span','',pages[kind]+' / '+max),next);}
 }
 if(location.hash.startsWith('#article/'))renderDetail();
}
function renderDetail(){
 const box=$('#article-detail');box.replaceChildren();
 let id;try{id=decodeURIComponent(location.hash.slice('#article/'.length));}catch{id='';}
 const p=publicPosts.find(x=>x.id===id);
 if(!p){box.append(a('← 인사이트 홈','#overview'),el('p','muted',publicLoadError?'게시물을 불러오지 못했습니다.':'공개되었거나 승인된 게시물을 찾을 수 없습니다.'));return;}
 const art=el('article',p.kind==='column'?'article-body column-article':'article-body');art.append(a('← '+(p.kind==='book'?'추천 도서':'경영 칼럼'),p.kind==='book'?'#books':'#columns'),el('div','eyebrow blue',displayArea(p)),el('h1','',p.title));
 if(p.kind==='book')art.append(el('p','', '도서 정보: '+p.book_author));
 art.append(authorMeta(p));
 art.append(el('div','article-text',p.body));
 const pic=postImage(p);
 if(pic){
  const figure=el('figure',p.editorial?'editorial-figure':'article-figure');
  const im=el('img',p.editorial?'article-image editorial-image':'article-image');im.src=pic;im.alt=p.image_alt||(p.kind==='book'?'도서 이미지':'칼럼 이미지');im.decoding='async';
  if(p.editorial){const zoom=a('',pic,'cartoon-zoom');zoom.target='_blank';zoom.rel='noopener noreferrer';zoom.append(im);figure.append(zoom);const cap=el('figcaption');cap.append(el('span','','카툰 · AI 제작 이미지'),a('원본 크기로 보기 ↗',pic,'plain-link'));cap.querySelector('a').target='_blank';cap.querySelector('a').rel='noopener noreferrer';figure.append(cap);}
  else figure.append(im);
  art.append(figure);
 }
 if(p.editorial===true&&initialPosts.includes(p)){
  if(p.image_note)art.append(el('p','editorial-note',p.image_note));
  const alternates=Array.isArray(p.image_alternates)?p.image_alternates.filter(x=>/^assets\/editorial\/[a-z0-9-]+\.(?:png|webp)$/.test(x.src||'')):[];
  if(alternates.length){
   const details=el('details','cartoon-alternates');details.append(el('summary','','같은 주제의 다른 카툰 보기'));
   for(const item of alternates){
    const figure=el('figure','editorial-figure'),zoom=a('',item.src,'cartoon-zoom'),im=el('img','article-image editorial-image');
    zoom.target='_blank';zoom.rel='noopener noreferrer';im.src=item.src;im.alt=item.alt||'같은 주제의 다른 카툰';im.loading='lazy';im.decoding='async';zoom.append(im);
    const caption=el('figcaption');const full=a('원본 크기로 보기 ↗',item.src,'plain-link');full.target='_blank';full.rel='noopener noreferrer';caption.append(el('span','',item.label||'다른 카툰 · AI 제작 이미지'),full);figure.append(zoom,caption);details.append(figure);
   }art.append(details);
  }
 }
 if(safeUrl(p.external_url)){const out=a(p.kind==='book'?'관련 도서 정보 ↗':'관련 참고 링크 ↗',safeUrl(p.external_url));out.target='_blank';out.rel='noopener noreferrer';art.append(out);}
 const sharing=el('div','article-share');
 if(!cfg.preview && location.protocol==='https:'){
  const url=location.href;const li=a('LinkedIn에서 공유 ↗','https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(url),'button primary');li.target='_blank';li.rel='noopener noreferrer';sharing.append(li);
  sharing.append(button('글 링크 복사',async()=>{try{await navigator.clipboard.writeText(url);ui.textContent='링크를 복사했습니다.';}catch{window.prompt('글 링크를 복사하세요.',url);}},'secondary'));
 }else sharing.append(el('p','cms-help','검토용 글입니다. 정식 게시 후 LinkedIn 공유 및 링크 복사가 활성화됩니다.'));
 const ui=el('span','cms-help');sharing.append(ui);art.append(sharing);box.append(art);
}
function field(label,control,help=''){const wrap=el('div','cms-field');const l=el('label','',label);l.htmlFor=control.id;wrap.append(l,control);if(help)wrap.append(el('small','',help));return wrap;}
function input(id,type='text',val='',max=0){const i=el('input');i.id=id;i.type=type;if(type!=='file')i.value=val||'';if(max)i.maxLength=max;return i;}
function select(id,vals,val){const s=el('select');s.id=id;vals.forEach(x=>{const o=el('option','',Array.isArray(x)?x[1]:x);o.value=Array.isArray(x)?x[0]:x;s.append(o);});s.value=val;return s;}
function setMsg(s,err=false){uiMsg=s;uiError=err;const e=$('#cms-status');if(e){e.textContent=s;e.classList.toggle('error',err);}}
async function task(fn){
 if(busy)return;busy=true;
 const old=[...app.querySelectorAll('button')];old.forEach(b=>b.disabled=true);
 try{await fn();}catch(e){setMsg(e.message||'오류가 발생했습니다.',true);if(!member)renderWorkspace();}
 finally{busy=false;old.forEach(b=>{if(b.isConnected)b.disabled=false;});}
}
function renderRecovery(b){
 b.append(el('h3','','비밀번호 재설정'));
 const form=el('form'), email=input('recovery-email','email',recoveryEmail);
 email.required=true;email.autocomplete='email';email.inputMode='email';email.placeholder='등록된 이메일 주소';
 form.append(field('이메일 주소',email,'등록 시 사용한 이메일 주소를 입력하면 비밀번호 재설정 링크를 보내드립니다.'));
 const submit=el('button','cms-btn','메일 보내기');submit.type='submit';
 const actions=el('div','cms-actions');
 actions.append(submit,button('로그인으로 돌아가기',()=>{
  recoveryEmail=email.value.trim();recoveryOpen=false;uiMsg='';uiError=false;renderWorkspace();$('#login-email')?.focus();
 },'secondary'));form.append(actions);
 form.addEventListener('submit',e=>{e.preventDefault();task(async()=>{
  const address=email.value.trim();recoveryEmail=address;
  if(!address||!email.checkValidity()){setMsg('등록된 이메일 주소를 올바르게 입력해 주세요.',true);email.focus();return;}
  const redirect='https://trinitymanagement.co.kr/insights.html';
  setMsg('재설정 메일을 요청하고 있습니다.');
  try{
   const response=await fetch(API+'/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{method:'POST',headers:headers(false,{'Content-Type':'application/json'}),body:JSON.stringify({email:address}),cache:'no-store'});
   if(response.status===429||response.status>=500){setMsg('요청을 처리하지 못했습니다. 잠시 후 다시 시도하거나 관리자에게 문의하세요.',true);return;}
   // Do not disclose whether an address is registered.
   setMsg('등록된 이메일이라면 재설정 안내를 확인해 주세요. 메일이 오지 않으면 관리자에게 문의하세요.');
  }catch{setMsg('요청을 처리하지 못했습니다. 잠시 후 다시 시도하거나 관리자에게 문의하세요.',true);}
 });});
 const privacy=el('p','cms-help');privacy.append(a('개인정보 처리방침','privacy.html'));b.append(form,privacy);
}
function renderLogin(){
 const b=el('div','cms-card');
 if(mode==='off'){b.append(el('h3','','구성원 로그인 준비 중'),el('p','','구성원 계정 발급 및 인증 시스템이 연결되면 이용할 수 있습니다. 현재는 게시물 제출을 받지 않습니다.'));app.append(b);return;}
 if(mode==='demo'){
  b.append(el('h3','','작성·승인 과정 체험'),el('p','','연습용 가상 계정입니다. 실제 인증이 아니며 승인 결과도 이 브라우저에만 반영됩니다. 실제 업무자료나 개인정보는 넣지 마세요.'));
  const actions=el('div','cms-actions');actions.append(button('구성원으로 연습',()=>task(()=>loginDemo('member'))),button('관리자로 연습',()=>task(()=>loginDemo('admin')),'secondary'));b.append(actions);
  b.append(button('연습 데이터 초기화',()=>{if(confirm('이 브라우저의 연습 게시물만 삭제할까요?')){writeDemo(JSON.parse(JSON.stringify(samples)));reloadPublic();setMsg('연습 데이터를 초기화했습니다.');}},'danger'));
 }else{
  if(cc.emailRecoveryEnabled&&recoveryOpen){renderRecovery(b);app.append(b);return;}
  b.append(el('h3','','등록된 구성원 전용'));
  const form=el('form');const email=input('login-email','email',recoveryEmail),pass=input('login-password','password');email.required=true;email.autocomplete='username';pass.required=true;pass.autocomplete='current-password';form.append(field('이메일',email),field('비밀번호',pass));
  const submit=el('button','cms-btn','로그인');submit.type='submit';
  const actions=el('div','cms-actions');actions.append(submit);
  if(cc.emailRecoveryEnabled)actions.append(button('비밀번호 재설정',()=>{
   recoveryEmail=email.value.trim();pass.value='';recoveryOpen=true;uiMsg='';uiError=false;renderWorkspace();$('#recovery-email')?.focus();
  },'secondary'));
  form.append(actions,el('p','cms-help','계정은 관리자에게 발급받을 수 있습니다. 로그인 후 비밀번호를 직접 변경할 수 있습니다.'));
  const privacy=el('p','cms-help');privacy.append(a('개인정보 처리방침','privacy.html'));form.append(privacy);
  form.addEventListener('submit',e=>{e.preventDefault();task(async()=>{const p=pass.value;pass.value='';await loginLive(email.value.trim(),p);});});b.append(form);
 }
 app.append(b);
}
function canEdit(p){return p.author_id===member.user_id&&['draft','changes_requested'].includes(p.status);}
function canWithdraw(p){return p.author_id===member.user_id&&p.status==='pending';}
function canReedit(p){return p.author_id===member.user_id&&p.status==='published';}
function basicDraft(kind='column'){return {kind,title:'',body:'',area:areas[0],book_author:'',book_category:kind==='book'?bookCategories[0]:'',external_url:'',image_data:'',status:'draft'};}
function openEdit(p){editor={...p};reviewId=null;uiMsg='';uiError=false;renderWorkspace();}
function newEdit(kind){openEdit(basicDraft(kind));}
function validValues(q,status){
 const title=q.title.trim(),body=q.body.trim(),book=q.book_author.trim();
 if(!title||title.length>140)throw new Error('제목을 1~140자 사이로 입력해 주세요.');
 if(status==='pending'&&(!body||body.length<10))throw new Error('승인 요청 시 본문을 10자 이상 입력해 주세요.');
 if(body.length>15000)throw new Error('본문은 15,000자 이내로 작성해 주세요.');
 if(q.kind==='book'&&status==='pending'&&!book)throw new Error('도서 저자를 입력해 주세요.');
 if(q.kind==='book'&&!bookCategories.includes(q.book_category))throw new Error('추천 도서 분야를 선택해 주세요.');
 if(!areas.includes(q.area))throw new Error('전문 분야를 선택해 주세요.');
 if(q.external_url&&!safeUrl(q.external_url))throw new Error('참고 링크는 https:// 주소만 가능합니다.');
 if(q.image_data&&!safeImage(q.image_data))throw new Error('이미지 형식 또는 용량을 확인해 주세요.');
 return {...q,title,body,book_author:q.kind==='book'?book:'',book_category:q.kind==='book'?q.book_category:'',external_url:q.external_url.trim(),status};
}
function payload(q){return {kind:q.kind,title:q.title,body:q.body,area:q.area,book_author:q.book_author||'',book_category:q.book_category||'',external_url:q.external_url||'',image_data:q.image_data||'',status:q.status};}
async function savePost(q,status){
 if(!active())throw new Error('로그인이 필요합니다.');if(q.id&&!canEdit(q))throw new Error('현재 상태에서는 작성 내용을 수정할 수 없습니다.');
 const p=validValues(q,status), data=payload(p);
 if(mode==='demo'){
  const posts=readDemo();const old=q.id?posts.find(x=>x.id===q.id):null;
  if(q.id&&(!old||old.author_id!==member.user_id||!['draft','changes_requested'].includes(old.status)))throw new Error('다른 상태의 게시물입니다.');
  const item={...(old||{}),...data,id:old?.id||newId(),author_id:member.user_id,author_slug:member.slug,author_name:member.display_name,created_at:old?.created_at||now(),updated_at:now(),review_note:status==='pending'?'':old?.review_note||'',published_at:null};
  if(old)posts[posts.indexOf(old)]=item;else posts.push(item);writeDemo(posts);
 }else if(q.id){
  const updated=await rest('trinity_posts?id=eq.'+encodeURIComponent(q.id)+'&updated_at=eq.'+encodeURIComponent(q.updated_at),{method:'PATCH',data});if(!updated.length)throw new Error('다른 변경이 있었습니다. 목록을 새로고침해 주세요.');
 }else await rest('trinity_posts',{method:'POST',data:{...data,author_id:member.user_id}});
 editor=null;uiMsg=status==='pending'?'승인 요청을 등록했습니다. 관리자 승인 후 공개됩니다.':'임시저장했습니다.';uiError=false;await reloadOwn();await reloadPublic();renderWorkspace();
}
async function transition(post,action,note=''){
 if(!active())throw new Error('로그인이 필요합니다.');
 let status;
 if(action==='withdraw'&&canWithdraw(post))status='draft';
 else if(action==='reedit'&&canReedit(post))status='draft';
 else if(roleAdmin()&&post.status==='pending'&&action==='approve')status='published';
 else if(roleAdmin()&&post.status==='pending'&&action==='revise')status='changes_requested';
 else if(roleAdmin()&&post.status==='published'&&action==='archive')status='archived';
 else throw new Error('이 작업을 수행할 권한 또는 상태가 아닙니다.');
 if(mode==='demo'){
  const posts=readDemo(),i=posts.findIndex(p=>p.id===post.id);
  if(i<0||posts[i].status!==post.status)throw new Error('게시 상태가 변경되었습니다.');
  posts[i]={...posts[i],status,updated_at:now(),review_note:status==='changes_requested'?note:'',published_at:status==='published'?now():null};writeDemo(posts);
 }else{
  const data={status};if(roleAdmin()&&action==='revise')data.review_note=note;
  const rows=await rest('trinity_posts?id=eq.'+encodeURIComponent(post.id)+'&status=eq.'+encodeURIComponent(post.status)+'&updated_at=eq.'+encodeURIComponent(post.updated_at),{method:'PATCH',data});if(!rows.length)throw new Error('다른 변경이 있었습니다. 목록을 새로고침해 주세요.');
 }
 reviewId=null;editor=null;uiError=false;uiMsg=({published:'게시를 승인했습니다. 공개 인사이트에서 확인할 수 있습니다.',changes_requested:'작성자에게 수정 요청했습니다.',draft:'임시저장 상태로 변경했습니다.',archived:'게시물을 비공개로 전환했습니다.'})[status];await reloadOwn();await reloadPublic();renderWorkspace();
}
async function deletePost(p){
 if(!active()||!canEdit(p))throw new Error('삭제할 권한이 없습니다.');
 if(mode==='demo')writeDemo(readDemo().filter(x=>x.id!==p.id));
 else{
  const rows=await rest('trinity_posts?id=eq.'+encodeURIComponent(p.id)+'&status=eq.'+encodeURIComponent(p.status)+'&updated_at=eq.'+encodeURIComponent(p.updated_at),{method:'DELETE'});
  if(!rows.length)throw new Error('게시 상태가 변경되었습니다. 목록을 새로고침해 주세요.');
 }
 editor=null;reviewId=null;uiError=false;uiMsg='게시물을 삭제했습니다.';await reloadOwn();renderWorkspace();
}
function renderEditor(){
 const q=editor,b=el('div','cms-card'),form=el('form');b.append(el('h3','',q.id?'게시물 수정':'새 게시물 작성'));
 const kind=select('edit-kind',[['column','경영 칼럼'],['book','추천 도서']],q.kind),area=select('edit-area',areas,q.area),title=input('edit-title','text',q.title,140),book=input('edit-book','text',q.book_author,140),url=input('edit-url','url',q.external_url,500),body=el('textarea');body.id='edit-body';body.value=q.body||'';body.maxLength=15000;body.rows=8;
 const file=input('edit-image','file');file.accept='image/png,image/jpeg,image/webp';
 const category=select('edit-book-category',bookCategories,bookCategory(q)),categoryField=field('추천 도서 분야',category);
 const bookField=field('저자',book),imageField=field('이미지 / 카툰 (선택)',file,'PNG, JPEG, WebP · 600KB 이하 · 직접 촬영/제작 또는 게재 권한 확인. 책 표지는 출판사 등의 사용 허락이 있는 경우만 첨부하세요.');
 let imgData=q.image_data||'',fileBusy=false;
 const rights=el('input');rights.type='checkbox';rights.id='img-rights';rights.checked=!!imgData;
 const rightsLabel=el('label','cms-help',' 이미지 게재 권한을 확인했습니다.');rightsLabel.htmlFor=rights.id;rightsLabel.prepend(rights);
 const preview=el('img','cms-image-preview');preview.alt='첨부 이미지 미리보기';preview.hidden=!safeImage(imgData);if(!preview.hidden)preview.src=imgData;
 const remove=button('첨부 제거',()=>{imgData='';file.value='';preview.hidden=true;rights.checked=false;remove.hidden=true;},'secondary');remove.hidden=!imgData;
 file.addEventListener('change',async()=>{const f=file.files?.[0];if(!f)return;fileBusy=true;try{if(f.size>600*1024||!['image/jpeg','image/png','image/webp'].includes(f.type))throw new Error('600KB 이하 PNG, JPEG 또는 WebP만 첨부할 수 있습니다.');imgData=await new Promise((r,j)=>{const reader=new FileReader();reader.onload=()=>r(reader.result);reader.onerror=j;reader.readAsDataURL(f);});if(!safeImage(imgData))throw new Error('이미지를 읽지 못했습니다.');preview.src=imgData;preview.hidden=false;remove.hidden=false;rights.checked=false;setMsg('이미지 첨부 완료. 게재 권한을 확인해 주세요.');}catch(e){file.value='';imgData='';preview.hidden=true;remove.hidden=true;setMsg(e.message||'이미지 읽기 실패',true);}finally{fileBusy=false;}});
 const showBook=()=>{bookField.hidden=kind.value!=='book';categoryField.hidden=kind.value!=='book';};
 kind.addEventListener('change',showBook);showBook();
 form.append(field('종류',kind),field('전문 분야',area),categoryField,field('제목 / 도서명',title),bookField,field('내용 / 짧은 서평',body,'개인정보, 영업비밀 및 타인의 글·이미지를 무단으로 게시하지 마세요.'),field('참고 링크 (선택)',url,'https:// 주소 · 도서의 경우 출판사·서점 공식 링크'),imageField,rightsLabel,preview,remove);
 const controls=el('div','cms-actions');const read=()=>({...q,kind:kind.value,area:area.value,title:title.value,book_author:book.value,book_category:kind.value==='book'?category.value:'',external_url:url.value,body:body.value,image_data:imgData});
 const submit=(status)=>task(async()=>{if(fileBusy)throw new Error('이미지를 읽는 중입니다. 잠시 후 다시 시도하세요.');if(imgData&&!rights.checked)throw new Error('이미지 게재 권한을 확인해 주세요.');await savePost(read(),status);});
 controls.append(button('임시저장',()=>submit('draft'),'secondary'),button('관리자 승인 요청',()=>submit('pending')),button('작성 취소',()=>{if(confirm('저장하지 않은 변경을 취소하시겠습니까?')){editor=null;renderWorkspace();}},'secondary'));
 form.append(controls);form.addEventListener('submit',e=>e.preventDefault());b.append(form);return b;
}
function state(p){return el('span','cms-state '+p.status,stateLabel[p.status]||p.status);}
function renderItem(p){
 const b=el('div','cms-item');b.append(state(p),el('h4','',p.title),el('p','',(p.kind==='book'?'추천 도서':'경영 칼럼')+' · '+displayArea(p)+' · '+p.author_name));
 if(p.review_note&&p.status==='changes_requested')b.append(el('p','', '수정 의견: '+p.review_note));
 const actions=el('div','cms-actions');
 if(canEdit(p)){
  actions.append(button('수정',()=>openEdit(p),'secondary'));
  actions.append(button('삭제',()=>{if(confirm('이 임시저장 또는 수정 요청 게시물을 삭제하시겠습니까?'))task(()=>deletePost(p));},'danger'));
 }
 if(canWithdraw(p))actions.append(button('승인 요청 취소',()=>task(()=>transition(p,'withdraw')),'secondary'));
 if(canReedit(p))actions.append(button('수정하기 (재승인 필요)',()=>{if(confirm('수정하는 동안 글이 비공개로 전환되며 다시 승인을 받아야 합니다. 계속할까요?'))task(()=>transition(p,'reedit'));},'secondary'));
 if(roleAdmin()&&p.status==='pending')actions.append(button('내용 검토',()=>{reviewId=p.id;editor=null;renderWorkspace();}));
 if(roleAdmin()&&p.status==='published')actions.append(button('비공개 전환',()=>{if(confirm('공개 게시물을 비공개로 전환할까요?'))task(()=>transition(p,'archive'));},'danger'));
 if(p.status==='published')actions.append(a('공개 글 보기 →','#article/'+encodeURIComponent(p.id)));
 b.append(actions);return b;
}
function renderReview(p){
 const b=el('div','cms-card');b.append(el('h3','','승인 검토'),state(p),el('h4','',p.title),el('p','',p.author_name+' · '+displayArea(p)));
 if(p.book_author)b.append(el('p','','저자: '+p.book_author));
 if(safeImage(p.image_data)){const im=el('img','article-image');im.alt='제출된 이미지';im.src=p.image_data;b.append(im);}
 b.append(el('div','cms-review-body',p.body));
 if(safeUrl(p.external_url)){const link=a('제출된 참고 링크 ↗',safeUrl(p.external_url));link.target='_blank';link.rel='noopener noreferrer';b.append(link);}
 const note=el('textarea');note.id='review-note';note.rows=3;note.maxLength=1000;b.append(field('수정 요청 의견 (선택)',note),el('p','cms-help','공개 범위, 저작권, 회사·고객정보 및 전문 업무 경계를 확인한 뒤 승인하세요.'));
 const row=el('div','cms-actions');row.append(button('승인 및 공개 게시',()=>{if(confirm('이 글을 방문자에게 공개할까요?'))task(()=>transition(p,'approve'));}),button('수정 요청',()=>task(()=>transition(p,'revise',note.value.trim())),'secondary'),button('닫기',()=>{reviewId=null;renderWorkspace();},'secondary'));b.append(row);return b;
}
async function accountsPanel(b){
 const box=el('div','cms-card cms-accounts');box.append(el('h3','','구성원 계정 관리'),el('p','cms-help','신규 계정은 인증 서비스에서 등록한 뒤 관리자 권한으로 구성원 목록에 연결합니다.'));
 b.append(box);
 if(mode==='demo'){box.append(el('p','cms-help','연습 모드: 계정 발급이나 접근권한 변경은 실제 실행되지 않습니다.'));return;}
 try{const rows=await rest('trinity_members?select=user_id,display_name,slug,role,active&order=display_name.asc');
 for(const r of rows){const entry=el('div','cms-item');entry.append(el('p','',r.display_name+' · '+r.role+' · '+(r.active?'활성':'비활성')));
  if(r.user_id!==member.user_id&&r.role!=='admin')entry.append(button(r.active?'접근 중지':'접근 허용',()=>{if(confirm('구성원의 글쓰기 접근을 변경하시겠습니까?'))task(async()=>{await rest('rpc/trinity_set_member_active',{method:'POST',data:{target:r.user_id,enable:!r.active}});setMsg('접근 설정을 변경했습니다.');renderWorkspace();});},'secondary'));
  box.append(entry);
 }
 }catch(e){box.append(el('p','cms-help','계정 목록을 불러오지 못했습니다.'));}
}
function renderPassword(){
 const b=el('div','cms-card');b.append(el('h3','',pwMode==='link'?'비밀번호 설정':'비밀번호 변경'));
 const f=el('form'),current=input('pw-current','password'),next=input('pw-new','password'),again=input('pw-again','password');
 current.autocomplete='current-password';current.required=true;next.autocomplete=again.autocomplete='new-password';
 next.required=again.required=true;next.minLength=again.minLength=12;
 if(pwMode==='change')f.append(field('현재 비밀번호',current));
 f.append(field('새 비밀번호',next,'12자 이상, 다른 사이트와 중복되지 않는 비밀번호를 사용하세요.'),field('새 비밀번호 확인',again));
 const row=el('div','cms-actions'),submit=el('button','cms-btn','비밀번호 저장');submit.type='submit';
 row.append(submit,button('취소',()=>{if(pwMode==='link')task(doLogout);else{pwMode=null;renderWorkspace();}},'secondary'));f.append(row);
 f.addEventListener('submit',e=>{e.preventDefault();task(async()=>{
  if(next.value.length<12||next.value!==again.value)throw new Error('새 비밀번호는 12자 이상이며 확인 값과 같아야 합니다.');
  if(pwMode==='change'&&current.value===next.value)throw new Error('현재 비밀번호와 다른 값을 입력해 주세요.');
  const old=current.value, password=next.value;current.value=next.value=again.value='';
  let changeToken=token;
  if(pwMode==='change')changeToken=await authenticate(session.email,old);
  else{await doRefresh();changeToken=token;}
  const r=await fetch(API+'/auth/v1/user',{method:'PUT',headers:{apikey:cc.publishableKey,Authorization:'Bearer '+changeToken.access_token,'Content-Type':'application/json'},body:JSON.stringify({password}),cache:'no-store'});
  if(!r.ok)throw new Error('비밀번호를 변경하지 못했습니다. 비밀번호 조건을 확인하고 다시 시도해 주세요.');
  token=changeToken;await doLogout();uiMsg='비밀번호를 설정했습니다. 새 비밀번호로 로그인해 주세요.';renderWorkspace();
 });});b.append(f);return b;
}
// Supabase invitation / recovery links. Never persist either token locally.
async function receiveAuthLink(){
 if(mode!=='live')return;
 const link=new URLSearchParams(location.hash.slice(1));
 if(!link.has('access_token')&&!link.has('error_description')&&!link.has('error_code'))return;
 history.replaceState(null,'',location.pathname+location.search+'#workspace');
 try{
  if(!['invite','recovery'].includes(link.get('type'))||!link.get('access_token')||!link.get('refresh_token'))throw new Error('초대 또는 재설정 링크를 확인해 주세요. 만료된 경우 관리자에게 문의하세요.');
  token={access_token:link.get('access_token'),refresh_token:link.get('refresh_token'),expires_at:Number(link.get('expires_at'))||Math.floor(Date.now()/1000)+(Number(link.get('expires_in'))||3600)};
  await doRefresh();
  const r=await fetch(API+'/auth/v1/user',{headers:headers(),cache:'no-store'});
  if(!r.ok)throw new Error('초대 또는 재설정 링크가 만료되었습니다.');
  session=await r.json();await loadMember();pwMode='link';uiError=false;uiMsg='계정의 새 비밀번호를 설정해 주세요.';renderWorkspace();
 }catch(e){token=null;session=null;member=null;pwMode=null;uiMsg=e.message;uiError=true;renderWorkspace();}
}
function renderWorkspace(){
 app.replaceChildren();
 const status=el('p','cms-note'+(uiError?' error':''),uiMsg);status.id='cms-status';status.setAttribute('role','status');
 if(!active()){renderLogin();app.append(status);return;}
 if(pwMode==='link'){app.append(status,renderPassword());return;}
 const tools=el('div','cms-toolbar');tools.append(el('strong','',member.display_name+' · '+(roleAdmin()?'관리자':'구성원')));
 const controls=el('div','cms-actions');controls.append(button('새 칼럼',()=>newEdit('column')),button('추천 도서 작성',()=>newEdit('book')),button('목록 새로고침',()=>task(async()=>{editor=null;reviewId=null;pwMode=null;await reloadOwn();await reloadPublic();uiError=false;uiMsg='목록을 갱신했습니다.';renderWorkspace();}),'secondary'),button('로그아웃',()=>task(doLogout),'secondary'));tools.append(controls);app.append(tools,status);
 if(mode==='live')controls.insertBefore(button('비밀번호 변경',()=>{editor=null;reviewId=null;pwMode='change';uiMsg='';uiError=false;renderWorkspace();},'secondary'),controls.lastElementChild);
 if(pwMode==='change'){app.append(renderPassword());return;}
 if(editor){app.append(renderEditor());return;}
 if(reviewId){const p=myPosts.find(x=>x.id===reviewId&&x.status==='pending');if(p&&roleAdmin()){app.append(renderReview(p));return;}reviewId=null;}
 const mine=el('div','cms-card');mine.append(el('h3','','내가 작성한 글'));
 const own=myPosts.filter(p=>p.author_id===member.user_id);if(!own.length)mine.append(el('p','cms-help','아직 작성한 글이 없습니다. 새 칼럼 또는 추천 도서를 작성해 보세요.'));else own.forEach(p=>mine.append(renderItem(p)));app.append(mine);
 if(roleAdmin()){
  const pend=el('div','cms-card');const count=myPosts.filter(p=>p.status==='pending');pend.append(el('h3','','승인 대기 '+count.length+'건'));if(!count.length)pend.append(el('p','cms-help','승인 요청된 게시물이 없습니다.'));else count.forEach(p=>pend.append(renderItem(p)));app.append(pend);
  const published=el('div','cms-card');published.append(el('h3','','승인 게시물 관리'));const rows=myPosts.filter(p=>p.status==='published');if(!rows.length)published.append(el('p','cms-help','공개 게시물이 없습니다.'));rows.forEach(p=>published.append(renderItem(p)));app.append(published);
  const basic=el('div','cms-card');basic.append(el('h3','','초기 등록 콘텐츠 '+initialPosts.length+'건'),el('p','cms-help','창립자 초기 칼럼·추천 도서는 사이트 자료로 관리합니다. 이 화면의 승인 대상은 구성원이 새로 작성한 게시물입니다.'));
  const details=el('details');details.append(el('summary','','초기 게시물 보기'));for(const p of initialPosts){const item=el('div','cms-item');item.append(a(p.title,'#article/'+encodeURIComponent(p.id)));details.append(item);}basic.append(details);app.append(basic);
  accountsPanel(app);
 }
}
if(mode==='demo')modeMsg.textContent='검토 전용 연습 모드 · 실제 서버 로그인이나 이메일 전송이 아닙니다. 연습용 글 및 승인 결과는 현재 브라우저에만 저장됩니다.';
else if(mode==='live')modeMsg.textContent='등록된 구성원만 로그인할 수 있습니다. 승인 전 글은 작성자와 관리자에게만 표시됩니다.';
else modeMsg.textContent='구성원 계정과 게시물 승인 시스템 연결을 준비하고 있습니다.';
if(cfg.preview){const banner=el('p','beta-note','창립자 제공 자료를 바탕으로 편집한 초기 콘텐츠 검토본입니다. 정식 공개 전 최종 확인이 필요합니다.');$('#overview .shell')?.prepend(banner);}
for(const s of document.querySelectorAll('[data-post-filter]')){(s.dataset.postFilter==='book'?bookCategories:areas).forEach(x=>{const o=el('option','',x);o.value=x;s.append(o);});s.addEventListener('change',()=>{pages[s.dataset.postFilter]=1;renderPublic();});}
document.querySelectorAll('[data-post-search]').forEach(i=>i.addEventListener('input',()=>{pages[i.dataset.postSearch]=1;renderPublic();}));
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#article/'))renderDetail();});
renderWorkspace();publicPosts=[...initialPosts];renderPublic();reloadPublic();receiveAuthLink();
})();
