import subprocess
import re
import json
import requests
import time
import logging
import socket
from concurrent.futures import ThreadPoolExecutor

ARCHIVO_CONOCIDOS = "conocidos.json"
ARCHIVO_CACHE = "cache_fabricantes.json"
INTERVALO_SEGUNDOS = 60

# Estado en memoria (se limpia al reiniciar)
amenazas_vistas = set()
dispositivos_anteriores = {}
gateway_mac_inicial = {} 

socket.setdefaulttimeout(0.5)

logging.basicConfig(
    filename="red.log",
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    encoding="utf-8"
)

PUERTOS_COMUNES = {
    22: "SSH",
    80: "HTTP",
    443: "HTTPS",
    445: "SMB",
    554: "RTSP",
    9100: "Printer"
}

def detectar_subredes():
    resultado = subprocess.run(
        ["ipconfig"],
        capture_output=True,
        text=True,
        encoding="cp850",
        errors="ignore"
    )
    ips = re.findall(r"IPv4[^\d]*(\d+\.\d+\.\d+\.\d+)", resultado.stdout)
    subredes = []
    for ip in ips:
        subred = ".".join(ip.split(".")[:3]) + "."
        if subred not in subredes and not ip.startswith("127."):
            subredes.append(subred)
    return subredes

def hacer_ping(ip):
    subprocess.run(
        ["ping", "-n", "1", "-w", "200", ip],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL
    )

def barrido_red(subred):
    ips = [f"{subred}{i}" for i in range(1, 255)]
    with ThreadPoolExecutor(max_workers=50) as executor:
        executor.map(hacer_ping, ips)

def obtener_tabla_arp():
    resultado = subprocess.run(
        ["arp", "-a"],
        capture_output=True,
        text=True,
        encoding="cp850",
        errors="ignore"
    )
    return resultado.stdout

def extraer_dispositivos(salida_arp):
    patron = r"(\d+\.\d+\.\d+\.\d+)\s+([0-9a-fA-F-]{17})\s+(dinámico|estático|dynamic|static)"
    encontrados = re.findall(patron, salida_arp, re.IGNORECASE)
    limpios = [(ip, mac.lower(), tipo.lower()) for ip, mac, tipo in encontrados]
    return list(dict.fromkeys(limpios))

def cargar_json(ruta):
    try:
        with open(ruta, "r", encoding="utf-8") as archivo:
            datos = json.load(archivo)
        return {clave.lower(): valor for clave, valor in datos.items()}
    except (FileNotFoundError, json.JSONDecodeError):
        return {}

def guardar_json(ruta, datos):
    with open(ruta, "w", encoding="utf-8") as archivo:
        json.dump(datos, archivo, indent=4, ensure_ascii=False)

def obtener_fabricante(mac, cache):
    if mac in cache:
        return cache[mac]

    if mac.startswith(("ff-ff", "01-00")):
        return "Red / Sistema"

    try:
        respuesta = requests.get(f"https://api.macvendors.com/{mac}", timeout=3)
        if respuesta.status_code == 200:
            fabricante = respuesta.text
        else:
            fabricante = "Desconocido / MAC aleatoria"

        cache[mac] = fabricante
        guardar_json(ARCHIVO_CACHE, cache)
        time.sleep(1)
        return fabricante
    except requests.RequestException:
        return "Sin conexión a API"

def obtener_hostname(ip):
    try:
        hostname, _, _ = socket.gethostbyaddr(ip)
        return hostname.split(".")[0]
    except (socket.herror, socket.gaierror, OSError):
        return "-"

def obtener_banner(sock, puerto):
    try:
        if puerto == 80:
            sock.sendall(b"GET / HTTP/1.0\r\nHost: local\r\n\r\n")
            datos = sock.recv(2048).decode("utf-8", errors="ignore")
            match = re.search(r"Server:\s*(.+)", datos, re.IGNORECASE)
            if match:
                return match.group(1).strip()[:25]
            titulo = re.search(r"<title>(.*?)</title>", datos, re.IGNORECASE | re.DOTALL)
            if titulo:
                return titulo.group(1).strip()[:25]
        elif puerto in (22, 554):
            datos = sock.recv(256).decode("utf-8", errors="ignore").strip()
            if datos:
                return datos.splitlines()[0][:25]
    except OSError:
        pass
    return None

def revisar_puerto(ip, puerto):
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(0.4)
            if s.connect_ex((ip, puerto)) == 0:
                nombre = PUERTOS_COMUNES[puerto]
                banner = obtener_banner(s, puerto)
                return f"{puerto}({nombre}: {banner})" if banner else f"{puerto}({nombre})"
    except OSError:
        pass
    return None

def escanear_puertos_rapido(ip):
    abiertos = []
    with ThreadPoolExecutor(max_workers=len(PUERTOS_COMUNES)) as executor:
        resultados = executor.map(lambda p: revisar_puerto(ip, p), PUERTOS_COMUNES.keys())
        for r in resultados:
            if r:
                abiertos.append(r)
    return ", ".join(abiertos) if abiertos else "-"

def escanear_redes_wifi():
    resultado = subprocess.run(
        ["netsh", "wlan", "show", "networks", "mode=bssid"],
        capture_output=True,
        text=True,
        encoding="cp850",
        errors="ignore"
    )
    redes = []
    red_actual = None

    for linea in resultado.stdout.splitlines():
        linea = linea.strip()
        match_ssid = re.match(r"^SSID\s+\d+\s*:\s*(.*)$", linea)
        if match_ssid:
            if red_actual:
                redes.append(red_actual)
            nombre = match_ssid.group(1).strip() or "(Red oculta)"
            red_actual = {"ssid": nombre, "seguridad": "-", "senal": "-", "canal": "-"}
            continue

        if not red_actual:
            continue
        linea_lower = linea.lower()
        if linea_lower.startswith(("autenticaci", "authentication")):
            red_actual["seguridad"] = linea.split(":", 1)[1].strip()
        elif linea_lower.startswith(("se", "signal")) and "%" in linea:
            red_actual["senal"] = linea.split(":", 1)[1].strip()
        elif linea_lower.startswith(("canal", "channel")):
            red_actual["canal"] = linea.split(":", 1)[1].strip()

    if red_actual:
        redes.append(red_actual)

    def valor_senal(r):
        num = re.search(r"(\d+)", r["senal"])
        return int(num.group(1)) if num else -1

    redes.sort(key=valor_senal, reverse=True)
    return redes

def obtener_gateways():
    resultado = subprocess.run(
        ["ipconfig"],
        capture_output=True,
        text=True,
        encoding="cp850",
        errors="ignore"
    )
    return list(dict.fromkeys(
        re.findall(r"(?:Puerta de enlace predeterminada|Default Gateway)[^\d]*(\d+\.\d+\.\d+\.\d+)", resultado.stdout)
    ))

def detectar_arp_spoofing(dispositivos_arp):
    alertas = []
    gateways = obtener_gateways()
    mac_a_ips = {}

    for ip, mac, tipo in dispositivos_arp:
        if tipo in ("estático", "static") or mac.startswith(("ff-ff", "01-00")):
            continue

        # 1. Revisar si una misma MAC responde por varias IPs distintas
        mac_a_ips.setdefault(mac, []).append(ip)

        # 2. Revisar si el gateway cambió de MAC
        if ip in gateways:
            if ip not in gateway_mac_inicial:
                gateway_mac_inicial[ip] = mac
            elif gateway_mac_inicial[ip] != mac:
                alerta = (
                    f"[CRITICO - ARP SPOOFING] El gateway {ip} cambió de MAC: "
                    f"{gateway_mac_inicial[ip]} -> {mac}"
                )
                alertas.append(alerta)
                logging.critical(alerta)

    for mac, ips in mac_a_ips.items():
        if len(ips) > 1:
            alerta = f"[POSIBLE ARP SPOOFING] La MAC {mac} aparece en múltiples IPs: {', '.join(ips)}"
            alertas.append(alerta)
            logging.warning(alerta)

    return alertas

def escanear_red():
    global dispositivos_anteriores
    subredes = detectar_subredes()
    logging.info(f"Iniciando escaneo en subredes: {subredes}")

    conocidos = cargar_json(ARCHIVO_CONOCIDOS)
    cache_fabricantes = cargar_json(ARCHIVO_CACHE)

    for subred in subredes:
        barrido_red(subred)

    salida = obtener_tabla_arp()
    dispositivos_arp = extraer_dispositivos(salida)

    dispositivos = []
    avisos = detectar_arp_spoofing(dispositivos_arp)
    dispositivos_actuales = {}
    intrusos = 0

    for ip, mac, tipo in dispositivos_arp:
        hostname = "-"
        puertos = "-"

        if mac in conocidos:
            prioridad = 2
            estado = f"[OK - {conocidos[mac]}]"
            fabricante = cache_fabricantes.get(mac, "Conocido")
            hostname = obtener_hostname(ip)
        elif tipo in ("estático", "static"):
            prioridad = 3
            estado = "[INFO - Red/Sistema]"
            fabricante = "Sistema"
        else:
            prioridad = 1
            fabricante = obtener_fabricante(mac, cache_fabricantes)
            hostname = obtener_hostname(ip)
            puertos = escanear_puertos_rapido(ip)
            intrusos += 1

            if mac not in amenazas_vistas:
                estado = "[NUEVA AMENAZA]"
                amenazas_vistas.add(mac)
                logging.warning(
                    f"NUEVA AMENAZA | IP: {ip} | MAC: {mac} | Host: {hostname} | "
                    f"Fabricante: {fabricante} | Puertos: {puertos}"
                )
            else:
                estado = "[AMENAZA CONOCIDA]"

        if tipo not in ("estático", "static"):
            if mac in dispositivos_anteriores and dispositivos_anteriores[mac]["ip"] != ip:
                ip_vieja = dispositivos_anteriores[mac]["ip"]
                logging.warning(f"CAMBIO DE IP | MAC: {mac} | {ip_vieja} -> {ip}")
                avisos.append(f"[AVISO] {mac} cambió de IP: {ip_vieja} -> {ip}")

            dispositivos_actuales[mac] = {
                "ip": ip,
                "estado": estado,
                "fabricante": fabricante,
                "hostname": hostname,
                "puertos": puertos
            }

        dispositivos.append({
            "prioridad": prioridad,
            "ip": ip,
            "mac": mac,
            "tipo": tipo,
            "estado": estado,
            "fabricante": fabricante,
            "hostname": hostname,
            "puertos": puertos
        })

    desconectados = set(dispositivos_anteriores.keys()) - set(dispositivos_actuales.keys())
    for mac in desconectados:
        info = dispositivos_anteriores[mac]
        logging.info(f"DESCONECTADO | IP: {info['ip']} | MAC: {mac} | Era: {info['estado']}")
        avisos.append(f"[DESCONECTADO] {info['ip']} ({mac}) - {info['estado']}")

    dispositivos_anteriores = dispositivos_actuales
    dispositivos.sort(key=lambda d: (d["prioridad"], [int(num) for num in d["ip"].split(".")]))

    logging.info(f"Escaneo finalizado. Total: {len(dispositivos)} | Intrusos: {intrusos} | Desconectados: {len(desconectados)}")

    return {
        "subredes": subredes,
        "dispositivos": dispositivos,
        "avisos": avisos,
        "total": len(dispositivos),
        "intrusos": intrusos,
        "desconectados": len(desconectados)
    }

def agregar_conocido(mac, nombre):
    mac = mac.strip().lower().replace(":", "-")
    conocidos = cargar_json(ARCHIVO_CONOCIDOS)
    conocidos[mac] = nombre.strip()
    guardar_json(ARCHIVO_CONOCIDOS, conocidos)
    return conocidos

def eliminar_conocido(mac):
    mac = mac.strip().lower().replace(":", "-")
    conocidos = cargar_json(ARCHIVO_CONOCIDOS)
    if mac in conocidos:
        del conocidos[mac]
        guardar_json(ARCHIVO_CONOCIDOS, conocidos)
        return True
    return False

def listar_conocidos():
    return cargar_json(ARCHIVO_CONOCIDOS)
