from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from scanner import (
    escanear_red,
    escanear_redes_wifi,
    agregar_conocido,
    eliminar_conocido,
    listar_conocidos,
)

app = FastAPI(title="Monitor de Red ARP")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class DispositivoConocido(BaseModel):
    mac: str
    nombre: str

@app.get("/")
def inicio():
    return {"estado": "ok", "mensaje": "API del monitor de Red Activa"}

@app.get("/api/escanear")
def api_escanear():
    return escanear_red()

@app.get("/api/wifi")
def api_wifi():
    return {"redes": escanear_redes_wifi()}

@app.get("/api/conocidos")
def api_listar_conocidos():
    return{"conocidos": listar_conocidos()}

@app.post("/api/conocidos")
def api_agregar_conocido(item: DispositivoConocido):
    mac = item.mac.strip()
    nombre = item.nombre.strip()
    if not mac or not nombre:
        raise HTTPException(status_code=400, detail="MAC y nombre son obligatorios")
    conocidos = agregar_conocido(mac, nombre)
    return {"ok": True, "conocidos": conocidos}

@app.delete("/api/conocidos/{mac}")
def api_eliminar_conocido(mac: str):
    if not eliminar_conocido(mac):
        raise HTTPException(status_code=404, detail="MAC no encontrada")
    return {"ok": True, "eliminado": mac}