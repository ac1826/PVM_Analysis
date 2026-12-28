"""Streamlit host for the PVM V2 dashboard. No report in the public build."""
from pathlib import Path
import os
import re
import streamlit as st
import streamlit.components.v1 as components

ROOT = Path(__file__).resolve().parent
st.set_page_config(page_title="PVM 销售经营分析", layout="wide", initial_sidebar_state="collapsed")
st.markdown("""<style>
.stMainBlockContainer{max-width:100%;padding:2.9rem 0 0}
[data-testid="stMain"] iframe{display:block;width:100%;height:calc(100dvh - 4rem)!important;border:0}
</style>""", unsafe_allow_html=True)
page = (ROOT / "v2.html").read_text("utf-8").replace(
    "/* MAP_MODULE */", (ROOT / "map.js").read_text("utf-8")
)
# Read only the packed data. Never run scripts from a selected report.
if os.getenv("PVM_LOOPBACK") == "1" and st.get_option("server.address") == "127.0.0.1":
    report = ROOT / "outputs/v2/PVM_2026-11_V2.html"
    if report.is_file():
        match = re.search(r"atob\('([A-Za-z0-9+/=]+)'\)", report.read_text("utf-8"))
        if match:
            page = page.replace("PAYLOAD", match.group(1))
if "PAYLOAD" in page:
    page = page.replace("async function start(){", "async function start(payload){")
    page = page.replace("atob('PAYLOAD')", "atob(payload)")
    page = page.split("start().catch(", 1)[0] + (ROOT / "local_loader.html").read_text("utf-8")
components.html(page, height=900, scrolling=True)


