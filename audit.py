import sys,json,gzip,base64,csv,re,hashlib,html
from pathlib import Path
from collections import Counter,defaultdict
from python_calamine import CalamineWorkbook as W
p=Path(sys.argv[1])
O=Path('outputs')
D=O/'v2'
D.mkdir(exist_ok=True)
a,f=json.load(gzip.open(O/'data.gz'))
manifest=[]
def book(name):
 path=p/(name+'.xlsx')
 w=W.from_path(str(path))
 manifest.append([path.name,hashlib.sha256(path.read_bytes()).hexdigest(),'、'.join(w.sheet_names)])
 return w
def sheet(w,i):
 return w.get_sheet_by_index(i).to_python()
cust=book('生肉客户清单20261225')
mat=book('物料清单20261225xlsx')
ch={r[1]:r[2] for r in sheet(book('分销渠道'),0)[1:] if r[1]}
cities=['大连','铁岭','蚌埠']
def idx(w,j):
 result={}
 for i in range(3):
  d=defaultdict(list)
  for r in sheet(w,i)[1:]:
   if r[j]:d[str(r[j]).strip()].append(r)
  result[w.sheet_names[i]]=d
 return result
prepared=book('调理品客户清单20261228')
meat,extra,M=idx(cust,7),idx(prepared,7),idx(mat,0)
C={}
master_stats=[]
for c in cities:
 assert cust.get_sheet_by_name(c).to_python()[0]==prepared.get_sheet_by_name(c).to_python()[0]
 base,other=meat[c],extra[c]
 C[c]={**other,**base}
 assert all(C[c][key] is base[key] for key in base)
 master_stats.append([c,len(base),len(other),len(base.keys()&other.keys()),len(other.keys()-base.keys()),len(C[c])])
def resolve(city,code,org):
 code=str(code).strip()
 matches=C[city].get(code,[])
 if len(matches)>1:
  exact=[m for m in matches if str(m[0]).strip()==str(org).strip()]
  if exact:matches=exact
 source='生肉' if code in meat[city] else '调理品'
 return matches,source if len(matches)==1 else '待核对'
print('客户主档',master_stats)
customer_source=[]
geo=[]
for code in ['100000','210000','340000']:
 path=O/(code+'.json')
 if not path.exists():
  import urllib.request
  urllib.request.urlretrieve('https://geo.datav.aliyun.com/areas_v3/bound/'+path.name.replace('.json','_full.json'),path)
 g=json.loads(path.read_text('utf8'))
 geo.append([[x['properties']['name'],x['properties'].get('centroid') or x['properties'].get('center'),x['geometry']['coordinates'] if x['geometry']['type']=='MultiPolygon' else [x['geometry']['coordinates']]] for x in g['features']])
def area(v):
 prov=next((n for n,_,_ in geo[0] if n and v.startswith(n[:2]) and v!='四川重庆'),'待归属')
 city=next((n for n,_,_ in geo[1] if n[:-1] in v),'省内待分市') if prov=='辽宁省' else '不适用'
 return prov,city
issues=Counter()
example={}
checks=[]
def check(what,where,num,result,action):
 checks.append([what,where,num,result,action])
def issue(dim,name,reason,loc,ref,fix):
 key=(dim,name or '（空白）',reason,loc,fix)
 issues[key]+=1
 example.setdefault(key,ref)
def each(w,i):
 for j,r in enumerate(sheet(w,i)[1:],2):
  if str(r[0]).strip():yield j,r
salesLoc='总览、产品、客户与通路、三地对标、明细、地图、PVM'
sn=fn=0
pairs=defaultdict(set)
raw=Counter()
for k in ['生肉','调理品']:
 w=book(k+'销售数据-2026年11月')
 pet={r[0] for r in sheet(w,3)} if k=='调理品' else set()
 for i,c in enumerate(cities):
  loc=k+' / '+w.sheet_names[i]
  begin=sn
  for j,r in each(w,i):
   z=a[sn];sn+=1
   assert z==[r[25].day,c,k,r[17] or r[16] or '未分类','宠物食品' if r[4] in pet else r[12] or k,r[14] or '未分类',r[4],r[5],r[1],r[2],r[6],r[0],r[3],r[30],r[22],r[28],r[7],r[10]],(loc,j)
   ref=loc+'!'+str(j)
   def flag(d,n,reason,fix):
    issue(d,n,reason,loc,ref,fix)
   prov,city=area(r[10])
   if prov=='待归属':flag('省份',r[10],'缺省或多义','待归属，保留在总额')
   if city=='省内待分市':flag('辽宁城市',r[10],'只有省份','仅参与省级汇总')
   if r[10] in ('安徽阜阳市亳州市','安徽合肥市涡阳县','吉林省四平公主岭市','北京顺义县','辽宁营口盖县'):flag('销售地区',r[10],'地名存在歧义或旧称','保留原值，仅按明确上级统计')
   if not r[12] or not r[11]:flag('大类',str(r[11] or '空编码')+' / '+str(r[12] or '空名称'),'外部物料组不完整','宠物清单优先，否则保留原名或按业务回退')
   if not r[13] or not r[14]:flag('细类',r[14],'物料组不完整','保留未分类')
   if r[16] not in ch:flag('通路',r[16],'通路代码未登记','保留原名')
   elif ch[r[16]]!=r[17].removeprefix('PVM'):flag('通路',str(r[16])+' / '+r[17],'交易名称与通路字典不一致','采信交易名称，待确认')
   else:z[3]=ch[r[16]]
   if r[6] not in ['OR','RE']:flag('单据类型',r[6],'无正式业务释义','保留代码，单列调整')
   for dim,code,name,d in [('客户',r[1],r[2],C[c]),('物料',r[4],r[5],M[c])]:
    if dim=='客户':
     matches,origin=resolve(c,code,r[7])
     customer_source.append(origin)
    else:matches=d[code]
    if len(matches)!=1:flag(dim,code+' / '+name,'主数据缺失' if not matches else '主数据非唯一','使用交易编码，禁止扩行')
    elif dim=='物料':
     m=matches[0]
     if m[3]!=name:flag('物料名称',code+' / '+name,'快照描述不同','沿用交易名称')
     if (r[11],r[12])!=(m[18],m[19]) or (r[13],r[14])!=(m[14],m[15]):flag('产品层级',code+' / '+name,'快照分类不同','沿用交易分类')
    elif matches[0][8]!=name:flag('客户名称',code+' / '+name,'快照名称不同','采用优先主档名称，交易原名保留在源表')
    if dim=='客户' and len(matches)==1 and matches[0][8]:z[9]=matches[0][8]
   for dim,key,val in [('物料',r[4],r[5]),('客户',r[1],r[2]),('通路',r[16],r[17]),('销售地区',r[9],r[10]),('细类',r[13],r[14]),('大类',r[11],r[12])]:
    pairs[(dim,key)].add(val);raw[dim,key,val,loc]+=1
   z.extend([prov,city,ref,r[16],r[9],r[11],r[13]])
  sub=a[begin:sn]
  h=sheet(w,i)[0]
  for x,y,n in [(13,31,'净重 kg'),(14,33,'收入-折让 元'),(15,32,'净收入 元')]:
   actual=sum(z[x] for z in sub)
   delta=actual-h[y+int(k=='调理品')]
   assert abs(delta)<.005
   check(n,loc,len(sub),'通过',f'明细 {actual:,.3f}，与表头差额 {abs(delta):.3f}')
  check('逐行溯源',loc,len(sub),'通过','核验清洗前 18 个字段，行号见导出')
 if k=='生肉':
  for i in [3,4]:
   for j,r in each(w,i):
    z=f[fn];fn+=1
    assert z==[w.sheet_names[i][:2],'调拨',r[0],r[1],r[3],r[21],r[23],r[24],str(r[25])[:10]]
    z.append('生肉 / '+w.sheet_names[i]+'!'+str(j))
  orig=list(each(w,8))
  base=[z for z in a if z[1]=='铁岭' and z[2]=='生肉']
  old={(r[0],r[3]):r for j,r in orig}
  dif=[z for z in base if z[14]!=old[z[11],z[12]][22]]
  check('铁岭两版收入差异','生肉 / 铁岭与原始副本',len(dif),'需确认','按凭证和项目比较，采用统一客户组表。差额 %.2f 元'%sum(z[14]-old[z[11],z[12]][22] for z in dif))
w=book('生肉转调理品原料量-11月')
for i in range(3):
 for j,r in each(w,i):
  z=f[fn];fn+=1
  assert z==[cities[i],'转调理',r[0],r[1],r[3],r[8],r[9],r[10],'月度']
  z.append('原料 / '+w.sheet_names[i]+'!'+str(j))
assert sn==len(a) and fn==len(f)
for z in f:
 loc=z[-1].split('!')[0]
 if len(M[z[0]][z[2]])!=1:issue('内部物料',z[2]+' / '+z[3],'主数据缺失或不唯一',loc,z[-1],'以内部流转表为准')
 issue('移动类型',z[4],'缺移动类型正式说明',loc,z[-1],'保留原始符号')
for (dim,key,val,loc),num in raw.items():
 if len(pairs[dim,key])>1:
  k=(dim,str(key)+' / '+str(val),'同一编码对应多个名称',loc,'按交易保留，复核统一名称')
  issues[k]+=num;example[k]=loc
print('issues',len(issues),Counter({x:sum(v for k,v in issues.items() if k[0]==x) for x in set(k[0] for k in issues)}))
print('geo',Counter(z[18] for z in a),Counter(z[19] for z in a))
assert len(customer_source)==sn
print(Counter(customer_source))
print(checks[12]);print('flow',Counter((z[0],z[1]) for z in f))

positions={'客户':'客户筛选、客户排名、客户数、明细','物料':'SKU 搜索、单品、PVM、明细','大类':'大类筛选、总览及产品排名','细类':'细类筛选、产品分析','通路':'通路筛选、总览及客户页','单据类型':'单据筛选、PVM、单据核对','移动类型':'转调理与调拨','内部物料':'转调理与调拨','产品层级':'产品筛选、产品排名','省份':'地图、省份筛选、明细','辽宁城市':'地图辽宁下钻、明细','销售地区':'地图、销售明细'}
exceptions=[[d,n,s,positions.get(d,positions.get(d[:2],'销售明细')),l,num,example[key],fix] for key,num in sorted(issues.items()) for d,n,s,l,fix in [key]]
for d,s in sorted(set((k[0],k[2]) for k in issues)):
 li=[r for r in exceptions if r[0]==d and r[2]==s]
 check(d,li[0][3],sum(r[5] for r in li),s,li[0][-1])
check('通路代码与名称','全局筛选及通路排名',len(a),'通过' if not any(k[0]=='通路' for k in issues) else '复核',f'{len(ch)} 个通路，以组1对应通路代码，去除重复前缀')
check('销售主键','组织 × 销售凭证 × 项目',sn-len(set((z[16],z[11],z[12]) for z in a)),'重复行数','不跨业务重复叠加')
for i,name in [(13,'净重'),(14,'收入-折让'),(15,'净收入')]:
 check('零值 '+name,'销售明细',sum(z[i]==0 for z in a),'保留','有原始数值。非正净重不参与可比单价计算')
check('两种收入不等','全局收入选择器',sum(z[14]!=z[15] for z in a),'两列分别核对','收入-折让减净收入 %.2f 元'%sum(z[14]-z[15] for z in a))
for (c,k),n in Counter((z[0],z[1]) for z in f).items():
 sub=[z for z in f if z[:2]==[c,k]]
 check(c+k,'内部流转',n,'逐行一致','数量合计 %.3f，金额两列 %.2f / %.2f'%tuple(sum(z[x] for z in sub) for x in (5,6,7)))
for c in cities:
 for k in ['生肉','调理品']:
  miss=sorted(set(range(1,31))-{r[0] for r in a if r[1:3]==[c,k]})
  check('有记录日期',c+k,30-len(miss),'天数','无记录日 '+str(miss) if miss else '覆盖全月')
def pvm_check(rows,rev):
 m=defaultdict(lambda:[0]*6)
 for r in rows:
  t=int(r[0]>15)
  z=m[tuple(r[i] for i in (1,2,6))]
  if r[10]=='OR' and r[13]>0:
   z[t]+=r[13];z[t+2]+=r[rev]
  else:z[t+4]+=r[rev]
 both=[z for z in m.values() if z[0] and z[1]]
 Q=lambda j:sum(z[j] for z in both)
 v=(Q(1)-Q(0))*Q(2)/Q(0) if both else 0
 mix=sum(y*x0/x for x,y,x0,*_ in both)-Q(2)-v
 price=sum((y1/y-x1/x)*y for x,y,x1,y1,*_ in both)
 add=sum(z[3] for z in m.values() if not z[0])
 loss=-sum(z[2] for z in m.values() if not z[1])
 adj=sum(z[5]-z[4] for z in m.values())
 delta=sum(r[rev]*(1 if r[0]>15 else -1) for r in rows)
 assert abs(delta-sum([v,mix,price,add,loss,adj]))<.005
 return [round(x,2) for x in (delta,v,mix,price,add,loss,adj)]
for j in (14,15):
 for city in ['全部']+cities:
  sub=[z for z in a if city=='全部' or z[1]==city]
  check('上下半月 PVM',city+['收入-折让','净收入'][j-14],len(sub),'差额小于半分','变化、量、结构、价、新增、退出、其他（元） '+str(pvm_check(sub,j)))
for i in (18,19):
 for n in set(z[i] for z in a)-{'不适用'}:
  for j in (14,15):pvm_check([z for z in a if z[i]==n],j)
check('地理维度','地图及排名',sum(z[18]!='待归属' for z in a),'可归省','全国省级和辽宁市级均含待定分组逐区核验 PVM，保留不可分配记录')
for name,loc in [('工厂、业务、日期','全局筛选、经营总览、对标'),('客户、物料、凭证搜索','全局、销售明细'),('通路、大类、细类','产品、客户与通路、总览'),('单据类型、组织','PVM、单据核对'),('日趋势与迷你趋势','经营总览、指标卡'),('净重、两列收入、加权均价、去重数、占比','经营总览、产品、客户、三地对标、地图'),('地区分布、流向、辽宁、区域贡献','销售地图'),('分组排名与前十','工厂、产品、客户、通路、地图')]:
 check(name,loc,sn,'有原始字段','逐行比对，字典覆盖问题独立列于例外明细。')
check('主数据版本','客户、物料',3,'跨期','生肉与物料 12 月 25 日、调理品客户 12 月 28 日。客户主档仅补缺，同编码生肉优先')
for c,n,m,both,added,total in master_stats:
 check('客户合并',c,total,'按厂内客户编码去重',f'生肉 {n}，调理品 {m}，重复 {both}，新增 {added}')
for origin,n in Counter(customer_source).items():
 check('销售行关联客户主档',origin,n,'不扩行','同厂客户编码匹配，重码按组织区分')
check('对照表生效日期','通路选择、名称',len(ch),'未提供','按提供的分销渠道对照，生效日待补')
for n in sorted(set(z[17] for z in a)):
 sub=[z for z in a if z[17]==n]
 check('地区字典',n or '（空白）',len(sub),sub[0][18],sub[0][19]+' / 收入-折让 %.2f 元'%sum(z[14] for z in sub))
deleted=[
 ['全局页脚','PVM / 2026.11 · 内部经营数据 · 离线版','保留内部数据提示，删除重复品牌、月份、介质和分隔符'],
 ['全局搜索','客户 / SKU / 凭证','删除占位符，改为常驻搜索标签'],
 ['全局导出','↓','删除装饰箭头，保留导出格式'],
 ['总览、产品、客户、对标','⇄','移除装饰箭头，按钮保留排序目标'],
 ['所有卡片标题','无内容的 small 元素','副标题无值时不创建标签'],
 ['排名图','· 点击筛选','移除重复操作提示，保留单位'],
 ['趋势图','点击日期下钻','移除操作注释，保留日期、均价和净重或收入图例'],
 ['工厂表现','净重排名时重复显示的吨数及单位','下方改为另一口径及均价'],
 ['客户与通路等','PVM（13 个通路名称前缀）','按通路代码统一为字典名称，原名称见字典记录'],
 ['销售明细、内部流转','· 每页 50 条','分页保留页码与记录总数'],
 ['PVM','11 月 ·','去除重复月份，保留两期导出范围'],
 ['销售页面底部','按单据日期和净重统计…','移至来源与口径，保留实际核算规则'],
 ['全局','空白提示容器 tip','去除未使用节点，地图用原生悬停标题'],
 ['销售明细','空白销售地区','改为“原表空白”，待归属单列，不删除记录']]
S='生肉销售数据-2026年11月.xlsx（大连、铁岭、蚌埠(I001+I201)）与调理品销售数据-2026年11月.xlsx（大连、铁岭、BB（含宠物食品））'
T='生肉转调理品原料量-11月.xlsx（三地生肉转调理品原料量表）'
B='生肉销售数据-2026年11月.xlsx（蚌埠调拨、铁岭调拨）'
sysname='用户提供的 Excel，源系统未确认'
lines=[]
def line(loc,name,col,rule='原表值',src=S,system=sysname):
 lines.append([loc,name,system,src,col,rule])
for n,col in zip(['日期','工厂','业务','通路','产品大类','产品细类','物料','物料描述','售达方','客户名称','单据类型','销售凭证','项目','净重','收入-折让','净收入','组织','销售地区','省级归属','辽宁市级归属','原始行','组1','SDst','外部物料组','物料组'],['Z 单据日期','工作表名','文件名','Q 组1、R 客户组1','L:M 外部物料组','N:O 物料组','E 物料','F 物料号','B 售达方','C 售达方','G SaTy','A 销售凭证','D 项目','AE 净重 KG','W 收入-折让 CNY','AC 净收入 CNY','H 组织','K 销售地区','K 销售地区','K 销售地区','文件、工作表、Excel 行号','Q','J','L','N']):
 line('销售明细、导出、适用筛选器',n,col,{'客户名称':'同厂客户编码优先取生肉档案 I 列，调理品补缺，多条用组织区分，未匹配保留交易名称','通路':'分销渠道.xlsx / Sheet1 B:C 对照，匹配后去 PVM 前缀','产品大类':'调理品工作簿“蚌埠宠物食品物料号”A 匹配优先，M 缺失时回退业务','省级归属':'匹配省级名称前缀。四川重庆、南方地区、北方地区或空值待定','辽宁市级归属':'按市名匹配，未定位单列。其他省不拆市','原始行':'生肉、调理品、原料分别代表对应工作簿。! 后为原行号'}.get(n,'交易记录原值或按表名分组'))
for n,col,rule in [('销售收入','W 或 AC','按收入选择器求和 ÷ 10000，万元'),('销售净重','AE','按原符号求和 ÷ 1000，吨'),('加权均价','W 或 AC、AE','总元 ÷ 总 kg，净重非正不显示'),('往来客户','B','售达方编码去重，含退货及调整'),('销售 SKU','E','物料编码去重'),('收入占比','W 或 AC','分组收入 ÷ 当前父级总收入，分母为零不显示'),('记录行数','A','销售凭证非空行数'),('有记录日','Z','筛选后日期去重')]:
 line(salesLoc,n,col,rule)
for loc,n,col in [('总览','每日趋势、迷你趋势','Z、AE、W 或 AC、B、E'),('总览、三地对标','工厂表现、业务结构','表名、文件名'),('总览、产品','产品大类、细类、单品排名','L:O、E:F'),('总览、客户与通路','客户排名、通路排名','B:C、Q:R'),('销售明细','单据核对','G'),('地图','地区排序、工厂贡献、区域明细','K、工作表名')]:
 line(loc,n,col+'；AE、W 或 AC、B、E','沿用销售指标，按对应维度分组。排序根据选中指标降序，日趋势按日期')
for n,rule in [('基期收入','基期求和'),('本期收入','本期求和'),('收入变化','本期减基期'),('销量 V','可比总量增量 × 基期加权均价'),('结构 M','各可比单品基价 × 数量变化求和后减 V'),('价格 P','可比项本期数量 × 单价变化求和'),('新增','仅本期存在的正净重 OR 收入'),('退出','仅基期存在的正净重 OR 收入取负'),('退货及调整','非 OR 或非正净重收入差额'),('对账差额','收入变化减六项贡献的绝对值，元')]:
 line('PVM 差异、地图区域 PVM',n,'表名、文件名、E、G、Z、AE、W 或 AC；地图加 K',rule+'。按工厂 × 业务 × SKU 的正净重 OR 配对，地图在各区内独立拆分')
for src,cols in [(T,['表名','文件名','A','B','D','I 转出数量','J 转出金额','K 转入金额','文件月份','行号']),(B,['表名','表名','A','B','D','V 数量、W EUn','X 本位币金额','Y 本币中的外部金额','Z 记帐日期','行号'])]:
 for n,col in zip(['工厂','业务','物料','物料描述','移动类型','数量 / 净量','转出或本位币金额','转入或外部金额','日期粒度','明细数、原始行'],cols):
  line('转调理与调拨',n,col,'按原符号统计，明细原值。调拨 kg、元，转调理单位暂按 kg、元折算，需确认。汇总吨、万元',src)
line('地图','边界、市省代表点','features.geometry、properties.name / centroid / center','工厂以同名城市代表点示意，蚌埠为城市近似坐标，非厂址或运输路线','100000_full.json、210000_full.json','阿里云 DataV GeoAtlas')
line('地图','颜色、流线及地区数量','K、工作表、AE、W 或 AC、B、E','仅有销售记录且成功归属的地区计数；区域指标决定颜色，销售额绝对值决定流线宽度')
line('核查','客户、物料主数据匹配','客户 H/I、物料 A/D/O:P/S:T','同厂客户编码优先生肉，调理品仅补缺，多条再按销售组织区分。销售原始数量和金额不变','生肉客户清单20261225.xlsx、调理品客户清单20261228.xlsx、物料清单20261225xlsx.xlsx / 大连、铁岭、蚌埠')
gaps=[[loc,n,src,col,'缺源系统名称、导出报表或表号及提取时间','补充系统导出记录'] for loc,n,system,src,col,r in lines if system==sysname]
def gap(loc,n,src,col,why,ask):
 gaps.append([loc,n,src,col,why,ask])
for row in [
 ['地图','省级归属',S,'K','销售地区缺省或多义','销售区域对照表或收货省份'],
 ['地图','辽宁城市',S,'K','部分记录仅到省级','销售城市代码'],
 ['地图','起点、销售流向',S,'工作表及 K','无精确厂址或到货地址，不能验证物流','工厂坐标和收货地，仅实际路线分析需要'],
 ['转调理与调拨','转调理净量、金额、日期',T,'I:K','单位、币种、记账日期未列示','确认 kg、CNY 和日期字段'],
 ['转调理与调拨','大连调拨',B,'无对应表','无法区分未发生与未提供','补充大连调拨表或无业务确认'],
 ['销售、内部流转','客户、物料、分类','12 月 25 日及 28 日主数据','售达方、物料','缺 11 月生效主档，例外详见核查表','提供历史快照及有效期'],
 ['PVM、内部流转','单据和移动类型',S+'、'+T+'、'+B,'SaTy、移动类型','无正式代码释义和方向规则','补业务代码表和冲销规则'],
 ['销售','铁岭收入',S,'W、AC','两版本差额缺变更记录','提供各行修订依据'],
 ['销售','收入选择',S,'W、AC','两列不同，未指定考核口径','确认含税、折让、净收入定义']]:gap(*row)


line('筛选器、明细','通路映射','Sheet1 B 通路代码、C 通路','交易 Q 对照代码；原始名称查看维度字典','分销渠道.xlsx')
line('地图','已归属、待归属收入与待定位行数','K、W 或 AC、A','按当前层级分别汇总，区域 PVM 模式仅取两期并集')
line('地图','各区分项变化','K、Z、E、G、表名、AE、W 或 AC','按区域的正净重 OR 对比，区内任一期无记录不拆分')
gaps.append(['筛选、排名','通路字典','分销渠道.xlsx','B:C','源系统、生效时间和版本待确认','提供正式字典版本'])
gap('产品分析、销售明细','产品大类',S,'L:M','外部物料组缺失，当前按宠物食品清单或业务回退','核对缺失编码及名称')
gap('转调理与调拨','调拨移动类型',B,'D','正式移动类型字典未附','补充 Z11、Z12 方向和冲销规则')
for row in lines:
 if row[2].startswith('阿里云'):
  row[3]='100000_full.json、210000_full.json、340000_full.json'
  row[5]='城市代表点示意，辽宁图中蚌埠使用省外标记，不代表厂址或物流'
geo[2]=[[n,t,[]] for n,t,_ in geo[2] if n=='蚌埠市']
template=Path('v2.html').read_text('utf8').replace('/* MAP_MODULE */',Path('map.js').read_text('utf8'))
payload=base64.b64encode(gzip.compress(json.dumps([a,f,geo,lines,customer_source],ensure_ascii=False,separators=(',',':')).encode(),5)).decode()
(D/'PVM_2026-11_V2.html').write_text(template.replace('PAYLOAD',payload),'utf8')

dictrows=[[dim,key or '空编码',val or '空名称',loc,n] for (dim,key,val,loc),n in sorted(raw.items())]
for i in [0,1,2,10,16,18,19]:
 for v,n in Counter(z[i] for z in a).items():
  dictrows.append([{0:'日期',1:'工厂',2:'业务',10:'单据类型',16:'组织',18:'省份',19:'辽宁城市'}[i],v,str(v),'销售全表',n])
for i in [1,2,4,8]:
 for v,n in Counter(z[i] for z in f).items():
  dictrows.append([{1:'内部业务',2:'内部物料',4:'移动类型',8:'记账日期或粒度'}[i],v,str(v),'内部流转',n])
for name in ('100000','210000','340000'):
 manifest.append([f'https://geo.datav.aliyun.com/areas_v3/bound/{name}_full.json',hashlib.sha256((O/(name+'.json')).read_bytes()).hexdigest(),'DataV GeoAtlas'])
with (D/'合并客户主档.csv').open('w',encoding='utf-8-sig',newline='') as out:
 writer=csv.writer(out)
 writer.writerow(['工厂','优先来源']+sheet(cust,0)[0])
 for c in cities:
  for code,entries in sorted(C[c].items()):
   for item in entries:
    writer.writerow([c,'生肉' if code in meat[c] else '调理品']+["'"+x if isinstance(x,str) and x.startswith(('=','+','-','@')) else x for x in item])
results=[
('客户合并核对',['工厂','生肉编码','调理品编码','相同编码','新增编码','合并后编码'],master_stats),
('客户待补充',['客户编码及名称','原因','所在表','行数','首个位置'],[[r[1],r[2],r[4],r[5],r[6]] for r in exceptions if r[0]=='客户']),
('核查结果表',['检查项','页面或位置','数量','状态或统计对象','处理与核对结果'],checks),
('未映射及例外明细',['字段','未映射值或例外名称','原因','页面及位置','文件类型及工作表','出现行数','首个位置','处理'],exceptions),
('已删除文字清单',['所在位置','原文字或元素','处理及去向'],deleted),
('来源缺失项清单',['页面','指标或字段','现有来源','字段','缺失来源项','建议补充'],gaps),
('来源及指标字典',['所在页面','指标或字段','来源系统','工作簿及表','字段','转换规则'],lines),
('维度取值字典',['维度','代码','原始值','出现位置','行数'],dictrows),
('输入文件索引',['文件','SHA256','工作表或来源'],manifest),
('铁岭差异行',['统一表位置','销售凭证','项目','统一表收入','原始表收入','差额'],[[z[20],z[11],z[12],z[14],old[z[11],z[12]][22],round(z[14]-old[z[11],z[12]][22],2)] for z in dif])]
for name,head,body in results:
 with (D/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as fp:
  safe=lambda x:"'"+x if isinstance(x,str) and re.match(r'^[=+@\t\r-]',x) else x
  writer=csv.writer(fp);writer.writerow(head);writer.writerows([[safe(x) for x in row] for row in body])
print([(n,len(r)) for n,h,r in results])
report=r"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>11 月销售数据核查</title>
<style>body{font:14px/1.6 'Microsoft YaHei',sans-serif;background:#eff5fb;color:#16314f;margin:3%}h1{font-size:24px}button,input{font:inherit;padding:7px 12px;border-radius:6px;border:1px solid #d3e1ef;background:white;cursor:pointer;margin:3px}button.on{background:#1258b8;color:white}article{max-height:63vh;overflow:auto;background:white;border-radius:10px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{text-align:left;min-width:100px;padding:11px;border-bottom:1px solid #dae6f1;overflow-wrap:anywhere}th{background:#173c68;color:white;position:sticky;top:0}tr:nth-child(even){background:#f6faff}tr:hover{background:#deefff}td:last-child{min-width:210px}a{color:#1258b8}p{max-width:1150px}</style>
<h1>PVM　2026 年 11 月数据核查</h1>
<p>销售按凭证项目核验，内部流转按源行核验。主数据采用 12 月 25 日及 28 日快照，同厂同客户编码以生肉为准，无法替代 11 月生效版本。例外按字段和工作表计数，同一行可命中多项，不能跨项相加。缺失清单按指标登记上游凭据，原始 Excel 行仍可回查。</p>
<nav></nav><p><input type="search" aria-label="查找" oninput="draw()"> <span></span>　<a>下载本表 CSV</a></p><article></article>
<script>const data=DATA;let i=0;const q=s=>document.querySelector(s),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
function draw(){q('nav').innerHTML=data.map(([n],j)=>'<button class="'+(j===i?'on':'')+'" onclick="i='+j+';document.querySelector(\'input\').value=\'\';draw()">'+n+'</button>').join('')
let [n,h,r]=data[i],b=r.filter(x=>x.join(' ').toLowerCase().includes(q('input').value.toLowerCase()))
q('span').textContent=b.length+' / '+r.length+' 项';q('a').href=n+'.csv';q('a').download=n+'.csv'
q('article').innerHTML='<table><thead><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+b.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';q('article').scrollTop=0}
draw()</script>"""
(D/'audit.html').write_text(report.replace('DATA',json.dumps(results,ensure_ascii=False).replace('<',r'\u003c')),'utf8')
