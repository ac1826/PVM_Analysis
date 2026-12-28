import sys, gzip, json, base64
from pathlib import Path
from collections import Counter
from openpyxl import load_workbook

root=Path(__file__).resolve().parent
src=Path(sys.argv[1])
out=root/'outputs'
out.mkdir(exist_ok=True)
cache=out/'data.gz'
if '--reuse' not in sys.argv:
    sales,flows=[],[]
    cities=['大连','铁岭','蚌埠']
    def book(name):
        return load_workbook(src/(name+'.xlsx'),read_only=True,data_only=True)
    def dump(ws):
        it=ws.values
        next(it)
        return (r for r in it if r[0] is not None and str(r[0]).strip())
    for kind in ['生肉','调理品']:
        w=book(kind+'销售数据-2026年11月')
        pet={r[0] for r in w.worksheets[3].values} if kind=='调理品' else set()
        for city,s in zip(cities,w.worksheets[:3]):
            assert s.title.startswith(city) or (city=='蚌埠' and s.title.startswith('BB'))
            h=next(s.values)
            assert h[30]=='净重 KG' and h[22]=='收入-折让 CNY'
            start=len(sales)
            for r in dump(s):
                d=r[25]
                assert d.strftime('%Y-%m')=='2026-11'
                sales.append([d.day,city,kind,r[17] or r[16] or '未分类', '宠物食品' if r[4] in pet else r[12] or kind,
                              r[14] or '未分类',r[4],r[5],r[1],r[2],r[6],r[0],r[3],r[30],r[22],r[28],r[7],r[10]])
            a=sales[start:]
            sums=[round(sum(r[j] for r in a),3) for j in (13,14,15)]
            print(city,kind,len(a),sums,h[31:],Counter(r[10] for r in a),flush=True)
            for j,v in enumerate(sums):
                assert abs(v-h[31+(kind=='调理品')+[0,2,1][j]])<0.01,(v,h)
        if kind=='生肉':
            for s in w.worksheets[3:5]:
                for r in dump(s):
                    flows.append([s.title[:2],'调拨',r[0],r[1],r[3],r[21],r[23],r[24],str(r[25])[:10]])
    for city,s in zip(cities,book('生肉转调理品原料量-11月').worksheets):
        assert city in s.title
        for r in dump(s):
            flows.append([city,'转调理',r[0],r[1],r[3],r[8],r[9],r[10],'月度'])
    for city in cities:
        for k in ['转调理','调拨']:
            a=[r for r in flows if r[:2]==[city,k]]
            print(city,k,len(a),[round(sum(r[j] for r in a),3) for j in (5,6,7)])
    cache.write_bytes(gzip.compress(json.dumps([sales,flows],ensure_ascii=False,separators=(',',':')).encode(),5))
html=(root/'template.html').read_text('utf8').replace('PAYLOAD',base64.b64encode(cache.read_bytes()).decode())
(out/'PVM_2026-11.html').write_text(html,'utf8')
