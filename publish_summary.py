"""Produce the public dashboard from explicitly allowed aggregate dimensions."""
import base64, gzip, json, re
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parent
report = (root/'outputs/v2/PVM_2026-11_V2.html').read_text('utf8')
sales, flows, geo, _, sources = json.loads(gzip.decompress(base64.b64decode(
    re.search(r"atob\('([A-Za-z0-9+/=]+)'\)", report)[1])))

assert len(sales)==len(sources)
for row,source in zip(sales,sources):
    row.append(source)

def groups(rows, i):
    result = defaultdict(list)
    for row in rows:
        result[row[i]].append(row)
    return result

def allowed(rows):
    return len(rows) >= 5 and len({r[8] for r in rows}) >= 2

def stats(rows):
    if not allowed(rows):
        return None
    kg, amount = sum(r[13] for r in rows), sum(r[rev] for r in rows)
    return [round(amount/10000, 2), round(kg/1000, 2),
            round(amount/kg, 2) if kg>0 else None,
            len({r[8] for r in rows}), len({r[6] for r in rows})]

def bridge(rows, late=False):
    if late:
        rows = [r for r in rows if r[0]>=17]
    m = defaultdict(lambda: [0.0]*6)
    sums = [0.,0.]
    periods = [[],[]]
    for r in rows:
        i = int(r[0] > (23 if late else 15))
        periods[i].append(r)
        z = m[r[1],r[2],r[6]]
        sums[i] += r[rev]
        if r[10]=='OR' and r[13]>0:
            z[i]+=r[13]
            z[i+2]+=r[rev]
        else:
            z[i+4]+=r[rev]
    if not all(map(allowed, periods)):
        return None
    common=[z for z in m.values() if z[0] and z[1]]
    ratio=sum(z[1] for z in common)/sum(z[0] for z in common) if common else 1
    effects=[0.]*6
    for u,v,x,y,r,s in m.values():
        if u and v:
            effects[0]+=x*(ratio-1)
            effects[1]+=x*(v/u-ratio)
            effects[2]+=y-x*v/u
        elif v:
            effects[3]+=y
        else:
            effects[4]-=x
        effects[5]+=s-r
    delta=sums[1]-sums[0]
    assert abs(sum(effects)-delta)<0.005
    return [round(x/10000,3) for x in [*sums,delta,*effects]]

def region(rows,i):
    result={}
    for n,g in groups(rows,i).items():
        if n=='不适用' or not allowed(g):
            continue
        arrows={c:stats(b)[0] for c,b in groups(g,1).items() if allowed(b)}
        result[n]=[stats(g),bridge(g),arrows]
    return result

def make(rows):
    obj={'total':stats(rows),'pvm':[bridge(rows),bridge(rows,True)]}
    missing=sum(r[-1]=='待核对' for r in rows)
    obj['customers']=[len(rows),len(rows)-missing,missing]
    for k in (0,1,2,3,4,5):
        obj[str(k)]={n:stats(g) for n,g in groups(rows,k).items() if allowed(g)}
    obj['map']=[region(rows,18),region(rows,19)]
    obj['coverage']=[]
    for i,unknown in [(18,'待归属'),(19,'省内待分市')]:
        b=[r for r in rows if r[i]!='不适用']
        obj['coverage'].append([len({r[i] for r in b if r[i]!=unknown}),sum(r[i]==unknown for r in b)])
    by_customer=sorted((sum(r[rev] for r in b) for b in groups(rows,8).values()),reverse=True)
    obj['share']={n: round(sum(by_customer[:n])/sum(by_customer)*100,1) for n in [5,10,20] if len(by_customer)>n+1 and sum(by_customer)}
    return obj

views={}
for rev in [14,15]:
    for city in ['全部工厂','大连','铁岭','蚌埠']:
        for kind in ['全部业务','生肉','调理品']:
            rows=[r for r in sales if (city=='全部工厂' or r[1]==city) and (kind=='全部业务' or r[2]==kind)]
            views[f'{rev}-{city}-{kind}']=make(rows)
internal=[]
for city,g in groups(flows,0).items():
    for kind,b in groups(g,1).items():
        if len(b)>=5:
            internal.append([city,kind,round(sum(r[5] for r in b)/1000,2)])
obj=json.dumps([views,geo,internal],ensure_ascii=False,separators=(',',':'),allow_nan=False)
for i in [6,7,8,9,11]:
    assert not any(('"'+str(x)+'"') in obj for x in set(r[i] for r in sales) if len(str(x))>=5)
(root/'outputs'/'legacy-single-month.json.gz').write_bytes(gzip.compress(obj.encode(),mtime=0))
print(len(views),views['14-全部工厂-全部业务']['total'])

