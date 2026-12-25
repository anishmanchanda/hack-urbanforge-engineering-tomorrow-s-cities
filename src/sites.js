// Archived extracts lack highway tags. Intersect the normal to the path
// with other mapped segments. Look for an outer line in a roughly symmetric
// three-line street. Offsets are geometry evidence only, never pavement width.
export function sidePaths(data) {
  const {edges,xy,street,streets,half}=data
  const neighbours=Array.from(street,()=>[])
  const grid=new Map(), cell=300 // decimetres
  for(let i=0;i<edges.length;i+=3){
    const a=edges[i], b=edges[i+1]
    neighbours[a].push(b)
    neighbours[b].push(a)
    const key=Math.floor(xy[2*a]/cell)+','+Math.floor(xy[2*a+1]/cell)
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(i)
  }
  const paths=new Map()
  for(let u=0;u<street.length;u++){
    const x=xy[2*u],y=xy[2*u+1]
    if(!streets[street[u]]||neighbours[u].length!==2||Math.max(Math.abs(x),Math.abs(y))>half*10)continue
    const [p,q]=neighbours[u]
    const dx=xy[2*q]-xy[2*p],dy=xy[2*q+1]-xy[2*p+1],length=Math.hypot(dx,dy)
    if(!length)continue
    const ax=dx/length,ay=dy/length
    const offsets=[]
    const cx=Math.floor(x/cell),cy=Math.floor(y/cell)
    for(let i=cx-2;i<=cx+2;i++)for(let j=cy-2;j<=cy+2;j++){
      const segments=grid.get(i+','+j)
      if(!segments)continue
      for(const k of segments){
        const a=edges[k],b=edges[k+1]
        if(a===u||b===u||street[a]!==street[u]||street[b]!==street[u])continue
        const vx=xy[2*b]-xy[2*a],vy=xy[2*b+1]-xy[2*a+1]
        const dot=vx*ax+vy*ay
        if(!dot||Math.abs(dot)<.97*Math.hypot(vx,vy))continue
        const rx=xy[2*a]-x,ry=xy[2*a+1]-y
        const t=-(rx*ax+ry*ay)/dot
        if(t<0||t>1)continue
        const offset=((rx+t*vx)*ay-(ry+t*vy)*ax)/10
        if(Math.abs(offset)>=2.5&&Math.abs(offset)<=26)offsets.push(offset)
      }
    }
    if(offsets.length<2||offsets.some(d=>d*offsets[0]<0))continue
    const distances=offsets.map(Math.abs).sort((a,b)=>a-b)
    const near=distances[0], far=distances.find(d=>d-near>=2.5)
    if(near<=13&&far&&far-near<=13&&near/(far-near)>=.5&&near/(far-near)<=2)
      paths.set(u,[near,far])
  }
  return paths
}

// Draw locally around actual seat clusters. Give each in-square seat one
// opportunity to anchor a draw, independently of local graph density.
export function localPools(data,spot){
  const {xy,seats,half,street,streets}=data
  const occupied=new Set(seats)
  const inside=seats.filter(u=>Math.max(Math.abs(xy[2*u]),Math.abs(xy[2*u+1]))<=half*10)
  const sites=[]
  for(let u=0;u<spot.length;u++)if(spot[u]===u&&!occupied.has(u))sites.push(u)
  const pools=[]
  for(const v of inside){
    const nearby=[],same=[]
    for(const u of sites){
      const dx=xy[2*u]-xy[2*v],dy=xy[2*u+1]-xy[2*v+1]
      if(dx*dx+dy*dy>1000**2)continue
      nearby.push(u)
      if(street[u]===street[v]&&streets[street[u]])same.push(u)
    }
    if(nearby.length)pools.push(same.length?same:nearby)
  }
  return {pools,local:inside.length}
}

// Same street label within a 100 m radius, measured from the survey pin.
// Count the original snapshot only so observations have a stable comparator.
export function survey(data,g,u){
  const [x,y]=data.xy.slice(2*u,2*u+2)
  const distance=v=>Math.hypot(data.xy[2*v]-x,data.xy[2*v+1]-y)/10
  const evidence=g.evidence.get(u)
  const basis=data.siteWays ? evidence.map(id=>{
    const t=data.wayTags[id]
    return 'OSM way '+id+' · '+(t.footway||t.highway)+' · incline '+(t.incline||'unknown')
  }).join(' / ') : 'Outer line · parallel lines '+evidence.map(m=>m.toFixed(1)+' m').join(' and ')+' to one side'
  const local=data.seats.filter(v=>data.street[v]===data.street[u]&&distance(v)<=100).length
  const nearest=data.seats.reduce((min,v)=>Math.min(min,distance(v)),Infinity)
  return {basis,local,nearest:Number.isFinite(nearest)?nearest.toFixed(1):'unknown'}
}
