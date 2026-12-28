"""Public aggregate-only PVM dashboard."""
from pathlib import Path
import base64
import gzip
import json
import streamlit as st
import streamlit.components.v1 as components

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
SCRIPTS = ('components.js', 'tables.js', 'charts.js', 'map.js', 'app.js')
FILES = [ROOT/'analytics.json.gz', ROOT/'analytics.html', WEB/'style.css',
         *(WEB / script for script in SCRIPTS)]


def pack(obj):
    raw = json.dumps(obj, separators=(',', ':'), ensure_ascii=False).encode()
    return base64.b64encode(gzip.compress(raw, compresslevel=5, mtime=0)).decode()


@st.cache_data(show_spinner=False, max_entries=2)
def render(version):
    # Each file's version is part of the cache key. Only the public bundle is read.
    with gzip.open(FILES[0], 'rt', encoding='utf8') as src:
        views, geometry, movements = json.load(src)
    resources = {
        'STYLE': FILES[2].read_text('utf8'),
        'SCRIPTS': '\n'.join(path.read_text('utf8') for path in FILES[3:]),
        'VIEWS': pack([views, movements]),
        'GEO': pack(geometry),
    }
    html = FILES[1].read_text('utf8')
    for name, content in resources.items():
        html = html.replace('/*' + name + '*/', content)
    return html


st.set_page_config(page_title="PVM 销售经营分析", layout="wide", initial_sidebar_state="collapsed")
st.markdown("""<style>
[data-testid="stHeader"]{display:none}
.stMainBlockContainer{max-width:100%;padding:0}
[data-testid="stMainBlockContainer"] [data-testid="stVerticalBlock"]{gap:0}
[data-testid="stMain"] iframe{display:block;width:100%;height:100dvh!important;border:0}
</style>""", unsafe_allow_html=True)
components.html(render(tuple(p.stat().st_mtime_ns for p in FILES)), height=900, scrolling=True)
