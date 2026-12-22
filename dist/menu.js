const root = $('.menu'), search = $('.search input'), notice = $('#notice')
const cards = all('.item'), empty = $('#empty'), reset = $('#empty button')
const weekday = ['','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy','Chủ nhật']
const format = new Intl.DateTimeFormat('en-GB', {
  timeZone: root.dataset.zone, year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
})
function vietnam(now) {
  const parts = Object.fromEntries(format.formatToParts(now).map(p => [p.type,p.value]))
  const {day,month,year,hour,minute,second} = parts
  return {iso:String(new Date(Date.UTC(+year,+month-1,+day)).getUTCDay()||7),
    date:[day,month,year].join('/'),
    delay:((24-hour)*3600-minute*60-second)*1000-now.getMilliseconds()}
}
function norm(s) {
  return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d').trim().replace(/\s+/g,' ')
}
const names = new Map(cards.map(c=>[c,norm(c.querySelector('strong').textContent)]))
function readDay() {
  const raw = new URLSearchParams(location.search).get('thu')
  return /^(all|[1-7])$/.test(raw) ? raw : 'today'
}
let day=readDay(), clock=vietnam(new Date()), timer
function address(card) {
  const query = day==='today' ? '' : '?thu='+day
  history.replaceState(null,'',location.pathname+query+(card?'#mon-'+card.dataset.item:''))
}
function render() {
  const selected = day==='today'?clock.iso:day
  const query = norm(search.value)
  let count=0
  for (const c of cards) {
    c.hidden = !(selected==='all'||c.dataset.days.includes(selected)) || !names.get(c).includes(query)
    if (!c.hidden) count++
  }
  for (const g of all('.group')) {
    g.hidden = !g.querySelector('.item:not([hidden])')
    $('.jumps a[href="#'+g.id+'"]').hidden=g.hidden
  }
  for (const b of all('[data-day]')) b.setAttribute('aria-pressed',b.dataset.day===day)
  $('[data-day=today]').textContent=day==='today'?'Hôm nay':'Về hôm nay'
  root.classList.toggle('weekly',day==='all')
  $('#date').textContent=day==='today'?'Hôm nay · '+weekday[selected]+', '+clock.date:day==='all'?'Cả tuần':'Lịch '+weekday[selected]
  $('#count').textContent=count+' mục'
  empty.hidden=count!==0
  reset.textContent=day==='all'?'Xóa tìm kiếm':'Tìm trong cả tuần'
  notice.hidden=true
}
function select(d) {
  day=d
  address()
  render()
}
for(const b of all('[data-day]')) b.onclick=()=>select(b.dataset.day)
search.oninput=()=>select(day)
reset.onclick=()=>{
  if(day==='all') search.value=''
  select('all')
  search.focus()
}

function openItem(c) {
  detail.replaceChildren()
  const info=c.querySelector('.info').cloneNode(true)
  info.querySelector('strong').id='dialogTitle'
  const dish=c.querySelector('.dish')?.cloneNode(true)
  if (dish) {
    for(const img of dish.querySelectorAll('img')) {
      img.loading='eager'
      img.removeAttribute('srcset')
    }
    const real=dish.querySelector('.real')
    detail.append(dish)
    if(real) {
      const credit=document.createElement('a')
      credit.className='credit'
      credit.href=real.dataset.source
      credit.textContent=real.dataset.credit+' ↗'
      credit.target='_blank'
      credit.rel='noopener noreferrer'
      detail.append(credit)
    }
  }
  const share=document.createElement('button')
  share.className='btn'
  share.id='share'
  share.textContent='Sao chép liên kết món'
  const status=document.createElement('div')
  status.setAttribute('role','status')
  share.onclick=async()=>{
    const url=location.origin+location.pathname+'?thu=all#mon-'+c.dataset.item
    try {
      await navigator.clipboard.writeText(url)
      status.textContent='Đã sao chép liên kết'
    } catch {
      const input=document.createElement('input')
      input.readOnly=true
      input.value=url
      status.textContent='Sao chép đường dẫn bên dưới'
      status.append(input)
      input.select()
    }
  }
  detail.append(info,share,status)
  address(c)
  show(c)
}
for(const c of cards) c.onclick=()=>openItem(c)
dialog.addEventListener('close',()=>{if (!dialog.open) address()})
function follow() {
  if(!location.hash.startsWith('#mon-')) return
  const c=cards.find(c=>c.dataset.item===location.hash.slice(5))
  if(c && !c.hidden) {
    c.scrollIntoView({block:'center'})
    openItem(c)
  } else {
    notice.hidden=false
    notice.textContent='Không tìm thấy mã món này.'
    if(c) {
      notice.textContent=c.querySelector('strong').textContent+' không có trong lựa chọn này. Lịch phục vụ • '+c.querySelector('.schedule').textContent+' '
      const btn=document.createElement('button')
      btn.className='textlink'
      btn.textContent='Xem cả tuần'
      btn.onclick=()=>{search.value='';select('all');c.scrollIntoView({block:'center'});openItem(c)}
      notice.append(btn)
    }
  }
}
function refresh() {
  clearTimeout(timer)
  const next=vietnam(new Date())
  const changed=clock.date!==next.date
  clock=next
  if(changed && day==='today') {
    render()
    if(dialog.open && opener.hidden) dialog.close()
  }
  timer=setTimeout(refresh,Math.max(1,clock.delay))
}
document.addEventListener('visibilitychange',refresh)
window.addEventListener('pageshow',refresh)
window.addEventListener('focus',refresh)
window.addEventListener('hashchange',()=>{
  day=readDay()
  if (location.hash.startsWith('#mon-')) {
    // An explicit shared link must win over an old search in this tab.
    search.value=''
    if (dialog.open) {
      const path=location.href
      dialog.addEventListener('close',()=>{
        history.replaceState(null,'',path)
        follow()
      },{once:true})
      render()
      dialog.close()
      return
    }
  }
  render()
  follow()
})
render()
refresh()
follow()
root.classList.add('ready')
