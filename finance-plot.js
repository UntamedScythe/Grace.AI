function financialCSV(rows,keys,names){
 const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"'
 return [['Period start','Period end','Interval',...keys.map(k=>names[k]+' ('+(k.endsWith('Margin')?'%':k==='eps'||k==='basicEPS'?'USD/share':k==='shares'?'shares':'USD')+')')],...rows.map(r=>[r.start,r.end,r.interval,...keys.map(k=>r.d[k]?.v)])].map(row=>row.map(quote).join(',')).join('\r\n')
}
function downloadFinancial(blob,name){
 const a=element('a'),url=URL.createObjectURL(blob)
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function paintFinance(canvas,{rows,keys,style,colors,format,names,hover=-1,mark=-1,pieIndex,exportTitle}){
 const w=exportTitle?1200:canvas.clientWidth,h=exportTitle?620:canvas.clientHeight
 if(w<1||h<1)return
 const ratio=exportTitle?2:Math.min(2,devicePixelRatio||1)
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
 const c=canvas.getContext('2d');c.scale(ratio,ratio)
 const ink='#dbe8fa',muted='#97afc7',bg='#0d1824'
 c.fillStyle=bg;c.fillRect(0,0,w,h)
 function label(s,x,y,color=muted,align='left',size=12,bold=false){
  c.font=(bold?'600 ':'')+size+'px Segoe UI, sans-serif';c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y)
 }
 function line(x,y,X,Y,color,width=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 if(exportTitle){
  label(exportTitle,23,30,ink,'left',18,true)
  keys.forEach((k,i)=>label(names[k],24+i*265,55,colors[k],'left',14,true))
 }
 const top=exportTitle?90:28,bottom=h-38,n=rows.length,small=w<540
 const val=(i,k)=>rows[i]?.d[k]?.v
 if(style==='Mix'){
  const i=pieIndex,parts=['cash','securities'],values=parts.map(k=>val(i,k)),total=values[0]+values[1]
  if(!values.every(v=>Number.isFinite(v)&&v>=0)||!total){label('Both cash and investment figures are required.',w/2,h/2,muted,'center');return}
  const R=Math.min((bottom-top)*.43,w*.21),cx=small?w/2:w*.32,cy=(top+bottom)/2-(small?25:0)
  let angle=-Math.PI/2
  for(const [j,k] of parts.entries()){
   const f=values[j]/total
   c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,R,angle,angle+2*Math.PI*f);c.fillStyle=colors[k];c.fill()
   angle+=2*Math.PI*f
   label((j?'Investments':'Cash')+'   '+format(values[j],k)+'   '+(100*f).toFixed(1)+'%',small?cx:cx+R+40,small?cy+R+27+j*20:cy-8+j*28,colors[k],small?'center':'left',13,true)
  }
  c.beginPath();c.arc(cx,cy,R*.66,0,2*Math.PI);c.fillStyle=bg;c.fill()
  label(format(total,'cash'),cx,cy+1,ink,'center',14,true);label(rows[i].end,cx,cy+19,muted,'center',11)
  return
 }
 const bars=style==='Bars'||style==='Split',split=style==='Split'
 const observed=(i,k)=>split&&k==='debt'&&Number.isFinite(val(i,k))?-val(i,k):val(i,k)
 const nums=keys.flatMap(k=>rows.map((_,i)=>observed(i,k))).filter(Number.isFinite)
 if(!nums.length){label('No comparable figures in these filings',w/2,h/2,muted,'center');return}
 const min=Math.min(0,...nums),max=Math.max(0,...nums)
 const step0=(max-min||1)/5,power=10**Math.floor(Math.log10(step0))
 const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(s=>s*power>=step0)*power
 const lo=Math.floor(min/step)*step,hi=Math.ceil(max/step)*step||(!min?step:0)
 const left=small?57:76,right=w-(small?16:152),dx=(right-left)/Math.max(1,bars?n:n-1)
 const x=i=>n===1?(left+right)/2:left+(i+(bars?.5:0))*dx,y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top)
 const every=Math.max(1,Math.ceil((rows[0].interval==='annual'?48:82)/dx))
 for(let j=0;j<=Math.round((hi-lo)/step);j++){
  const v=lo+j*step,z=Math.abs(v)<step*.001
  line(left,y(v),right,y(v),z?'#7389a1':'#233346')
  label(format(z?0:v,keys[0]),left-9,y(v)+4,muted,'right',11)
 }
 // The period chosen for analysis. Hovering never moves it.
 if(mark>=0){const half=Math.min(64,Math.max(7,dx*.42));c.fillStyle='#6de4ba14';c.fillRect(x(mark)-half,top-10,half*2,bottom-top+10);c.fillStyle='#6de4ba';c.fillRect(x(mark)-half,bottom,half*2,2)}
 rows.forEach((r,i)=>{
  if(i!==n-1&&i!==mark&&(i%every!==0||n-1-i<every))return
  const date=r.appended?'TTM':r.interval==='annual'?r.end.slice(0,4):r.end.slice(0,7)
  label(date,x(i),bottom+23,i===hover||i===mark?ink:muted,small&&i===n-1?'right':'center',11)
 })
 const barKeys=bars?keys.filter(k=>!split||k!=='cover'):[]
 const point=(i,k)=>({x:x(i),y:y(observed(i,k))})
 const marks=[],ends=[],hits=[]
 for(const k of keys){
  const col=colors[k],isBar=barKeys.includes(k)
  const width=Math.min(dx*.72,116)/(split?1:barKeys.length||1)
  const offset=isBar&&!split?(barKeys.indexOf(k)-(barKeys.length-1)/2)*width:0
  let prev=null
  rows.forEach((r,i)=>{
   const v=observed(i,k)
   if(!Number.isFinite(v)){prev=null;return}
   const p=point(i,k);p.x+=offset
   const color=k==='net'&&v<0?'#ff777d':col
   if(isBar){
    const fill=c.createLinearGradient(0,y(0),0,p.y||1)
    fill.addColorStop(0,color+'88');fill.addColorStop(1,color)
    c.fillStyle=fill;c.fillRect(p.x-width*.46,Math.min(y(0),p.y),width*.92,Math.max(1,Math.abs(y(0)-p.y)))
   }else{
    if(prev&&(r.appended||Date.parse(r.end)-Date.parse(rows[i-1].end)<(r.interval==='annual'?390:112)*86400000)){
     if(style==='Area'){
      const g=c.createLinearGradient(0,top,0,bottom);g.addColorStop(0,color+'66');g.addColorStop(1,color+'0c')
      c.fillStyle=g;c.beginPath();c.moveTo(prev.x,y(0));c.lineTo(prev.x,prev.y);c.lineTo(p.x,p.y);c.lineTo(p.x,y(0));c.closePath();c.fill()
     }
     if(r.appended)c.setLineDash([5,4])
     if(k==='net'&&(prev.y-y(0))*(p.y-y(0))<0){
      const cross=prev.x+(p.x-prev.x)*(y(0)-prev.y)/(p.y-prev.y)
      line(prev.x,prev.y,cross,y(0),prev.y>y(0)?'#ff777d':col,2.4)
      line(cross,y(0),p.x,p.y,color,2.4)
     }else line(prev.x,prev.y,p.x,p.y,color,2.4)
     c.setLineDash([])
    }
    if(n<=15||i===hover||!prev){
     c.beginPath();c.arc(p.x,p.y,i===hover?5:3,0,2*Math.PI);c.fillStyle=color;c.fill()
    }
   }
   hits.push({i,k,x:p.x,y:p.y,bar:isBar})
   prev=p
   const text=format(val(i,k),k)
   if(!small&&i!==n-1&&dx>100&&n<=10&&keys.length<=3){
    const py=p.y+(v<0?16:-10)
    if(!marks.some(m=>Math.abs(m.x-p.x)<76&&Math.abs(m.y-py)<16)){
     label(text,p.x,py,ink,i===0&&!bars?'left':'center',11);marks.push({x:p.x,y:py})
    }
   }
   if(i===n-1)ends.push({y:p.y,k,color,text})
  })
 }
 if(!small){
  ends.sort((a,b)=>a.y-b.y)
  let last=top-45
  for(const [i,p] of ends.entries()){
   const mid=Math.min(bottom-40*(ends.length-i-1),Math.max(last+40,p.y))
   last=mid;line(right+2,p.y,right+14,mid,p.color+'aa')
   c.fillStyle=p.color+'24';c.fillRect(right+14,mid-18,133,36)
   c.fillStyle=p.color;c.fillRect(right+14,mid-18,3,36)
   const short={liquid:'Cash & investments',securities:'ST investments',cover:'After LT debt',debt:'Long-term debt',fcfMargin:'FCF margin',ocf:'Operating cash flow',shares:'Shares'}
   label((short[p.k]||names[p.k]).slice(0,21),right+23,mid-4,p.color,'left',11,true)
   label(p.text,right+23,mid+11,ink,'left',12,true)
  }
 }
 if(hover>=0){
  c.setLineDash([4,4]);line(x(hover),top,x(hover),bottom,'#b3c7dc');c.setLineDash([])
 }
 return {x,index:pos=>Math.max(0,Math.min(n-1,Math.round((pos-x(0))/dx))),nearest:(i,px,py)=>{
  const distance=p=>p.bar?Math.hypot(px-p.x,Math.max(0,Math.min(p.y,y(0))-py,py-Math.max(p.y,y(0)))):Math.hypot(px-p.x,py-p.y)
  return hits.filter(p=>p.i===i).sort((a,b)=>distance(a)-distance(b))[0]?.k
 }}
}
if(typeof module!=='undefined')module.exports={financialCSV}
