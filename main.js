const nav=document.querySelector('.nav'),menu=document.getElementById('menu'),burger=document.querySelector('.burger');
addEventListener('scroll',()=>nav.classList.toggle('s',scrollY>10),{passive:true});
burger.onclick=()=>{const o=menu.classList.toggle('open');burger.setAttribute('aria-expanded',String(o));};
menu.querySelectorAll('a').forEach(a=>a.onclick=()=>{menu.classList.remove('open');burger.setAttribute('aria-expanded','false');});

const emitEvent=(name,detail)=>dispatchEvent(new CustomEvent(name,{detail}));

// Active navigation link observer
const links=[...menu.querySelectorAll('a')];
const so=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(l=>l.classList.toggle('act',l.hash==='#'+e.target.id));}),{rootMargin:'-45% 0px -50% 0px'});
document.querySelectorAll('main section[id]').forEach(s=>so.observe(s));

// Artwork category filter & pagination
const artwork=[...document.querySelectorAll('.card')];
const categoryButtons=[...document.querySelectorAll('.filters button')];
const pageSize=6,workPrev=document.getElementById('workPrev'),workNext=document.getElementById('workNext');
let selectedCategory='featured',workPage=0;
const categoryItems=()=>artwork.filter(c=>selectedCategory==='all'||(selectedCategory==='featured'?c.hasAttribute('data-pick'):c.dataset.cat===selectedCategory));

function renderWork(reason='work'){
  const t=s=>window.__t?window.__t(s):s,items=categoryItems(),pages=Math.max(1,Math.ceil(items.length/pageSize));
  workPage=Math.min(workPage,pages-1);
  const visible=items.slice(workPage*pageSize,(workPage+1)*pageSize);
  artwork.forEach(c=>{c.hidden=!visible.includes(c);c.classList.toggle('hide',c.hidden);});
  categoryButtons.forEach(b=>{const selected=b.dataset.f===selectedCategory;b.classList.toggle('on',selected);b.setAttribute('aria-pressed',String(selected));b.querySelector('small').textContent=artwork.filter(c=>b.dataset.f==='all'||(b.dataset.f==='featured'?c.hasAttribute('data-pick'):c.dataset.cat===b.dataset.f)).length;});
  document.getElementById('workCount').textContent=(workPage*pageSize+1)+'–'+Math.min((workPage+1)*pageSize,items.length)+' / '+items.length;
  document.getElementById('workPage').textContent=t('Page')+' '+(workPage+1)+' / '+pages;
  workPrev.textContent='← '+t('Previous');workNext.textContent=t('Next')+' →';
  workPrev.disabled=workPage===0;workNext.disabled=workPage===pages-1;
  document.querySelector('.gallery-pager').hidden=pages===1;
  emitEvent('layoutchange',{reason});
}
categoryButtons.forEach(b=>b.onclick=()=>{selectedCategory=b.dataset.f;workPage=0;renderWork('filter');});
function turnPage(dir){
  workPage+=dir;
  renderWork('page');
  const isReduced=document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('artworkGrid').scrollIntoView({block:'start',behavior:isReduced?'instant':'smooth'});
}
workPrev.onclick=()=>turnPage(-1);workNext.onclick=()=>turnPage(1);
addEventListener('langchange',()=>renderWork('lang'));renderWork('init');

// Image lightbox (#lb)
const lb=document.getElementById('lb'),lbi=lb.querySelector('img'),lbp=lb.querySelector('p'),prev=lb.querySelector('.lb-prev'),next=lb.querySelector('.lb-next');
let last,active,sequence=[],imageIndex=0,oldOverflow='';
const renderImage=()=>{active=sequence[imageIndex];lbi.src=active.dataset.img;lbi.alt=active.dataset.title;lbp.textContent=active.dataset.title+' — '+active.dataset.sub;document.getElementById('lbCount').textContent=(imageIndex+1)+' / '+sequence.length;prev.hidden=next.hidden=sequence.length<2;};
const isVisibleFocusable=el=>{
  if(!el||!el.isConnected||el.hidden||el.closest('[hidden]'))return false;
  const r=el.getBoundingClientRect();
  return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=='hidden';
};
const openLightbox=(b,opener)=>{
  if(!b)return;
  last=opener||b;
  sequence=b.classList.contains('card')?categoryItems():[...document.querySelectorAll('.cert')];
  if(!sequence.includes(b))sequence=artwork;
  imageIndex=sequence.indexOf(b);
  renderImage();
  oldOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  lb.hidden=false;
  emitEvent('modalchange',{id:'lb',open:true});
  lb.querySelector('.x').focus();
};
document.querySelectorAll('[data-img]').forEach(b=>b.onclick=()=>openLightbox(b,b));
addEventListener('openlightbox',e=>{
  const d=e.detail;
  if(d&&d.card)openLightbox(d.card,d.opener||d.card);
});
const step=dir=>{imageIndex=(imageIndex+dir+sequence.length)%sequence.length;renderImage();};
prev.onclick=()=>step(-1);next.onclick=()=>step(1);
addEventListener('langchange',()=>{if(!lb.hidden&&active)renderImage();});
const close=()=>{
  if(lb.hidden)return;
  lb.hidden=true;
  document.body.style.overflow=oldOverflow;
  emitEvent('modalchange',{id:'lb',open:false});
  const focusTarget=isVisibleFocusable(last)?last:(isVisibleFocusable(active)?active:null);
  focusTarget&&focusTarget.focus({preventScroll:true});
};
lb.querySelector('.x').onclick=close;lb.onclick=e=>{if(e.target===lb)close();};
addEventListener('keydown',e=>{
  if(lb.hidden)return;
  if(e.key==='Escape'){e.preventDefault();close();}
  else if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}
  else if(e.key==='ArrowRight'){e.preventDefault();step(1);}
  else if(e.key==='Tab'){
    const buttons=[...lb.querySelectorAll('button')].filter(b=>!b.hidden);
    const first=buttons[0],end=buttons[buttons.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();end.focus();}
    else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus();}
  }
});

// Testimonials carousel
const qs=[...document.querySelectorAll('.qs blockquote')],dots=[...document.querySelectorAll('.dots button')];
let qi=0,t;
const show=i=>{qi=i;qs.forEach((q,j)=>q.classList.toggle('on',j===i));dots.forEach((d,j)=>d.classList.toggle('on',j===i));};
const auto=()=>{clearInterval(t);t=setInterval(()=>{if(document.documentElement.dataset.freeze==='1')return;show((qi+1)%qs.length);},7000);};
dots.forEach((d,i)=>d.onclick=()=>{show(i);auto();});auto();

// Contact form & Services enquiry prefill
const sel=document.querySelector('#cform select'),map={'Video Editing':'Video editing','Graphic Design':'Graphic design','Brand Identity':'Brand identity','AI & Creative Workflow':'AI / workflow'};
document.querySelectorAll('[data-type]').forEach(a=>a.addEventListener('click',()=>{sel.value=map[a.dataset.type];}));
document.getElementById('cform').onsubmit=e=>{
  e.preventDefault();
  const tr=s=>window.__t?window.__t(s):s;
  const f=new FormData(e.target);
  const type=tr(f.get('type'));
  const body=tr('Name')+': '+f.get('name')+'\n'+tr('Email')+': '+f.get('email')+'\n'+tr('Project type')+': '+type+'\n\n'+f.get('message');
  location.href='mailto:vanhnasook@gmail.com?subject='+encodeURIComponent(tr('Project enquiry')+' — '+type)+'&body='+encodeURIComponent(body);
};

// Inline video player (#vm) with Drive ID validation
(()=>{
  const DRIVE_ID_RE=/^[A-Za-z0-9_-]{20,}$/;
  const vm=document.getElementById('vm');if(!vm)return;
  const cards=[...document.querySelectorAll('.vcard[data-video],.vcard[data-video-src]')];
  const frameBox=vm.querySelector('.vm-frame'),frame=vm.querySelector('iframe'),vid=vm.querySelector('video'),cap=vm.querySelector('.vm-cap'),xb=vm.querySelector('.vm-x'),vPrev=vm.querySelector('.vm-prev'),vNext=vm.querySelector('.vm-next'),loading=vm.querySelector('.vm-loading');
  let idx=0,opener=null,prevOverflow='';
  const updateCap=()=>{
    const card=cards[idx];if(!card)return;
    const title=card.querySelector('h3')?.textContent.trim()||'',kind=card.querySelector('.eyebrow')?.textContent.trim()||'';
    const yearMatch=kind.match(/\b(19|20)\d{2}\b/);
    const suffix=yearMatch?yearMatch[0]:(kind&&!title.toLowerCase().includes(kind.toLowerCase())?kind:'');
    cap.textContent=(suffix?title+' · '+suffix:title)+' ('+(idx+1)+' / '+cards.length+')';
  };
  const stopMedia=()=>{
    if(frameBox)frameBox.classList.remove('is-vertical');
    if(frame){frame.onload=null;const cur=frame.getAttribute('src');if(cur&&cur!=='about:blank')frame.src='about:blank';frame.hidden=true;}
    if(vid){
      vid.onloadedmetadata=null;vid.onloadeddata=null;vid.oncanplay=null;vid.onplaying=null;vid.onerror=null;
      try{vid.pause();}catch(_){}
      vid.removeAttribute('src');vid.removeAttribute('poster');vid.load();vid.hidden=true;
    }
  };
  const render=()=>{
    const card=cards[idx];if(!card)return;
    stopMedia();
    const title=card.querySelector('h3')?.textContent.trim()||'';
    updateCap();
    if(loading)loading.hidden=false;
    if(vPrev)vPrev.hidden=cards.length<2;
    if(vNext)vNext.hidden=cards.length<2;
    const localSrc=card.dataset.videoSrc;
    const driveId=card.dataset.video;
    if(localSrc&&vid){
      if(frameBox)frameBox.classList.add('is-vertical');
      const done=()=>{if(loading)loading.hidden=true;};
      vid.title=title;vid.setAttribute('aria-label',title);
      const thumb=card.querySelector('img')?.getAttribute('src');
      if(thumb)vid.poster=thumb;
      vid.hidden=false;
      vid.onloadedmetadata=done;vid.onloadeddata=done;vid.oncanplay=done;vid.onplaying=done;vid.onerror=done;
      vid.src=localSrc;
      try{vid.currentTime=0;}catch(_){}
      const p=vid.play();
      if(p&&typeof p.catch==='function')p.catch(()=>{});
    }else if(driveId&&DRIVE_ID_RE.test(driveId)&&frame){
      if(frameBox)frameBox.classList.remove('is-vertical');
      frame.title=title;frame.hidden=false;
      frame.onload=()=>{if(loading)loading.hidden=true;};
      frame.src='https://drive.google.com/file/d/'+driveId+'/preview';
    }else if(loading){
      loading.hidden=true;
    }
  };
  const open=i=>{
    idx=i;opener=cards[i];
    prevOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    vm.hidden=false;
    emitEvent('modalchange',{id:'vm',open:true});
    render();
    xb.focus();
  };
  const stepV=d=>{idx=(idx+d+cards.length)%cards.length;render();};
  const closeV=()=>{
    if(vm.hidden)return;
    vm.hidden=true;
    stopMedia();
    document.body.style.overflow=prevOverflow;
    emitEvent('modalchange',{id:'vm',open:false});
    opener&&opener.focus({preventScroll:true});
  };
  cards.forEach((card,i)=>card.addEventListener('click',()=>open(i)));
  if(vPrev)vPrev.onclick=()=>stepV(-1);if(vNext)vNext.onclick=()=>stepV(1);
  xb.onclick=closeV;vm.addEventListener('click',e=>{if(e.target===vm)closeV();});
  addEventListener('keydown',e=>{
    if(vm.hidden)return;
    if(e.key==='Escape'){e.preventDefault();closeV();}
    else if(e.key==='ArrowLeft'){e.preventDefault();stepV(-1);}
    else if(e.key==='ArrowRight'){e.preventDefault();stepV(1);}
    else if(e.key==='Tab'){
      const focusable=[...vm.querySelectorAll('button,video,iframe')].filter(el=>!el.hidden);
      const first=focusable[0],end=focusable[focusable.length-1];
      if(first&&e.shiftKey&&document.activeElement===first){e.preventDefault();end.focus();}
      else if(end&&!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus();}
    }
  });
  addEventListener('langchange',()=>{if(!vm.hidden&&cards[idx])updateCap();});
})();
