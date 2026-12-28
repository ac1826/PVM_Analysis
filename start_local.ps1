$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$env:PVM_LOOPBACK='1'
python -m streamlit run streamlit_app.py --server.address 127.0.0.1 --server.port 8501 --server.headless true --browser.gatherUsageStats false
