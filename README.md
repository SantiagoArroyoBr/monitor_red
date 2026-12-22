# NETWATCH_ARP (FastAPI + React CRT CLI)

Panel local de monitoreo de red con estética CRT retro en fósforo verde (`#33ff66`), distribución compacta en dos columnas y control total mediante comandos en la consola inferior (`netwatch:~$`).

## Arquitectura
- `scanner.py`: motor de recolección local (subredes, tabla ARP, fabricantes, puertos/banners y escaneo Wi-Fi).
- `api.py`: servicio FastAPI con CORS para consultar el estado de red y administrar la `WHITELIST`.
- `main.py`: punto de entrada / orquestación local en Python.
- `frontend/`: interfaz en React + Vite (`src/App.jsx`, `src/App.css`, `src/index.css`).

## Archivos locales excluidos (no se suben a Git)
Por privacidad y limpieza del repositorio, `.gitignore` excluye:
- `conocidos.json` (tu `WHITELIST` local)
- `cache_fabricantes.json`
- `red.log`
- `__pycache__/`, `venv/`, `frontend/node_modules/`, `frontend/dist/`

## Ejecución en local

### Backend (FastAPI)
```bash
python -m venv venv
# Windows (PowerShell / CMD)
venv\Scripts\activate
pip install fastapi uvicorn
uvicorn api:app --reload --host 127.0.0.1 --port 8000
