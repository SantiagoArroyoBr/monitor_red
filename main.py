import sys
import time
import logging
from scanner import (
    escanear_red,
    escanear_redes_wifi,
    agregar_conocido,
    eliminar_conocido,
    listar_conocidos,
    INTERVALO_SEGUNDOS
)

def imprimir_dispositivos(resultado):
    print(f"\nSubredes escaneadas: {', '.join(resultado['subredes'])}")
    for aviso in resultado["avisos"]:
        print(aviso)

    dispositivos = resultado["dispositivos"]
    print(f"\nTotal de entradas únicas en la tabla ARP: {len(dispositivos)}")
    print(f"Intrusos detectados: {resultado['intrusos']} | Desconectados: {resultado['desconectados']}\n")
    print(f"{'ESTADO':28} | {'IP':15} | {'MAC':17} | {'HOSTNAME':18} | {'PUERTOS':35} | FABRICANTE")
    print("-" * 145)

    for d in dispositivos:
        print(
            f"{d['estado']:28} | {d['ip']:15} | {d['mac']} | "
            f"{d['hostname']:18} | {d['puertos']:35} | {d['fabricante']}"
        )

def imprimir_wifi(redes):
    print("\nRedes Wi-Fi cercanas:")
    if not redes:
        print("  No se detectaron redes (verifica que tu antena Wi-Fi esté encendida).")
        return
    print(f"{'SSID':30} | {'SEÑAL':7} | {'CANAL':6} | SEGURIDAD")
    print("-" * 75)
    for r in redes:
        print(f"{r['ssid'][:30]:30} | {r['senal']:7} | {r['canal']:6} | {r['seguridad']}")

def menu_gestion():
    if len(sys.argv) < 2:
        return False

    comando = sys.argv[1].lower()

    if comando == "--listar":
        conocidos = listar_conocidos()
        if not conocidos:
            print("No hay dispositivos en conocidos.json.")
        else:
            print(f"\n{'MAC':18} | NOMBRE")
            print("-" * 45)
            for mac, nombre in conocidos.items():
                print(f"{mac:18} | {nombre}")
        return True

    elif comando == "--agregar":
        if len(sys.argv) >= 4:
            mac = sys.argv[2]
            nombre = " ".join(sys.argv[3:])
        else:
            mac = input("MAC del dispositivo (ej. 60-9b-b4-34-8c-8e): ").strip()
            nombre = input("Nombre (ej. Router Huawei): ").strip()

        if mac and nombre:
            agregar_conocido(mac, nombre)
            print(f"[OK] Guardado: {mac.lower().replace(':', '-')} -> {nombre}")
        else:
            print("MAC y nombre son obligatorios.")
        return True

    elif comando == "--quitar":
        mac = sys.argv[2] if len(sys.argv) >= 3 else input("MAC a eliminar: ").strip()
        if eliminar_conocido(mac):
            print(f"[OK] Eliminado: {mac.lower().replace(':', '-')}")
        else:
            print(f"No se encontró la MAC {mac.lower().replace(':', '-')} en conocidos.json.")
        return True

    elif comando == "--ayuda":
        print("Uso:")
        print("  py main.py                          -> Inicia el monitor continuo")
        print("  py main.py --agregar MAC Nombre     -> Agrega o actualiza un conocido")
        print("  py main.py --quitar MAC             -> Elimina un conocido")
        print("  py main.py --listar                 -> Muestra conocidos.json")
        return True

    return False

if __name__ == "__main__":
    if menu_gestion():
        sys.exit(0)

    print(f"Monitor iniciado (escaneando cada {INTERVALO_SEGUNDOS}s). Presiona Ctrl+C para detener.")
    try:
        while True:
            print("\nEscaneando red...")
            resultado = escanear_red()
            imprimir_dispositivos(resultado)
            imprimir_wifi(escanear_redes_wifi())
            print(f"\nEsperando {INTERVALO_SEGUNDOS} segundos para el siguiente escaneo...")
            time.sleep(INTERVALO_SEGUNDOS)
    except KeyboardInterrupt:
        print("\nMonitor detenido por el usuario.")
        logging.info("Monitor detenido manualmente.")