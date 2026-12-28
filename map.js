let geo,lines,mode=0,field=0
const mapNames=['销售收入（万元）','销售净重（吨）','均价（元/kg）','客户数','SKU 数','收入变化（万元）','销量贡献（万元）','结构贡献（万元）','价格贡献（万元）']
function source(){
 $('sourceBody').innerHTML=table(['页面','字段或指标','来源系统','文件与工作表','源字段','计算或匹配方法'],lines.map(r=>r.map(esc)))
 $('sources').showModal()
}
function chooseRegion(n){
 if($('d18').value==='辽宁省'&&n!=='辽宁省'){$('d19').value=n;tab=mode===2?1:6}
 else{$('d18').value=n;$('d19').value='';if(n!=='辽宁省')tab=mode===2?1:6}
}
function regionValue(rs){
 if(mode!==2)return stats(rs)[mode===1?0:field]
 let each=pvm(rs,true)
 return each?each[field-5]/10000:NaN
}
function mapPage(rs){
 const ln=$('d18').value==='辽宁省',idx=ln?19:18,shape=geo[ln?1:0],dim=mode===1?0:field
 const buckets=group(rs,idx).map(([n,g])=>[n,g,regionValue(g)])
 const known=buckets.filter(([n])=>shape.some(x=>x[0]===n))
 const dict=new Map(known.map(([n,g,v])=>[n,v]))
 const unk=buckets.find(([n])=>!dict.has(n))
 const max=Math.max(0,...Array.from(dict.values()).filter(Number.isFinite).map(Math.abs))
 const show=v=>Number.isFinite(v)?fmt(v,dim===3||dim===4?0:2):'无可比值'
 const color=v=>!Number.isFinite(v)?'#e5ebf2':v===0?'#ccdfea':(v<0?['#ffd8c8','#fba58c','#ed7056','#b13d34']:mode===2?['#b3e6d9','#6fcab1','#19997a','#05705e']:['#c1defe','#82b6f7','#468ae4','#1456b3'])[Math.min(3,Math.floor(4*Math.sqrt(Math.abs(v)/max)))]
 let tools=['区域分布','工厂流向','区域 PVM'].map((n,i)=>'<button class="'+(mode===i?'primary':'')+'" '+act(()=>{mode=i;field=i===2?5:0})+'>'+n+'</button>').join('')
 if(mode!==1)tools+='<select id="mapField" aria-label="地图指标" onchange="field=+this.value;draw()">'+mapNames.map((n,i)=>(mode===2?i>4:i<5)?'<option value="'+i+'" '+(dim===i?'selected':'')+'>'+n+'</option>':'').join('')+'</select>'
 if($('d18').value)tools+='<button '+act(()=>{$('d18').value='';$('d19').value=''})+'>返回全国</button>'
 let head='<div class="flex maptools">'+tools+'</div>'
 if(mode===2){
 let date=(n,x)=>'<select aria-label="比较日期" onchange="setPeriod('+n+',+this.value)">'+options(range(30)).replace('>'+x+'<',' selected>'+x+'<')+'</select>'
 head+='<div class="filters">基期 '+date(1,t1)+' 至 '+date(2,t2)+' 日　本期 '+date(3,t3)+' 至 '+date(4,t4)+' 日</div>'
 if(t2<t1||t4<t3||t2>=t3){$('download').disabled=true;return head+note('请选择先后有序、互不重叠的两个区间。')}
 }
 if(!rs.length)return head+note('当前筛选无记录，请修改条件或重置。')
 const proj=([x,y])=>ln?[(x-118.3)*78+48,(43.9-y)*92+15]:[(x-72)*11.5+10,(54.5-y)*12.6+12]
 const xy=p=>proj(p).map(x=>+x.toFixed(1))
 const path=polys=>polys.map(poly=>poly.map(ring=>'M'+ring.map(p=>xy(p).join(',')).join('L')+'Z').join('')).join('')
 let svgMap='',labels='',arcs=''
 const anchors={'大连':geo[1].find(x=>x[0]==='大连市')[1],'铁岭':geo[1].find(x=>x[0]==='铁岭市')[1],'蚌埠':geo[2].find(x=>x[0]==='蚌埠市')[1]}
 const colors={'大连':'#1161c5','铁岭':'#008870','蚌埠':'#cf6314'}
 for(const [n,p,polys] of shape){
 let value=dict.get(n),has=dict.has(n)
 let titleText=n+'　'+(has?mapNames[dim]+' '+show(value):'无记录')
 svgMap+='<path fill-rule="evenodd" d="'+path(polys)+'" fill="'+(n?(mode===1&&has?'#dbeaff':color(value)):'#93a8bd')+'" stroke="'+(n?'#fff':'#7b91ad')+'" stroke-width="1" '+(has?'class="region" data-name="'+esc(n)+'" '+act(()=>chooseRegion(n)):'')+'>'+(n?'<title>'+esc(titleText)+'</title>':'')+'</path>'
 if(!p||!n)continue
 let [x,y]=xy(p)
 if(mode!==1&&(ln||has)&&!['香港特别行政区','天津市','上海市','北京市'].includes(n)){
 let name=ln?n.slice(0,-1):n.slice(0,/^(黑龙江|内蒙古)/.test(n)?3:2)
 labels+=txt(x,y+4,name,Math.abs(value)/max>.56?'white':'#23425c')
 }
 if(mode===1&&has){
 for(let [c,g] of group(known.find(v=>v[0]===n)[1],1)){
 let [u,v]=xy(anchors[c]),amt=sum(g,rev)/1e4
 if(ln&&c==='蚌埠'){u=125;v=525}
 let bend=Math.max(18,Math.hypot(x-u,y-v)*.21)
 let d='M'+u+','+v+' Q'+((x+u)/2+bend)+','+((y+v)/2-bend)+' '+x+','+y
 arcs+='<path d="'+d+'" stroke="'+colors[c]+'" fill="none" opacity=".75" stroke-width="'+(1+Math.min(7,6*Math.sqrt(Math.abs(amt)/(max||1))))+'"><title>'+c+' → '+n+'　'+money(amt*10000)+' 万元</title></path><circle fill="'+colors[c]+'" r="2.6"><animateMotion dur="3s" repeatCount="indefinite" path="'+d+'"/></circle>'
 }
 arcs+='<circle cx="'+x+'" cy="'+y+'" r="4" fill="#294971"/>'
 }
 }
 if(mode===1)for(let c of new Set(rs.map(r=>r[1]))){
 let [u,v]=ln&&c==='蚌埠'?[125,525]:xy(anchors[c])
 labels+='<circle cx="'+u+'" cy="'+v+'" r="6" stroke="white" stroke-width="2" fill="'+colors[c]+'"/>'+txt(u+10,v-8,c+(ln&&c==='蚌埠'?'（省外）':''),colors[c],'start')
 }
 const map='<svg viewBox="0 0 760 '+(ln?580:685)+'" class="atlas" font-size="13">'+svgMap+'<g pointer-events="none">'+arcs+labels+'</g></svg>'
 const legend=!known.length?"当前记录无可定位地区。":mode===1?'蓝色为大连，绿色为铁岭，橙色为蚌埠。线宽表示收入绝对值，走向仅示意销售归属。':(mode===2?'绿色增加，红色减少。灰色无记录或缺少可比期。':'蓝色越深数值越大，负值用红色，灰色无记录或均价不可算。')+' 最大绝对值 '+show(max)
 let list=known.filter(x=>Number.isFinite(x[2])).sort((a,b)=>b[2]-a[2])
 let ranks=list.slice(0,10).map(([n,g,v],i)=>'<button class="rank" '+act(()=>chooseRegion(n))+'><div class="title"><span>'+ (i+1)+'　'+n+'</span><b>'+show(v)+'</b></div><div class="track"><i style="width:'+100*Math.abs(v)/(max||1)+'%;background:'+color(v)+'"></i></div></button>').join('')
 const amount=sum(rs,rev),un=unk?sum(unk[1],rev):0
 let banner=cards([[ln?'有记录城市':'有记录省级地区',known.length,ln?'市':'个'],['已归属收入',money(amount-un),'万元'],[ln?'省内待分市':'待归属收入',money(un),'万元'],['待定位明细',fmt(unk?unk[1].length:0,0),'行']])
 return head+banner+'<div class="grid mapgrid">'+box(ln?'辽宁销售分布':'全国销售分布',map+'<small>'+legend+'</small>',mapNames[dim])+box('区域排名 TOP 10',ranks||note('当前范围无可排名地区'),mapNames[dim])+'</div>'+note('点击辽宁查看城市，点击其他地区查看对应数据。'+(mode===2?'按区域独立配对，分项贡献不能直接加总替代全国拆解。仅单期有记录的区域不作比较。':'')+' 地图边界与城市代表点来自 <a href="https://datav.aliyun.com/portal/school/atlas/area_selector" target="_blank" rel="noreferrer">DataV GeoAtlas</a>。')+
 box('区域销售明细',table(['地区','收入 / 万元','净重 / 吨','均价 / 元/kg','客户数','SKU 数',...(mode===2?['变化 / 万元','量 / 万元','结构 / 万元','价 / 万元']:[])],buckets.sort((a,b)=>sum(b[1],rev)-sum(a[1],rev)).map(([n,g,v])=>['<button class="link" '+act(()=>chooseRegion(n))+'>'+n+'</button>',...stats(g).map((x,i)=>fmt(x,i>2?0:2)),...(mode===2?(pvm(g,true)||[NaN,NaN,NaN,NaN]).map(x=>money(x)):[])])),mode===2?'基础指标按两期合计':'按销售收入排序')+summary(rs,1,'工厂贡献')
}
