import { useState, useEffect, useMemo, useRef } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000/api";

export default function App() {
  const [red, setRed] = useState(null);
  const [wifi, setWifi] = useState([]);
  const [conocidosMap, setConocidosMap] = useState({});
  const [logs, setLogs] = useState([
    "[INIT] NETWATCH CRT SINGLE-PANEL v3.3 (CLI-ONLY / 2-COL)",
    "[INIT] TARGET API: http://127.0.0.1:8000",
    "[HINT] Escribe '?' para ver todos los comandos disponibles.",
  ]);

  const [cargando, setCargando] = useState(false);
  const [autoEscaneo, setAutoEscaneo] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);
  const [ultimaActualizacion, setUltimaActualizacion] = useState("--:--:--");

  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [comando, setComando] = useState("");
  const [historialCmd, setHistorialCmd] = useState([]);
  const [idxHist, setIdxHist] = useState(-1);

  const inputRef = useRef(null);

  const addLog = (msg) => {
    const t = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setLogs((prev) => [...prev.slice(-14), `[${t}] ${msg}`]);
  };

  const addMultiLog = (lineas) => {
    setLogs((prev) => [...prev, ...lineas].slice(-16));
  };

  const escanearTodo = async () => {
    setCargando(true);
    try {
      const [resRed, resWifi, resConocidos] = await Promise.all([
        fetch(`${API_URL}/escanear`),
        fetch(`${API_URL}/wifi`),
        fetch(`${API_URL}/conocidos`),
      ]);
      if (!resRed.ok || !resWifi.ok) throw new Error("API error");

      const dataRed = await resRed.json();
      const dataWifi = await resWifi.json();
      const dataCon = resConocidos.ok ? await resConocidos.json() : { conocidos: {} };

      const hora = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      setRed(dataRed);
      setWifi(dataWifi.redes || []);
      setConocidosMap(dataCon.conocidos || {});
      setApiOnline(true);
      setUltimaActualizacion(hora);

      addLog(
        `SCAN OK | ARP=${dataRed.total} | UNK=${dataRed.intrusos} | WIFI=${(dataWifi.redes || []).length}`
      );
    } catch {
      setApiOnline(false);
      addLog("ERR | NO CONNECTION TO 127.0.0.1:8000");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    escanearTodo();
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!autoEscaneo) return;
    const id = setInterval(escanearTodo, 60000);
    return () => clearInterval(id);
  }, [autoEscaneo]);

  const guardarConocidoDirecto = async (mac, nombre) => {
    const macLimpia = mac.trim().toLowerCase().replaceAll(":", "-");
    try {
      const res = await fetch(`${API_URL}/conocidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mac: macLimpia, nombre: nombre.trim() }),
      });
      if (!res.ok) throw new Error();
      addLog(`WHITELIST + | ${macLimpia} -> ${nombre.trim()}`);
      escanearTodo();
    } catch {
      addLog(`ERR | FAILED TO SAVE ${macLimpia}`);
    }
  };

  const quitarConocido = async (mac) => {
    const macLimpia = mac.trim().toLowerCase().replaceAll(":", "-");
    try {
      const res = await fetch(`${API_URL}/conocidos/${encodeURIComponent(macLimpia)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      addLog(`WHITELIST - | ${macLimpia} REMOVED`);
      escanearTodo();
    } catch {
      addLog(`ERR | NOT FOUND OR FAILED: ${macLimpia}`);
    }
  };

  const copiar = (texto, etiqueta) => {
    navigator.clipboard.writeText(texto);
    addLog(`COPY | ${etiqueta}: ${texto}`);
  };

  const mostrarAyuda = () => {
    addMultiLog([
      "── COMANDOS DISPONIBLES ────────────────────────────────────",
      "  ? o help                  -> Muestra esta lista de comandos",
      "  scan                      -> Escanea red ARP y redes Wi-Fi",
      "  auto on / auto off        -> Activa/desactiva escaneo cada 60s",
      "  allow <mac> <nombre>      -> Agrega equipo a WHITELIST",
      "  rm <mac>                  -> Quita equipo de WHITELIST",
      "  filter all|unk|known|ports-> Filtra tabla ARP",
      "  find <texto>              -> Busca IP/MAC/host/vendor/puerto",
      "  ls                        -> Lista WHITELIST en consola",
      "  copy <texto>              -> Copia una IP o MAC al portapapeles",
      "  clear                     -> Limpia el historial de consola",
      "────────────────────────────────────────────────────────────",
    ]);
  };

  const ejecutarComando = (e) => {
    e.preventDefault();
    const raw = comando.trim();
    if (!raw) return;

    setHistorialCmd((prev) => [raw, ...prev.slice(0, 29)]);
    setIdxHist(-1);

    const [cmd, ...args] = raw.split(/\s+/);
    const c = cmd.toLowerCase();

    if (c === "?" || c === "help") {
      mostrarAyuda();
    } else if (c === "scan") {
      escanearTodo();
    } else if (c === "auto") {
      const arg = (args[0] || "").toLowerCase();
      if (arg === "on") {
        setAutoEscaneo(true);
        addLog("AUTO_60S -> ENABLED");
      } else if (arg === "off") {
        setAutoEscaneo(false);
        addLog("AUTO_60S -> DISABLED");
      } else {
        setAutoEscaneo((prev) => {
          addLog(`AUTO_60S -> ${!prev ? "ENABLED" : "DISABLED"}`);
          return !prev;
        });
      }
    } else if (c === "allow" && args.length >= 2) {
      guardarConocidoDirecto(args[0], args.slice(1).join(" "));
    } else if ((c === "rm" || c === "del" || c === "remove") && args.length >= 1) {
      quitarConocido(args[0]);
    } else if (c === "filter") {
      const mapa = {
        all: "todos",
        todos: "todos",
        unk: "intrusos",
        intrusos: "intrusos",
        known: "conocidos",
        conocidos: "conocidos",
        ports: "puertos",
        puertos: "puertos",
      };
      const f = mapa[(args[0] || "").toLowerCase()];
      if (f) {
        setFiltro(f);
        addLog(`FILTER -> ${args[0].toUpperCase()}`);
      } else {
        addLog("USO: filter all|unk|known|ports");
      }
    } else if (c === "find" || c === "search") {
      const q = args.join(" ");
      setBusqueda(q);
      addLog(q ? `SEARCH -> "${q}"` : "SEARCH -> CLEARED");
    } else if (c === "copy" && args.length >= 1) {
      copiar(args[0], "TEXT");
    } else if (c === "ls" || c === "whitelist") {
      const entries = Object.entries(conocidosMap);
      if (entries.length === 0) addLog("WHITELIST EMPTY");
      else
        addLog(
          `WHITELIST (${entries.length}): ` +
            entries.map(([m, n]) => `${m}=${n}`).join(" | ")
        );
    } else if (c === "clear") {
      setLogs(["[CLEAR] BUFFER CLEARED"]);
    } else {
      addLog(`UNKNOWN CMD: '${cmd}' (escribe '?' para ayuda)`);
    }

    setComando("");
  };

  const onKeyDownCmd = (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (historialCmd.length === 0) return;
      const next = Math.min(idxHist + 1, historialCmd.length - 1);
      setIdxHist(next);
      setComando(historialCmd[next]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (idxHist <= 0) {
        setIdxHist(-1);
        setComando("");
      } else {
        const next = idxHist - 1;
        setIdxHist(next);
        setComando(historialCmd[next]);
      }
    }
  };

  const barraAscii = (senal) => {
    const m = String(senal).match(/\d+/);
    const pct = m ? Number(m[0]) : 0;
    const filled = Math.round(pct / 10);
    return `${"█".repeat(filled)}${"░".repeat(10 - filled)} ${String(pct).padStart(3, " ")}%`;
  };

  const dispositivosFiltrados = useMemo(() => {
    const lista = red?.dispositivos || [];
    const q = busqueda.trim().toLowerCase();
    return lista.filter((d) => {
      if (filtro === "intrusos" && d.prioridad !== 1) return false;
      if (filtro === "conocidos" && d.prioridad !== 3) return false;
      if (filtro === "puertos" && (!d.puertos || d.puertos === "-")) return false;
      if (!q) return true;
      return (
        d.ip.toLowerCase().includes(q) ||
        d.mac.toLowerCase().includes(q) ||
        d.fabricante.toLowerCase().includes(q) ||
        d.estado.toLowerCase().includes(q) ||
        d.hostname.toLowerCase().includes(q) ||
        d.puertos.toLowerCase().includes(q)
      );
    });
  }, [red, busqueda, filtro]);

  const stats = useMemo(() => {
    const lista = red?.dispositivos || [];
    const intrusos = lista.filter((d) => d.prioridad === 1).length;
    const conocidos = lista.filter((d) => d.prioridad === 3).length;
    const sistema = lista.filter((d) => d.prioridad === 2).length;
    const total = Math.max(1, intrusos + conocidos + sistema);
    return { intrusos, conocidos, sistema, total };
  }, [red]);

  const dataCanales = useMemo(() => {
    const conteo = {};
    wifi.forEach((r) => {
      const c = r.canal && r.canal !== "-" ? r.canal : "?";
      conteo[c] = (conteo[c] || 0) + 1;
    });
    return Object.entries(conteo)
      .map(([canal, total]) => ({ canal, total }))
      .sort((a, b) => Number(a.canal) - Number(b.canal));
  }, [wifi]);

  const maxCanal = Math.max(1, ...dataCanales.map((c) => c.total));

  const dataFabricantes = useMemo(() => {
    const conteo = {};
    (red?.dispositivos || []).forEach((d) => {
      if (d.prioridad === 2) return;
      const nombre = (d.fabricante || "UNKNOWN").split(",")[0].slice(0, 14).toUpperCase();
      conteo[nombre] = (conteo[nombre] || 0) + 1;
    });
    return Object.entries(conteo)
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [red]);

  const maxFab = Math.max(1, ...dataFabricantes.map((f) => f.total));

  const etiquetaFiltro = {
    todos: "ALL",
    intrusos: "UNK",
    conocidos: "KNOWN",
    puertos: "PORTS",
  }[filtro];

  return (
    <div
      className="crt-shell"
      onClick={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      <div className="scanlines" aria-hidden="true" />

      {/* CABECERA SOLO LECTURA */}
      <header className="sys-bar">
        <div className="sys-left">
          <span className="sys-title">
            NETWATCH_ARP v3.3 <span className="cursor">█</span>
          </span>
          <span className={apiOnline ? "sys-tag ok" : "sys-tag crit"}>
            {apiOnline === true ? "[LINK:UP]" : apiOnline === false ? "[LINK:DOWN]" : "[INIT]"}
          </span>
          <span className="sys-meta">
            SUBNET: {red?.subredes?.length ? red.subredes.join(",") : "N/A"} | LAST: {ultimaActualizacion}
          </span>
        </div>
        <div className="sys-actions">
          <span className="sys-meta">
            AUTO_60S: {autoEscaneo ? "ON" : "OFF"} | STATUS: {cargando ? "SCANNING..." : "IDLE"}
          </span>
        </div>
      </header>

      {/* ALERTAS */}
      {red?.avisos?.length > 0 && (
        <div className="alert-strip">
          {red.avisos.map((aviso, i) => (
            <div key={i}>! {aviso}</div>
          ))}
        </div>
      )}

      {/* KPIs */}
      <section className="kpi-row">
        <div className="kpi-box">
          <span className="kpi-key">ARP_HOSTS</span>
          <span className="kpi-val">{red ? String(red.total).padStart(2, "0") : "--"}</span>
        </div>
        <div className="kpi-box kpi-crit">
          <span className="kpi-key">UNKNOWN</span>
          <span className="kpi-val">{red ? String(red.intrusos).padStart(2, "0") : "--"}</span>
        </div>
        <div className="kpi-box">
          <span className="kpi-key">KNOWN_ACTIVE</span>
          <span className="kpi-val">{String(stats.conocidos).padStart(2, "0")}</span>
        </div>
        <div className="kpi-box">
          <span className="kpi-key">WIFI_AP</span>
          <span className="kpi-val">{String(wifi.length).padStart(2, "0")}</span>
        </div>
        <div className="kpi-box">
          <span className="kpi-key">WHITELIST</span>
          <span className="kpi-val">{String(Object.keys(conocidosMap).length).padStart(2, "0")}</span>
        </div>
      </section>

      {/* WORKSPACE DE 2 COLUMNAS */}
      <div className="main-workspace">
        {/* COLUMNA IZQUIERDA: TABLAS PRINCIPALES */}
        <div className="col-main">
          <section className="box arp-panel">
            <div className="toolbar">
              <span className="box-title no-mb">
                ── ARP_TABLE ({dispositivosFiltrados.length}) ──
              </span>
              <span className="sys-meta">
                FILTER: {etiquetaFiltro} {busqueda ? `| SEARCH: "${busqueda}"` : ""}
              </span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>STATE</th>
                    <th>IP_ADDR</th>
                    <th>MAC_ADDR</th>
                    <th>HOST</th>
                    <th>PORTS</th>
                    <th>VENDOR</th>
                  </tr>
                </thead>
                <tbody>
                  {dispositivosFiltrados.map((d) => (
                    <tr key={`${d.ip}-${d.mac}`}>
                      <td>
                        <span
                          className={
                            d.prioridad === 3
                              ? "badge-t ok"
                              : d.prioridad === 2
                              ? "badge-t dim"
                              : "badge-t crit"
                          }
                        >
                          {d.estado.replace(/^\[|\]$/g, "")}
                        </span>
                      </td>
                      <td className="click" onClick={() => copiar(d.ip, "IP")}>
                        {d.ip}
                      </td>
                      <td className="click" onClick={() => copiar(d.mac, "MAC")}>
                        {d.mac}
                      </td>
                      <td>{d.hostname}</td>
                      <td>{d.puertos}</td>
                      <td>{d.fabricante}</td>
                    </tr>
                  ))}
                  {dispositivosFiltrados.length === 0 && (
                    <tr>
                      <td colSpan="6" className="empty">
                        NO MATCHING HOSTS
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="box wifi-panel">
            <div className="box-title">── WIFI_SCAN ({wifi.length}) ──</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SSID</th>
                    <th>SIGNAL</th>
                    <th>CH</th>
                    <th>SEC</th>
                  </tr>
                </thead>
                <tbody>
                  {wifi.map((r, i) => {
                    const abierta = r.seguridad.toLowerCase().includes("abierta");
                    return (
                      <tr key={`${r.ssid}-${i}`}>
                        <td>{r.ssid}</td>
                        <td>{barraAscii(r.senal)}</td>
                        <td>{r.canal}</td>
                        <td>
                          <span className={abierta ? "badge-t crit" : "badge-t ok"}>
                            {abierta ? "OPEN" : r.seguridad}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {wifi.length === 0 && (
                    <tr>
                      <td colSpan="4" className="empty">NO WIFI APs</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* COLUMNA DERECHA: GRÁFICAS + WHITELIST */}
        <aside className="col-side">
          <div className="box">
            <div className="box-title">── HOST_DISTRIBUTION ──</div>
            <div className="stack-bar">
              <div
                className="seg crit"
                style={{ width: `${(stats.intrusos / stats.total) * 100}%` }}
              />
              <div
                className="seg ok"
                style={{ width: `${(stats.conocidos / stats.total) * 100}%` }}
              />
              <div
                className="seg dim"
                style={{ width: `${(stats.sistema / stats.total) * 100}%` }}
              />
            </div>
            <div className="dist-row">
              <span className="crit-txt">[!] UNK:{stats.intrusos}</span>
              <span>[+] KNOWN:{stats.conocidos}</span>
              <span className="dim-txt">[*] SYS:{stats.sistema}</span>
            </div>
          </div>

          <div className="box">
            <div className="box-title">── WIFI_CHANNELS ──</div>
            {dataCanales.length === 0 ? (
              <div className="empty">NO WIFI DATA</div>
            ) : (
              <div className="vbar-chart">
                {dataCanales.map((c) => (
                  <div key={c.canal} className="vbar-col">
                    <span className="vbar-num">{c.total}</span>
                    <div className="vbar-track">
                      <div
                        className={`vbar-fill ${c.total >= 3 ? "hot" : ""}`}
                        style={{ height: `${Math.max(12, (c.total / maxCanal) * 100)}%` }}
                      />
                    </div>
                    <span className="vbar-lbl">CH{c.canal}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="box">
            <div className="box-title">── TOP_VENDORS ──</div>
            {dataFabricantes.length === 0 ? (
              <div className="empty">NO DATA</div>
            ) : (
              <div className="hbar-list">
                {dataFabricantes.map((f) => (
                  <div key={f.nombre} className="hbar-row">
                    <span className="hbar-lbl">{f.nombre}</span>
                    <div className="hbar-track">
                      <div
                        className="hbar-fill"
                        style={{ width: `${(f.total / maxFab) * 100}%` }}
                      />
                    </div>
                    <span className="hbar-num">{f.total}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="box whitelist-panel">
            <div className="box-title">── WHITELIST (conocidos.json) ──</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>MAC_ADDR</th>
                    <th>LABEL</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(conocidosMap).map(([mac, nombre]) => (
                    <tr key={mac}>
                      <td className="click" onClick={() => copiar(mac, "MAC")}>
                        {mac}
                      </td>
                      <td>{nombre}</td>
                    </tr>
                  ))}
                  {Object.keys(conocidosMap).length === 0 && (
                    <tr>
                      <td colSpan="2" className="empty">EMPTY</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </aside>
      </div>

      {/* CONSOLA INFERIOR */}
      <section className="console-panel">
        <div className="log-stream">
          {logs.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
        <form className="cmd-form" onSubmit={ejecutarComando}>
          <span className="prompt">netwatch:~$</span>
          <input
            ref={inputRef}
            type="text"
            value={comando}
            onChange={(e) => setComando(e.target.value)}
            onKeyDown={onKeyDownCmd}
            placeholder="escribe '?' para ver los comandos..."
          />
        </form>
      </section>
    </div>
  );
}
