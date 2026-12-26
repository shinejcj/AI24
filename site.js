const one=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
const tick=()=>{one('#clock').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())+' KST'}
tick();setInterval(tick,30000)
one('#theme').onclick=()=>{const el=document.documentElement;el.dataset.mode=el.dataset.mode==='dark'?'light':'dark';save('theme',el.dataset.mode)}
function rotate(nodes,active){
 nodes.forEach((el,n)=>el.hidden=n!==active)
}
if(one('.stage')){
 let slide=0,idx=0
 const panels=all('[data-cover]'),buttons=all('[data-select]'),news=all('.moving')
 function show(n){
  slide=(panels.length+n)%panels.length
  rotate(panels,slide)
  buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===slide)))
 }
 all('[data-turn]').forEach(b=>b.onclick=()=>show(slide+Number(b.dataset.turn)))
 buttons.forEach((b,n)=>b.onclick=()=>show(n))
 all('[data-move]').forEach(b=>b.onclick=()=>{idx=(idx+Number(b.dataset.move)+news.length)%news.length;rotate(news,idx)})
 const box=one('.show')
 let x,y
 box.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY}
 box.ontouchend=e=>{
 const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y
 if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)show(slide+(dx<0?1:-1))
 }
 box.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(slide+(e.key==='ArrowLeft'?-1:1));buttons[slide].focus()}}
}
if(one('#ranking')){
 const dialog=one('#rank-detail'),list=one('#ranking'),tabs=all('[data-list]')
 const stories=JSON.parse(one('#model-stories').textContent)
 const labels={popular:'일간 인기',trending:'급상승'}
 const fmt=n=>n==null?'미확인':n.toLocaleString('ko-KR')
 const signed=n=>n==null?'미확인':(n>0?'+':'')+fmt(n)
 const time=t=>new Date(Date.parse(t)+9*3600000).toISOString().slice(0,19).replace('T',' ')
 const hf='https://huggingface.co/'
 const dataset=hf+'datasets/modelpulse/model-pulse-data'
 const validId=s=>typeof s==='string'&&/^[\w-][\w.-]*\/[\w-][\w.-]*$/.test(s)
 function usable(d){
  return d?.version==='hf-daily-v2'&&/^\d{4}-\d{2}-\d{2}$/.test(d.date)&&Number.isFinite(Date.parse(d.checked))&&
   Array.isArray(d.windows)&&d.windows.length===3&&d.windows.every((t,i)=>Number.isFinite(Date.parse(t))&&(!i||Date.parse(t)>Date.parse(d.windows[i-1])))&&
   Number.isSafeInteger(d.sample)&&d.sample>0&&/^[a-f0-9]{40}$/i.test(d.revision)&&
   Object.keys(labels).every(k=>Array.isArray(d[k])&&d[k].length>=5&&new Set(d[k].slice(0,5).map(r=>r.id)).size===5&&d[k].slice(0,5).every((r,i)=>
    validId(r.id)&&validId(r.source)&&r.url===hf+r.id&&typeof r.name==='string'&&r.name.trim()&&r.rank===i+1&&
    Number.isFinite(r.score)&&r.score>0&&r.score<=100&&Number.isFinite(r.coverage)&&r.downloads>=100&&r.likes>=3&&Number.isSafeInteger(r.downloads)&&Number.isSafeInteger(r.likes)&&
    [r.priorDownloads,r.priorLikes,r.change].every(n=>n===null||Number.isSafeInteger(n))))
 }
 const snapshot=JSON.parse(one('#model-snapshot').textContent)
 let data=usable(snapshot)?snapshot:null,mode='popular',offline=false
 function basis(){
  const stale=data&&Date.now()-Date.parse(data.windows[2])>48*3600000
  const label=data?.[mode].length?labels[mode]+' 점수':'자료 부족'
  one('#basis').textContent='HF 텍스트·멀티모달 · '+label+(data?' · '+data.date:'')+
   (offline?' · 저장본':stale?' · 갱신 지연':'')
 }
 function element(tag,text){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  return el
 }
 function detail(row){
  const hot=mode==='trending'
  one('#rank-status').textContent=labels[mode]+' '+row.rank+'위 · '+row.score.toFixed(2)+'점'
  one('#rank-name').textContent=row.name
  const delta=row.change
  one('#rank-change').textContent=delta!=null?
   '전일 '+(row.rank+delta)+'위 · '+(delta===0?'순위 유지':Math.abs(delta)+'계단 '+(delta>0?'상승':'하락')):
   row.new===true?'상위 20위 신규 진입':'전일 순위 미확인'
  const metrics=one('#rank-metrics')
  metrics.replaceChildren()
  for(const [label,now,prior] of [['다운로드',row.downloads,row.priorDownloads],['좋아요 순증',row.likes,row.priorLikes]]){
   const tr=element('tr'),th=element('th',label)
   th.scope='row'
   tr.append(th,element('td',fmt(now)),element('td',fmt(prior)),element('td',signed(prior==null?null:now-prior)))
   metrics.append(tr)
  }
  one('#rank-reason').textContent=hot?
   '하루 다운로드 증가분과 좋아요 순증이 전날보다 모두 커졌습니다. 보정한 증가율을 25 대 20으로 반영했습니다.':
   '하루 다운로드 증가분과 좋아요 순증을 로그로 보정해 각각 40%, 60% 반영했습니다.'
  one('#rank-sample').textContent='HF 텍스트 생성·멀티모달 모델 '+fmt(data.sample)+'개 표본. '+(hot?
   '소셜·GitHub 자료가 부족해 관심도 배점 75점 중 '+fmt(row.coverage)+'점에 해당하는 두 지표만 사용했습니다.':
   '다운로드와 좋아요로 추정한 관심도입니다. 전체 이용자 수나 성능을 뜻하지 않습니다.')
  const [start,prev,end]=data.windows.map(time)
  const source=validId(row.source)?row.source:row.id
  one('#rank-source').textContent=(source!==row.id?'점수에 반영한 변형 모델 · ':'집계 모델 ')+source
  one('#rank-window').replaceChildren(
   element('p','한국시간(KST) · 자료 공개 시각 기준'),
   element('p','이번 집계 '+prev+' ~ '+end),
   element('p','전일 집계 '+start+' ~ '+prev),
   element('p','최종 확인 '+time(data.checked)))
  const links=one('#rank-links')
  links.replaceChildren()
  function link(label,href){
   const a=element('a',label)
   a.href=href
   links.append(a)
  }
  link('허깅페이스 모델 ↗',row.url)
  if(source!==row.id)link('집계 변형 ↗',hf+source)
  link('일별 데이터 ↗',dataset+'/tree/'+data.revision+'/series')
  link('원본 통계 ↗',hf+'datasets/cfahlgren1/hub-stats')
  const article=stories.find(a=>a.id===row.id)
  if(article)link(article.title,article.href)
  dialog.querySelector('details').open=false
  dialog.showModal()
  dialog.scrollTop=0
 }
 one('#rank-close').onclick=()=>dialog.close()
 dialog.onclick=e=>{
  const b=dialog.getBoundingClientRect()
  if(e.target===dialog&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dialog.close()
 }
 function show(next){
  mode=next
  const items=(data?.[mode]||[]).slice(0,5).map(i=>{
   const li=element('li'),button=element('button'),name=element('span')
   button.type='button'
   button.title=i.id
   button.setAttribute('aria-haspopup','dialog')
   button.setAttribute('aria-controls','rank-detail')
   button.setAttribute('aria-description',i.rank+'위 · 순위 근거 보기')
   if(i.name.length>20)name.className='long-name'
   name.append(i.name,element('em',i.id.split('/')[0]))
   const points=element('small',i.score.toFixed(2)+'점')
   const movement=i.new?'신규':i.change==null?'':i.change===0?'유지':(i.change>0?'▲ ':'▼ ')+Math.abs(i.change)
   if(movement){
    const mark=element('b',movement)
    mark.className=i.new||i.change>0?'up':i.change<0?'downrank':'steady'
    points.append(mark)
   }
   button.append(name,points)
   button.onclick=()=>detail(i)
   li.append(button)
   return li
  })
  if(!items.length)items.push(element('li','집계할 자료가 충분하지 않습니다.'))
  list.replaceChildren(...items)
  list.setAttribute('aria-label',labels[mode])
  basis()
  for(const btn of tabs){
   btn.disabled=!data?.[btn.dataset.list].length
   btn.setAttribute('aria-pressed',String(btn.dataset.list===mode))
  }
 }
 for(const btn of tabs)btn.onclick=()=>show(btn.dataset.list)
 show(data&&!data.popular.length&&data.trending.length?'trending':'popular')
 fetch(document.body.dataset.root+'models.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(latest=>{
  if(!usable(latest)||(!latest.popular.length&&!latest.trending.length))throw Error()
  if(data&&(latest.date<data.date||Date.parse(latest.checked)<=Date.parse(data.checked)))return
  if(data&&tabs.some(btn=>data[btn.dataset.list].length&&!latest[btn.dataset.list].length))throw Error()
  const refresh=()=>{
   const active=Array.from(list.querySelectorAll('button')).indexOf(document.activeElement)
   data=latest
   show(data[mode].length?mode:data.popular.length?'popular':'trending')
   if(active!==-1)list.querySelectorAll('button')[active]?.focus({preventScroll:true})
  }
  if(dialog.open)dialog.addEventListener('close',refresh,{once:true})
  else refresh()
 }).catch(()=>{offline=!!data;basis()})
}
const form=one('form[role=search]')
if(form){
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
 const filter=()=>{
 const q=norm(form.elements.q.value)
 for(const r of all('#results .row'))r.hidden=!norm(r.textContent+r.dataset.text+r.dataset.tags).includes(q)
 one('#empty').hidden=!!one('#results .row:not([hidden])')
 }
 form.elements.q.value=new URLSearchParams(location.search).get('q')||''
 form.oninput=filter;filter()
}
if(one('#prefs')){
 const rows=all('#results .row'),fields=all('#prefs input')
 let selected=[]
 try{selected=JSON.parse(localStorage.getItem('prefs')||'[]')}catch{}
 fields.forEach(f=>f.checked=selected.includes(f.value))
 const sort=()=>{
 const choices=fields.filter(f=>f.checked).map(f=>f.value)
 save('prefs',JSON.stringify(choices))
 const score=r=>choices.filter(c=>r.dataset.tags.includes(c)).length
 one('#results').replaceChildren(...rows.slice().sort((a,b)=>score(b)-score(a)))
 }
 one('#prefs').onchange=sort;one('#clear').onclick=()=>{fields.forEach(f=>f.checked=false);sort()};sort()
}
