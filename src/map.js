export function streetMap(canvas, select) {
  const ctx=canvas.getContext('2d'), green='#006e4b', ink='#162f29', orange='#ff8b35'
  let model,w,h,z=1,cx=0,cy=0,scale,points,frame
  const redraw=()=>{ if(!frame) frame=requestAnimationFrame(draw) }
  const project=(x,y)=>[w/2+(x-cx)*scale,h/2-(y-cy)*scale]
  const point=u=>[points[u*2],points[u*2+1]]
  function circle([x,y],r,color,border,width=2){
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fillStyle=color
    ctx.fill()
    if(border){ctx.strokeStyle=border;ctx.lineWidth=width;ctx.stroke()}
  }
  function label([x,y],name,color='white'){
    ctx.fillStyle=color
    ctx.fillText(name,x,y)
  }
  function draw(){
    frame=null
    if(!model)return
    const {data:d,state:s,base,kind,rows,selected,walk,highlight,glyph}=model
    w=canvas.clientWidth
    h=canvas.clientHeight
    const ratio=devicePixelRatio
    canvas.width=w*ratio
    canvas.height=h*ratio
    ctx.scale(ratio,ratio)
    scale=Math.min(w,h*1.12)*z/(20*d.half)
    points=new Float32Array(d.xy.length)
    for(let i=0;i<points.length;i+=2){
      points[i]=w/2+(d.xy[i]-cx)*scale
      points[i+1]=h/2-(d.xy[i+1]-cy)*scale
    }
    ctx.lineCap=ctx.lineJoin='round'
    const paths=[new Path2D(),new Path2D()]
    for(let i=0;i<d.edges.length;i+=3){
      const a=d.edges[i],b=d.edges[i+1],length=d.edges[i+2]
      const path=paths[+(Math.max(s.left[a],s.left[b])>=length)]
      path.moveTo(points[a*2],points[a*2+1])
      path.lineTo(points[b*2],points[b*2+1])
    }
    function stroke(path,color,width){
      ctx.strokeStyle=color
      ctx.lineWidth=width
      ctx.stroke(path)
    }
    const size=Math.min(2,Math.sqrt(z))
    stroke(paths[0],'#d6d7ce',3*size)
    stroke(paths[1],'white',6*size)
    stroke(paths[1],'#28825f',3.4*size)
    const r=Math.max(2,Math.min(5,scale*61))
    for(const [u,x,y] of d.homes){
      const [a,b]=project(x,y),open=s.left[u]>=0,fresh=open&&base.left[u]<0
      ctx.save()
      ctx.translate(a,b)
      if(fresh)ctx.rotate(Math.PI/4)
      ctx.fillStyle=fresh?orange:open?green:'#fffefa'
      ctx.strokeStyle=fresh?'#994609':open?'white':'#919993'
      ctx.lineWidth=open?.85:1.25
      ctx.fillRect(-r,-r,r*2,r*2)
      ctx.strokeRect(-r,-r,r*2,r*2)
      ctx.restore()
    }
    for(const u of s.g.seats)circle(point(u),2.4,ink,'white',1)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    if(walk){
      const path=new Path2D()
      for(const u of walk.nodes)path.lineTo(...point(u))
      stroke(path,'white',9)
      stroke(path,ink,5)
      for(const [a,b] of walk.gaps){
        const gap=new Path2D()
        gap.moveTo(...point(a))
        gap.lineTo(...point(b))
        stroke(gap,'white',8)
        ctx.setLineDash([4,3])
        stroke(gap,'#8c27bc',6)
        ctx.setLineDash([])
      }
      for(const {to} of walk.stretches)circle(point(to),6,'white',ink,3)
    }
    ctx.font='bold 16px system-ui'
    for(const [type,u,name] of d.places)if(type===kind){
      const [x,y]=point(u)
      circle([x,y],13,green,'white',2.5)
      label([x,y],glyph)
      if(z>=3 && name){
        ctx.lineWidth=4
        ctx.strokeStyle='white'
        ctx.strokeText(name,x,y+24)
        label([x,y+24],name,ink)
      }
    }
    for(const i of [...rows.keys()].filter(i=>i!==highlight).concat(highlight>=0?[highlight]:[])){
      const p=point(rows[i].at)
      if(i===highlight)circle(p,22,'white',ink,3)
      circle(p,15,orange,ink)
      label(p,i+1,ink)
    }
    if(selected>=0){
      const [u,x,y]=d.homes[selected],p=project(x,y)
      if(walk){
        const link=new Path2D()
        link.moveTo(...p)
        link.lineTo(...point(u))
        ctx.setLineDash([3,4])
        stroke(link,ink,2)
      }
      circle(p,9,'white',ink,3)
      circle(p,4,ink)
    }
  }
  function zoom(f,x=w/2,y=h/2){
    if(!scale)return
    const next=Math.max(.55,Math.min(32,z*f))
    cx+=(x-w/2)*(1-z/next)/scale
    cy-=(y-h/2)*(1-z/next)/scale
    scale*=next/z
    z=next
    redraw()
  }
  function reset(){cx=cy=0;z=1;redraw()}
  const [plus,minus,fit]=document.querySelectorAll('.zoom button')
  plus.onclick=()=>zoom(1.5)
  minus.onclick=()=>zoom(1/1.5)
  fit.onclick=reset
  canvas.onwheel=e=>{
    e.preventDefault()
    zoom(Math.exp(-e.deltaY*.002),e.offsetX,e.offsetY)
  }
  canvas.onkeydown=e=>{
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
    if(dir){cx+=dir[0]*60/scale;cy+=dir[1]*60/scale;redraw()}
    else if(['+','='].includes(e.key))zoom(1.5)
    else if(e.key==='-')zoom(1/1.5)
    else return
    e.preventDefault()
  }
  const pointers=new Map(),pos=e=>[e.offsetX,e.offsetY]
  let start,moved,last
  function gesture(){
    const [[x,y],[a,b]=[x,y]]=pointers.values()
    return [(x+a)/2,(y+b)/2,Math.hypot(x-a,y-b)]
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,pos(e))
    start=pos(e)
    moved=pointers.size>1
  }
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId)||!scale)return
    const [a,b,d]=gesture()
    pointers.set(e.pointerId,pos(e))
    const [x,y,l]=gesture()
    if(Math.hypot(x-start[0],y-start[1])>5)moved=true
    cx-=(x-a)/scale
    cy+=(y-b)/scale
    if(d)zoom(l/d,x,y)
    redraw()
  }
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true}
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId)
    if(moved||!model)return
    const [x,y]=pos(e)
    if(last && e.timeStamp-last.time<350 && Math.hypot(x-last.x,y-last.y)<28){
      last=null
      zoom(2,x,y)
      return
    }
    last={x,y,time:e.timeStamp}
    let best=18,index=-1
    model.data.homes.forEach(([,a,b],i)=>{
      const [u,v]=project(a,b),dist=Math.hypot(x-u,y-v)
      if(dist<best){best=dist;index=i}
    })
    select(index,false)
  }
  new ResizeObserver(redraw).observe(canvas)
  return (next,focus)=>{
    if(next.data!==model?.data)reset()
    model=next
    if(focus){
      const xs=focus.map(p=>p[0]),ys=focus.map(p=>p[1])
      const width=Math.max(...xs)-Math.min(...xs),height=Math.max(...ys)-Math.min(...ys)
      cx=Math.min(...xs)+width/2
      cy=Math.min(...ys)+height/2
      z=Math.min(5,.72*Math.min(w/(width||1),h/(height||1))*20*model.data.half/Math.min(w,h*1.12))
    }
    redraw()
  }
}
