const one=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
const tick=()=>{one('#clock').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())+' KST'}
tick();setInterval(tick,30000)
one('#theme').onclick=()=>{const el=document.documentElement;el.dataset.mode=el.dataset.mode==='dark'?'light':'dark';save('theme',el.dataset.mode)}
function rotate(nodes,active){
 nodes.forEach((el,n)=>el.hidden=n!==active)
}
if(one('.stage')){
 const reading=one('.reading-desk[data-until]')
 if(reading&&Date.now()>=Date.parse(reading.dataset.until))reading.hidden=true
 let slide=0,idx=0
 const panels=all('[data-cover]'),buttons=all('[data-select]'),news=all('.moving')
 idx=Math.max(0,news.findIndex(el=>!el.hidden))
 // 열린 탭에서는 읽던 위치와 선택한 기사를 유지하고, 확인한 새 기사만 속보 줄에 표시한다.
 const wire=one('.wireitems[data-issued]')
 if(wire){
  let nextCheck=Date.now()+120000,retry,busy=false,issued=Date.parse(wire.dataset.issued)
  const base=new URL(document.body.dataset.root,location.origin)
  const checkEdition=async()=>{
   if(busy||document.hidden||!navigator.onLine||!Number.isFinite(issued))return
   clearTimeout(retry)
   const left=nextCheck-Date.now()
   if(left>0){retry=setTimeout(checkEdition,left);return}
   nextCheck=Date.now()+120000
   retry=setTimeout(checkEdition,120000)
   busy=true
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000)
   try{
    const r=await fetch(new URL('rss.xml',base),{cache:'no-cache',redirect:'error',credentials:'omit',signal:controller.signal})
    if(!r.ok)return
    const xml=await r.text()
    if(xml.length>1000000||/<!DOCTYPE/i.test(xml))return
    const doc=new DOMParser().parseFromString(xml,'application/xml')
    if(doc.querySelector('parsererror'))return
    const item=doc.querySelector('rss > channel > item')
    const url=new URL(item.querySelector('link').textContent)
    const time=Date.parse(item.querySelector('pubDate').textContent)
    const title=item.querySelector('title').textContent.trim()
    if(!title||title.length>130||!Number.isFinite(time)||time<=issued||time>Date.now()+300000||
       !url.href.startsWith(base.href)||!/^news\/(?:desk-[a-f0-9]{18}|terms-[a-f0-9]{24}|brief-[a-z0-9-]+)\/$/.test(url.href.slice(base.href.length))||
       url.pathname===wire.dataset.newest||wire.contains(document.activeElement))return
    const latest=one('.chronicle')
    if(document.hidden||latest?.contains(document.activeElement))return
    const date=new Date(time)
    const stamp=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}).format(date)
    const label=one('.wiredate')
    if(label)label.textContent='기사 갱신 '+stamp
    // 대표 기사를 읽는 위치는 유지하고 새 송고만 최신난에 옮긴다. RSS의 마크업은 삽입하지 않는다.
    const entries=all('.chronicle a.statement')
    if(entries.length&&!entries.some(a=>a.pathname===url.pathname)){
     const headline=document.createElement('a'),info=document.createElement('div')
     const tag=document.createElement('b'),clock=document.createElement('time'),text=document.createElement('h3')
     headline.className='statement';headline.href=url.pathname
     tag.textContent='새 기사';text.textContent=title;clock.dateTime=date.toISOString()
     clock.textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date)
     info.append(tag,clock);headline.append(info,text)
     entries[0].before(headline);entries.at(-1).remove()
    }
    wire.dataset.issued=date.toISOString();wire.dataset.newest=url.pathname
    const fresh=one('#live-headline')||document.createElement('a')
    fresh.id='live-headline';fresh.className='moving';fresh.href=url.pathname
    fresh.textContent='새 기사 · '+title
    if(!fresh.isConnected){wire.prepend(fresh);news.unshift(fresh)}
    idx=0;rotate(news,0);issued=time
   }catch{}finally{clearTimeout(timer);busy=false}
  }
  retry=setTimeout(checkEdition,120000)
  window.addEventListener('online',checkEdition)
  document.addEventListener('visibilitychange',checkEdition)
  window.addEventListener('pageshow',checkEdition)
 }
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
 const validId=s=>typeof s==='string'&&!s.includes('..')&&/^[\w-][\w.-]*\/[\w-][\w.-]*$/.test(s)
 function usableCore(d){
  return d?.version==='hf-daily-v2'&&/^\d{4}-\d{2}-\d{2}$/.test(d.date)&&Number.isFinite(Date.parse(d.checked))&&
   Array.isArray(d.windows)&&d.windows.length===3&&d.windows.every((t,i)=>Number.isFinite(Date.parse(t))&&(!i||Date.parse(t)>Date.parse(d.windows[i-1])))&&
   Number.isSafeInteger(d.sample)&&d.sample>0&&/^[a-f0-9]{40}$/i.test(d.revision)&&
   Object.keys(labels).every(k=>Array.isArray(d[k])&&d[k].length>=5&&new Set(d[k].slice(0,5).map(r=>r.id)).size===5&&d[k].slice(0,5).every((r,i)=>
    validId(r.id)&&validId(r.source)&&r.url===hf+r.id&&typeof r.name==='string'&&r.name.trim()&&r.rank===i+1&&
    Number.isFinite(r.score)&&r.score>0&&r.score<=100&&Number.isFinite(r.coverage)&&r.downloads>=100&&r.likes>=3&&Number.isSafeInteger(r.downloads)&&Number.isSafeInteger(r.likes)&&
    [r.priorDownloads,r.priorLikes,r.change].every(n=>n===null||Number.isSafeInteger(n))))
 }
 const filterBox=one('.field-select'),filters=all('[data-field]'),mix=one('.interest-switch')
 const fieldNames={'text-generation':'텍스트 생성','image-text-to-text':'멀티모달'}
 let field='all',combined=false
 function subset(d,id){return d?.fields?.find?.(s=>s?.id===id)}
 function current(){return field==='all'?data:subset(data,field)}
 function selection(){return combined?'복합 급상승':(field==='all'?'':fieldNames[field]+' ')+labels[mode]}
 function verifyExtra(d){
  if(!d.scope&&!d.fields&&!d.interest)return true
  if(d.scope?.version!=='attention-v1'||!Array.isArray(d.fields)||d.fields.length!==2||!Array.isArray(d.interest))return false
  const valid=rows=>Array.isArray(rows)&&(rows.length===0||(rows.length===5&&usableCore({...d,popular:rows,trending:rows})))
  return Object.keys(fieldNames).every(id=>{
   const s=subset(d,id)
   return s&&Number.isSafeInteger(s.sample)&&s.sample>0&&['popular','trending'].every(m=>
    Number.isSafeInteger(s[m+'Count'])&&s[m+'Count']>=0&&valid(s[m])&&s[m].length===(s[m+'Count']>=5?5:0))
  })&&valid(d.interest)&&d.interest.every(r=>r.coverage===75&&Number.isInteger(r.hfRank)&&Number.isFinite(r.hfScore))
 }
 function reactions(row){
  const block=one('#rank-reactions'),box=one('#reaction-sources')
  box.replaceChildren()
  const channels=data.scope?.channels
  for(const [key,name] of [['mentions','Hacker News'],['github','GitHub · llama.cpp']]){
   const src=channels?.[key],item=src?.rows?.[row.id]
   if(!item&&channels){
    const line=element('div');line.append(element('span',name),element('strong','자료 미확인'));box.append(line);continue
   }
   if(!item||!Number.isSafeInteger(item.today)||!Number.isSafeInteger(item.prior)||item.today<0||item.prior<0)continue
   let url
   try{url=new URL(item.url)}catch{continue}
   if(url.protocol!=='https:'||url.username||url.password||
     !(key==='github'?url.hostname==='github.com'&&url.pathname.startsWith('/ggml-org/llama.cpp/'):
     ['hn.algolia.com','news.ycombinator.com'].includes(url.hostname)))continue
   const line=element('div'),a=element('a',name+' ↗')
   a.href=url.href
   line.append(a,element('strong',fmt(item.prior)+'명 → '+fmt(item.today)+'명'))
   box.append(line)
   one('#rank-window').append(element('p',name+' 확인 '+time(src.checked)))
  }
  block.hidden=!box.childElementCount
  if(!block.hidden)box.append(element('p','전일 → 이번 집계. 모델별로 같은 작성자는 구간에 한 번만 셉니다. 0명은 조사 범위 내 언급이 없었다는 뜻입니다.'))
 }
 const usable=d=>usableCore(d)&&verifyExtra(d)
 const snapshot=JSON.parse(one('#model-snapshot').textContent)
 let data=usable(snapshot)?snapshot:null,mode='popular',offline=false
 function basis(){
  const stale=data&&Date.now()-Date.parse(data.windows[2])>48*3600000
  const lead=one('#rank-headline'),top=data?.interest?.[0]
  if(lead&&data){
   const primary=top||data.trending[0]
   lead.textContent=data.date.slice(5).replace('-','.')+(top?' 복합':' HF')+' 급상승 1위 · '+primary.name
   lead.onclick=()=>{
    combined=!!top;field='all';show('trending')
    list.querySelector('button')?.focus({preventScroll:true})
   }
  }
  const label=combined?'복합 관심도 · '+data.scope.count+'개 비교':field==='all'?'HF 텍스트·멀티모달':fieldNames[field]+' · 후보 '+current()[mode+'Count']+'개'
  one('#basis').textContent=label+(data?' · '+data.date:'')+
   (offline?' · 저장본':stale?' · 갱신 지연':'')
 }
 function element(tag,text){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  return el
 }
 const dayMs=86400000
 function historyFor(row){
  const snapshots=new Map(),end=Date.parse(data.date)
  if(!Array.isArray(data.history)||data.history.length>30)return snapshots
  for(const point of data.history){
   if(!point||!/^\d{4}-\d\d-\d\d$/.test(point.date)||!Number.isFinite(Date.parse(point.date)))continue
   const stamp=Date.parse(point.date),rows=point[mode],depth=point[mode+'Depth']
   if(stamp>end||stamp<=end-30*dayMs||snapshots.has(stamp)||!/^[0-9a-f]{40}$/.test(point.revision)||
      !Array.isArray(point.windows)||point.windows.length!==3||!Number.isFinite(Date.parse(point.windows[2]))||
      time(point.windows[2]).slice(0,10)!==point.date||!Number.isInteger(depth)||depth<5||depth>20||
      !Array.isArray(rows)||rows.length>5||new Set(rows.map(r=>r?.rank)).size!==rows.length||
      !rows.every(r=>r&&validId(r.id)&&validId(r.source)&&Number.isInteger(r.rank)&&r.rank>0&&r.rank<=depth&&
        Number.isFinite(r.score)&&r.score>0&&r.score<=100&&Number.isSafeInteger(r.downloads)&&r.downloads>=100&&
        Number.isSafeInteger(r.likes)&&r.likes>=3))continue
   const matches=rows.filter(r=>r.id.toLowerCase()===row.id.toLowerCase())
   if(matches.length>1)continue
   const model=matches[0]
   if(stamp===end&&(point.revision!==data.revision||!model||['score','rank','downloads','likes','source'].some(k=>model[k]!==row[k])))continue
   snapshots.set(stamp,{model,depth,revision:point.revision})
  }
  return snapshots
 }
 function history(row){
  const section=one('#rank-history')
  if(!section)return
  if(combined||field!=='all'){section.hidden=true;return}
  const days=historyFor(row),end=Date.parse(data.date)
  section.hidden=!days.has(end)
  if(section.hidden)return
  const heading=one('#history-label'),range=one('#history-range'),content=one('#history-list')
  const buttons=all('#rank-history [data-days]'),expand=one('#history-more')
  const stamp=t=>new Date(t).toISOString().slice(0,10)
  const short=t=>stamp(t).slice(5).replace('-','.')
  heading.textContent=labels[mode]+' 이력'
  function draw(period,full=false){
   buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.days)===period)))
   const start=end-(period-1)*dayMs
   const dates=[...days.keys()].filter(d=>d>=start).sort((a,b)=>b-a)
   const ranks=dates.map(d=>days.get(d).model?.rank).filter(Boolean)
   const best=ranks.length?' · 최고 '+Math.min(...ranks)+'위':''
   range.textContent=short(start)+' – '+short(end)+' · '+dates.length+'일 집계'+best
   content.replaceChildren()
   let cursor=end
   function missing(first,last){
    const count=1+Math.round((last-first)/dayMs)
    if(count<1)return
    const li=element('li',(count===1?short(first):short(first)+' – '+short(last))+' 기록 없음')
    li.className='history-gap'
    content.append(li)
   }
   for(const date of (full?dates:dates.slice(0,5))){
    missing(date+dayMs,cursor)
    cursor=date-dayMs
    const {model,depth,revision}=days.get(date)
    const tr=element('li'),a=element('a',short(date))
    a.href=dataset+'/tree/'+revision+'/series'
    a.setAttribute('aria-label',stamp(date)+' 일간 원자료')
    tr.append(a)
    if(model){
     const rank=element('b',model.rank+'위'),bar=element('meter')
     bar.min=0;bar.max=100;bar.value=model.score
     bar.setAttribute('aria-hidden','true')
     tr.append(rank,bar,element('span',model.score.toFixed(2)+'점'))
     if(model.source!==row.source){
      const other=element('a','집계 모델 · '+model.source)
      other.href=hf+model.source
      other.className='history-origin'
      tr.append(other)
     }
    }else{
     const note=element('span','집계 '+depth+'위 안에 없음')
     note.className='history-out'
     tr.append(note)
    }
    content.append(tr)
   }
   if(full||dates.length<=5)missing(start,cursor)
   expand.hidden=dates.length<=5
   expand.textContent=full?'최근 5일만 보기':'나머지 '+(dates.length-5)+'일 보기'
   expand.setAttribute('aria-expanded',String(full))
   expand.onclick=()=>draw(period,!full)
  }
  for(const b of buttons)b.onclick=()=>draw(Number(b.dataset.days))
  draw(7)
 }
 function detail(row){
  const hot=mode==='trending'
  one('#rank-status').textContent=selection()+' '+row.rank+'위 · '+row.score.toFixed(2)+'점'
  one('#rank-name').textContent=row.name
  const delta=row.change
  one('#rank-change').textContent=combined?'HF 급상승 '+row.hfRank+'위 · '+row.hfScore.toFixed(2)+'점':delta!=null?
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
  one('#rank-reason').textContent=combined?
   '전일 대비 증가분을 보정한 뒤 다운로드 25, 좋아요 20, 소셜 20, GitHub 10의 비율로 합산했습니다. 감소한 지표는 0점입니다.':hot?
   '하루 다운로드 증가분과 좋아요 순증이 전날보다 모두 커졌습니다. 보정한 증가율을 25 대 20으로 반영했습니다.':
   '하루 다운로드 증가분과 좋아요 순증을 로그로 보정해 각각 40%, 60% 반영했습니다.'
  one('#rank-sample').textContent=combined?
   'HF 급상승 '+data.scope.candidates+'개 중 두 출처를 대조한 '+data.scope.count+'개를 비교했습니다. 일부 공개 토론만 반영한 제한적 표본입니다.':
   'HF '+(field==='all'?'텍스트 생성·멀티모달':fieldNames[field])+' 모델 '+fmt(current().sample)+'개 표본. '+(hot?
   'HF 두 지표만으로 순위를 냈습니다. 소셜과 GitHub를 함께 계산한 순위는 별도로 표시합니다.':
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
  reactions(row)
  history(row)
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
  if(!subset(data,field))field='all'
  filterBox.hidden=!data?.fields
  filterBox.classList.toggle('mixed',combined)
  for(const btn of filters)btn.hidden=combined
  mix.hidden=!data?.scope
  mix.setAttribute('aria-pressed',String(combined))
  mix.innerHTML=combined?'전체 급상승으로 돌아가기 <span aria-hidden="true">↩</span>':'소셜·GitHub 관심도 <span aria-hidden="true">→</span>'
  for(const btn of filters)btn.setAttribute('aria-pressed',String(!combined&&btn.dataset.field===field))
  if(combined)list.setAttribute('data-mix','')
  else list.removeAttribute('data-mix')
  const items=(combined?data.interest:(current()?.[mode]||[])).slice(0,5).map(i=>{
   const li=element('li'),button=element('button'),name=element('span')
   button.type='button'
   button.title=i.id
   button.setAttribute('aria-haspopup','dialog')
   button.setAttribute('aria-controls','rank-detail')
   button.setAttribute('aria-description',i.rank+'위 · 순위 근거 보기')
   if(i.name.length>20)name.className='long-name'
   name.append(i.name,element('em',i.id.split('/')[0]))
   const points=element('small',i.score.toFixed(2)+'점')
   const movement=combined?'HF '+i.hfRank+'위':i.new?'신규':i.change==null?'':i.change===0?'유지':(i.change>0?'▲ ':'▼ ')+Math.abs(i.change)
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
  if(!items.length){
   const li=element('li')
   li.className='withheld'
   const reason=combined?'두 출처에서 비교 가능한 표본이 부족합니다.':field!=='all'?'후보 '+current()[mode+'Count']+'개 · 5개부터 순위를 공개합니다.':'집계할 자료가 충분하지 않습니다.'
   li.append(element('strong',selection()+' 집계 보류'),element('p',reason))
   items.push(li)
  }
  list.replaceChildren(...items)
  list.setAttribute('aria-label',selection())
  basis()
  for(const btn of tabs){
   btn.disabled=!data?.[btn.dataset.list].length
   btn.setAttribute('aria-pressed',String(!combined&&btn.dataset.list===mode))
  }
 }
 for(const btn of tabs)btn.onclick=()=>{combined=false;show(btn.dataset.list)}
 for(const btn of filters)btn.onclick=()=>{field=btn.dataset.field;combined=false;show(mode)}
 mix.onclick=()=>{combined=!combined;field='all';show('trending')}
 combined=location.hash==='#interest'&&!!data?.scope
 show(combined?'trending':'popular')
 fetch(document.body.dataset.root+'models.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(latest=>{
  if(!usable(latest)||(!latest.popular.length&&!latest.trending.length))throw Error()
  const freshness=d=>Object.keys(d.scope?.channels||{}).length*100+(d.scope?.matched||0)
  if(data&&(latest.date<data.date||(latest.date===data.date&&Date.parse(latest.checked)<=Date.parse(data.checked)&&
    !(latest.revision===data.revision&&freshness(latest)>freshness(data)))))return
  if(data?.fields&&!latest.fields)throw Error()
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
