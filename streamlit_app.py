"""Render the current PVM snapshot without a file picker."""
from pathlib import Path
import base64
import re
import os
import streamlit as st
import streamlit.components.v1 as components
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parent
st.set_page_config(page_title="PVM 销售经营分析", layout="wide", initial_sidebar_state="collapsed")
st.markdown("""<style>
.stMainBlockContainer{max-width:100%;padding:2.9rem 0 0}
iframe[title="streamlit.components.v1.html"]{display:block;width:100%;height:calc(100dvh - 3.4rem);border:0}
</style>""", unsafe_allow_html=True)
page = (ROOT / "v2.html").read_text("utf-8").replace(
    "/* MAP_MODULE */", (ROOT / "map.js").read_text("utf-8")
)

def snapshot():
    if os.getenv("PVM_LOOPBACK") == "1" and st.get_option("server.address") == "127.0.0.1":
        report = ROOT / "outputs/v2/PVM_2026-11_V2.html"
        if report.is_file():
            match = re.search(r"atob\('([A-Za-z0-9+/=]+)'\)", report.read_text("utf-8"))
            if match:
                return match.group(1)
    access = st.query_params.get("view", "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", access):
        return None
    sealed = (ROOT / "report.enc").read_bytes()
    try:
        key = base64.urlsafe_b64decode(access + "=")
        raw = AESGCM(key).decrypt(sealed[:12], sealed[12:], b"PVM-V2-202611")
    except (InvalidTag, ValueError):
        return None
    return base64.b64encode(raw).decode("ascii")


payload = snapshot()
if payload is None:
    st.title("PVM 销售经营分析")
    st.info("请使用完整的授权链接打开 11 月仪表盘。")
    st.stop()
components.html(page.replace("PAYLOAD", payload), height=900, scrolling=True)

