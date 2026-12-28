"""Public analysis-only dashboard. No row-level inputs or download endpoint."""
from pathlib import Path
import base64
import streamlit as st
import streamlit.components.v1 as components

ROOT = Path(__file__).resolve().parent
st.set_page_config(page_title="PVM 销售经营分析", layout="wide", initial_sidebar_state="collapsed")
st.markdown("""<style>
.stMainBlockContainer{max-width:100%;padding:2.9rem 0 0}
[data-testid="stMain"] iframe{display:block;width:100%;height:calc(100dvh - 4rem)!important;border:0}
</style>""", unsafe_allow_html=True)

page = (ROOT / 'analytics.html').read_text('utf8')
snapshot = base64.b64encode((ROOT / 'analytics.json.gz').read_bytes()).decode('ascii')
components.html(page.replace('PAYLOAD', snapshot), height=900, scrolling=True)

