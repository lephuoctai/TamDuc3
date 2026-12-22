const $ = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const dialog = $('dialog'), detail = $('#detail')
let opener
function show(from) {
  opener = from
  dialog.showModal()
  dialog.scrollTop = 0
}
$('.close').onclick = () => dialog.close()
dialog.onclick = e => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
  }
}
dialog.addEventListener('close', () => {
  if (dialog.open) return
  detail.replaceChildren()
  opener?.focus({preventScroll:true})
})

const gallery = $('[data-gallery]')
// Shuffle once. Keep focus, reading order and lightbox navigation in sync.
function arrangeAlbum(album) {
  const tiles = [...album.children]
  for (let n=tiles.length-1; n>0; n--) {
    const k=Math.floor(Math.random()*(n+1))
    ;[tiles[k],tiles[n]]=[tiles[n],tiles[k]]
  }
  album.append(...tiles)
  const seed=Math.floor(Math.random()*2147483646)+1
  let lastWidth=0
  function layout() {
    const width=album.getBoundingClientRect().width
    if (!width) return
    lastWidth=width
    const gap=Math.min(12,Math.max(4,width*.006))
    const mobile=width<620
    const target=mobile ? width*.57 : Math.min(560,width<980 ? width*.46 : width*.34)
    const photos=[...album.children].map(el=>{
      const img=el.firstElementChild
      const w=img.naturalWidth || Number(img.getAttribute('width'))
      const h=img.naturalHeight || Number(img.getAttribute('height'))
      return {el,w,ratio:w/h}
    })
    if(!photos.length) return
    let state=seed
    const random=()=> (state=state*16807%2147483647)/2147483647
    // Each band can combine single photos and unequal pairs stacked vertically.
    // Solve for a shared height, preserving every original aspect ratio.
    const best=Array(photos.length+1)
    best[photos.length]={score:0}
    for(let start=photos.length-1;start>=0;start--) {
      function explore(end,columns,pairs) {
        if(columns.length && pairs<columns.length){
          const sum=columns.reduce((a,c)=>a+c.ratio,0)
          const inset=columns.reduce((a,c)=>a+(c.second?gap*c.ratio:0),0)
          const height=(width-gap*(columns.length-1)+inset)/sum
          let score=best[end].score+5*Math.log(height/target)**2+random()*.9
          if(!pairs && end-start>1) score+=mobile ? .22 : .68
          if(mobile && columns.length===1 && columns[0].ratio>1.2)score-=.55
          for(const c of columns) {
            const size=c.ratio*(height-(c.second?gap:0))
            for(const photo of c.second?[c.first,c.second]:[c.first]) {
              const edge=Math.min(size,size/photo.ratio)
              score+=Math.max(0,(Math.min(width*.265,155)-edge)/30)**2
              score+=.6*(size/photo.w)**2
            }
          }
          if(!best[start] || score<best[start].score)best[start]={score,columns,height,end}
        }
        if(end===photos.length || columns.length>=(mobile?2:5))return
        const first=photos[end], second=photos[end+1]
        explore(end+1,[...columns,{first,ratio:first.ratio}],pairs)
        if(second && pairs<(mobile?1:2)){
          const ratio=1/(1/first.ratio+1/second.ratio)
          explore(end+2,[...columns,{first,second,ratio}],pairs+1)
        }
      }
      explore(start,[],0)
    }
    let y=0
    for(let i=0;i<photos.length;){
      const {columns,height,end}=best[i]
      let x=0
      for(const {first,second,ratio} of columns) {
        const w=ratio*(height-(second?gap:0))
        const h=w/first.ratio
        function place(photo,top) {
          Object.assign(photo.el.style,{left:x+'px',top:top+'px',width:w+'px',height:w/photo.ratio+'px'})
        }
        place(first,y)
        if(second)place(second,y+h+gap)
        x+=w+gap
      }
      i=end
      y+=height+gap
    }
    album.style.height=(y-gap)+'px'
    album.classList.add('arranged')
  }
  layout()
  new ResizeObserver(()=>{if(album.getBoundingClientRect().width!==lastWidth)layout()}).observe(album)
  album.addEventListener('load',e=>{
    const img=e.target
    if(img.naturalWidth*Number(img.getAttribute('height'))!==img.naturalHeight*Number(img.getAttribute('width')))layout()
  },true)
  new MutationObserver(layout).observe(album,{childList:true})
}
if (gallery) arrangeAlbum(gallery.querySelector('.album'))


function broken(img) {
  if (img.closest('[data-photo]')) {
    img.closest('[data-photo]').remove()
    gallery.hidden = !gallery.querySelector('[data-photo]')
  } else if(img.closest('.viewer')) {
    dialog.close()
  } else {
    if (img.matches('.real')) img.closest('.dish')?.classList.remove('loaded')
    if (img.closest('#detail')) detail.querySelector('.credit')?.remove()
    img.remove()
  }
}
document.addEventListener('error', e => {
  if (e.target instanceof HTMLImageElement) broken(e.target)
}, true)
function loaded(img) {
  if (img.matches('.real')) img.parentElement?.classList.add('loaded')
}
document.addEventListener('load', e => {
  if (e.target instanceof HTMLImageElement) loaded(e.target)
}, true)
for (const img of all('img')) if (img.complete) img.naturalWidth ? loaded(img) : broken(img)
let currentPhoto, touchX
function displayPhoto(button) {
  currentPhoto=button
  const img=button.querySelector('img').cloneNode()
  img.loading='eager'
  img.removeAttribute('width')
  img.removeAttribute('height')
  dialog.setAttribute('aria-label',img.alt)
  dialog.removeAttribute('aria-labelledby')
  detail.replaceChildren(img)
}
function turn(delta) {
  const list=all('[data-photo]')
  if(list.length) displayPhoto(list[(list.indexOf(currentPhoto)+delta+list.length)%list.length])
}
for (const b of all('[data-photo]')) b.onclick=()=>{
  dialog.classList.add('viewer')
  displayPhoto(b)
  if(all('[data-photo]').length>1) for(const direction of [-1,1]){
    const btn=document.createElement('button')
    btn.className='turn '+(direction<0?'prev':'next')
    btn.setAttribute('aria-label',direction<0?'Ảnh trước':'Ảnh sau')
    btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(direction<0?'M15 5 8 12l7 7':'M9 5l7 7-7 7')+'"/></svg>'
    btn.onclick=()=>turn(direction)
    dialog.append(btn)
  }
  show(b)
}
dialog.addEventListener('keydown',e=>{
  if(!currentPhoto)return
  if(e.key==='ArrowRight')turn(1)
  if(e.key==='ArrowLeft')turn(-1)
})
detail.addEventListener('touchstart',e=>{touchX=e.touches.length===1?e.touches[0].clientX:null},{passive:true})
detail.addEventListener('touchend',e=>{
  if(!currentPhoto||touchX==null)return
  const dx=e.changedTouches[0].clientX-touchX
  if(Math.abs(dx)>50) turn(dx<0?1:-1)
  touchX=null
})
detail.addEventListener('click',()=>{if(currentPhoto)dialog.close()})
dialog.addEventListener('close',()=>{
  if(dialog.open || !currentPhoto)return
  currentPhoto=null
  all('.viewer .turn').forEach(b=>b.remove())
  dialog.classList.remove('viewer')
  dialog.removeAttribute('aria-label')
  dialog.setAttribute('aria-labelledby','dialogTitle')
})

const reviewLink = $('[data-mobile-reviews]')
if (reviewLink && (navigator.userAgentData?.mobile || /Android|iPhone|iPod/i.test(navigator.userAgent))) {
  reviewLink.href = reviewLink.dataset.mobileReviews
  reviewLink.firstChild.textContent = reviewLink.dataset.label + ' '
}

