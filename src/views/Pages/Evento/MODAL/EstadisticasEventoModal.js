import { useEffect, useMemo, useRef, useState } from "react"
import { Modal } from "react-bootstrap"
import Chart from "react-google-charts"
import jsPDF from "jspdf"
import moment from "moment"
import { boleteriaAxios } from "utils/index"
import CargandoLogo from "views/Components/Loadable/CargandoLogo"

/* Estadísticas del evento (se abre con el botón "Estadísticas" del evento).
   - Ventas por fecha (boletos por día/semana/mes, con línea acumulada), con filtro de fechas y de localidad.
   - Boletos por localidad (pastel y barras) que respetan los mismos filtros.
   - Tabla por fecha ordenable con flechas ▲▼.
   - Botón para descargar todo en PDF (gráficos + tabla).
   Solo LEE datos: no cambia nada del evento. Las ventas por fecha salen de /Boleteria/ventas_por_fecha (compras pagadas, sin cortesías). */

const COLORES = ["#2e3192", "#f98017", "#1fa97a", "#c0392b", "#8e44ad", "#16a0c2", "#d4a017", "#5d6d7e", "#e84393", "#4c9a2a"]
const dinero = (n) => `$ ${Number(n || 0).toFixed(2)}`

const claveGrupo = (fecha, agrupar) => {
    if (agrupar === "mes") return moment(fecha).format("YYYY-MM")
    if (agrupar === "semana") return moment(fecha).startOf("isoWeek").format("YYYY-MM-DD")
    return fecha
}
const etiquetaGrupo = (clave, agrupar) => {
    if (agrupar === "mes") return moment(clave + "-01").format("MMM YYYY")
    if (agrupar === "semana") return "Sem. " + moment(clave).format("DD MMM")
    return moment(clave).format("DD MMM")
}

const Flechas = ({ activa, dir, onClick, titulo }) => (
    <button type="button" className="btn btn-link p-0 border-0 text-decoration-none" style={{ lineHeight: 1 }} onClick={onClick} title={`Ordenar por ${titulo}`}>
        <span style={{ color: activa && dir === "asc" ? "#f98017" : "#aab1cf" }}>▲</span>
        <span style={{ color: activa && dir === "desc" ? "#f98017" : "#aab1cf" }}>▼</span>
    </button>
)

export default function EstadisticasEventoModal({ codigoEvento, nombreEvento, onClose }) {
    const [filas, setFilas] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState("")
    const [desde, setDesde] = useState("")
    const [hasta, setHasta] = useState("")
    const [localidad, setLocalidad] = useState("")
    const [agrupar, setAgrupar] = useState("dia")
    const [metrica, setMetrica] = useState("boletos")
    const [acumulado, setAcumulado] = useState(true)
    const [orden, setOrden] = useState({ col: "clave", dir: "desc" })
    const [generando, setGenerando] = useState(false)
    const imagenes = useRef({})

    useEffect(() => {
        let vigente = true
        setCargando(true)
        boleteriaAxios.post("Boleteria/ventas_por_fecha", { nombre: codigoEvento })
            .then(({ data }) => {
                if (!vigente) return
                if (data?.estado === false) setError("No se pudieron cargar las ventas por fecha.")
                setFilas(Array.isArray(data?.data) ? data.data : [])
            })
            .catch(() => { if (vigente) setError("No se pudo conectar para cargar las ventas por fecha.") })
            .finally(() => { if (vigente) setCargando(false) })
        return () => { vigente = false }
    }, [codigoEvento])

    const localidades = useMemo(() => Array.from(new Set(filas.map((f) => f.localidad))).sort(), [filas])
    const rango = useMemo(() => {
        const fechas = filas.map((f) => f.fecha).sort()
        return { min: fechas[0] || "", max: fechas[fechas.length - 1] || "" }
    }, [filas])

    const filtradas = useMemo(() => filas.filter((f) =>
        (!desde || f.fecha >= desde) && (!hasta || f.fecha <= hasta) && (!localidad || f.localidad === localidad)), [filas, desde, hasta, localidad])

    // Serie por fecha (dia/semana/mes) con acumulado
    const serie = useMemo(() => {
        const mapa = new Map()
        filtradas.forEach((f) => {
            const clave = claveGrupo(f.fecha, agrupar)
            if (!mapa.has(clave)) mapa.set(clave, { clave, boletos: 0, compras: 0, valor: 0 })
            const g = mapa.get(clave)
            g.boletos += Number(f.boletos) || 0
            g.compras += Number(f.compras) || 0
            g.valor += Number(f.valor) || 0
        })
        let acum = 0
        return Array.from(mapa.values()).sort((a, b) => a.clave.localeCompare(b.clave)).map((g) => {
            acum += metrica === "valor" ? g.valor : g.boletos
            return { ...g, acumulado: acum }
        })
    }, [filtradas, agrupar, metrica])

    const porLocalidad = useMemo(() => {
        const mapa = new Map()
        filtradas.forEach((f) => mapa.set(f.localidad, (mapa.get(f.localidad) || 0) + (metrica === "valor" ? Number(f.valor) || 0 : Number(f.boletos) || 0)))
        return Array.from(mapa.entries()).sort((a, b) => b[1] - a[1])
    }, [filtradas, metrica])

    const totalBoletos = filtradas.reduce((a, f) => a + (Number(f.boletos) || 0), 0)
    const totalValor = filtradas.reduce((a, f) => a + (Number(f.valor) || 0), 0)
    const mejor = serie.reduce((m, g) => (!m || g.boletos > m.boletos ? g : m), null)
    const promedio = serie.length ? totalBoletos / serie.length : 0

    const tabla = useMemo(() => {
        const copia = [...serie]
        const f = orden.dir === "asc" ? 1 : -1
        copia.sort((a, b) => (orden.col === "clave" ? a.clave.localeCompare(b.clave) : (a[orden.col] - b[orden.col])) * f)
        return copia
    }, [serie, orden])
    const ordenar = (col, dir) => setOrden({ col, dir })
    const alternar = (col) => setOrden((o) => (o.col === col ? { col, dir: o.dir === "asc" ? "desc" : "asc" } : { col, dir: "desc" }))

    const unidad = metrica === "valor" ? "Valor $" : "Boletos"
    const datosFecha = [
        ["Fecha", unidad, { role: "annotation" }, ...(acumulado ? ["Acumulado"] : [])],
        ...serie.map((g) => {
            const v = metrica === "valor" ? +g.valor.toFixed(2) : g.boletos
            return [etiquetaGrupo(g.clave, agrupar), v, metrica === "valor" ? `$${v}` : `${v}`, ...(acumulado ? [+g.acumulado.toFixed(2)] : [])]
        }),
    ]
    const datosPastel = [["Localidad", unidad], ...porLocalidad]
    const datosBarras = [["Localidad", unidad, { role: "annotation" }, { role: "style" }], ...porLocalidad.map(([l, v], i) => [l, v, metrica === "valor" ? `$${v.toFixed(2)}` : `${v}`, COLORES[i % COLORES.length]])]

    const guardarImagen = (clave) => ({ chartWrapper }) => {
        try { imagenes.current[clave] = chartWrapper.getChart().getImageURI() } catch (_e) { /* sin imagen */ }
    }

    const atajo = (dias) => {
        const fin = rango.max || moment().format("YYYY-MM-DD")
        setHasta(fin)
        setDesde(dias ? moment(fin).subtract(dias - 1, "days").format("YYYY-MM-DD") : "")
    }

    const descargarPDF = async () => {
        setGenerando(true)
        try {
            const doc = new jsPDF("p", "mm", "a4")
            const ancho = doc.internal.pageSize.getWidth()
            const alto = doc.internal.pageSize.getHeight()
            const izq = 12
            const der = ancho - 12
            let y = 14
            doc.setFont("helvetica", "bold"); doc.setFontSize(16)
            doc.text("Estadisticas del evento", izq, y)
            doc.setFont("helvetica", "normal"); doc.setFontSize(10)
            y += 7; doc.text(`Evento: ${nombreEvento}`, izq, y)
            y += 5; doc.text(`Codigo: ${codigoEvento}   -   Generado: ${moment().format("YYYY-MM-DD HH:mm")}`, izq, y)
            y += 5; doc.text(`Periodo: ${desde || rango.min || "inicio"} a ${hasta || rango.max || "hoy"}   -   Localidad: ${localidad || "todas"}   -   Agrupado por: ${agrupar}`, izq, y)
            y += 8
            doc.setDrawColor(200, 200, 200); doc.line(izq, y, der, y); y += 7

            // Resumen
            doc.setFont("helvetica", "bold"); doc.setFontSize(11)
            doc.text(`Boletos vendidos: ${totalBoletos}`, izq, y)
            doc.text(`Valor de los boletos: ${dinero(totalValor)}`, 75, y)
            y += 6
            doc.setFont("helvetica", "normal"); doc.setFontSize(10)
            doc.text(`Mejor ${agrupar === "dia" ? "dia" : agrupar}: ${mejor ? `${etiquetaGrupo(mejor.clave, agrupar)} (${mejor.boletos} boletos)` : "-"}   -   Promedio por ${agrupar === "dia" ? "dia" : agrupar}: ${promedio.toFixed(1)}`, izq, y)
            y += 8

            const ponerImagen = async (clave, titulo) => {
                const uri = imagenes.current[clave]
                if (!uri) return
                const dim = await new Promise((resolve) => { const im = new Image(); im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => resolve(null); im.src = uri })
                if (!dim) return
                const w = der - izq
                const h = Math.min((w * dim.h) / dim.w, 70)
                if (y + h + 10 > alto - 12) { doc.addPage(); y = 14 }
                doc.setFont("helvetica", "bold"); doc.setFontSize(10)
                doc.text(titulo, izq, y)
                y += 3
                doc.addImage(uri, "PNG", izq, y, (h * dim.w) / dim.h, h)
                y += h + 6
            }
            await ponerImagen("fecha", `Ventas por fecha (${unidad.toLowerCase()})`)
            await ponerImagen("pastel", `${unidad} por localidad`)
            await ponerImagen("barras", `${unidad} por localidad (barras)`)

            // Tabla por fecha
            if (y + 20 > alto - 12) { doc.addPage(); y = 14 }
            doc.setFont("helvetica", "bold"); doc.setFontSize(10)
            doc.text("Detalle por fecha", izq, y); y += 4
            const cabecera = () => {
                doc.setFillColor(44, 62, 80); doc.setTextColor(255, 255, 255)
                doc.rect(izq, y, der - izq, 6.5, "F")
                doc.setFontSize(9)
                doc.text("Fecha", izq + 2, y + 4.5); doc.text("Boletos", 80, y + 4.5); doc.text("Compras", 110, y + 4.5); doc.text("Valor", 150, y + 4.5); doc.text("Acumulado", 175, y + 4.5)
                doc.setTextColor(0, 0, 0); y += 6.5
            }
            cabecera()
            doc.setFont("helvetica", "normal")
            const cronologica = [...serie]
            cronologica.forEach((g, i) => {
                if (y > alto - 16) { doc.addPage(); y = 14; cabecera(); doc.setFont("helvetica", "normal") }
                if (i % 2 === 0) { doc.setFillColor(246, 247, 251); doc.rect(izq, y, der - izq, 6, "F") }
                doc.setFontSize(9)
                doc.text(agrupar === "dia" ? moment(g.clave).format("DD/MM/YYYY") : etiquetaGrupo(g.clave, agrupar), izq + 2, y + 4.3)
                doc.text(String(g.boletos), 80, y + 4.3); doc.text(String(g.compras), 110, y + 4.3)
                doc.text(dinero(g.valor), 150, y + 4.3); doc.text(metrica === "valor" ? dinero(g.acumulado) : String(g.acumulado), 175, y + 4.3)
                y += 6
            })
            doc.save(`Estadisticas_${String(nombreEvento).replace(/\s+/g, "_")}.pdf`)
        } finally {
            setGenerando(false)
        }
    }

    const sinDatos = !cargando && !filtradas.length
    const comun = { width: "100%", height: "320px" }

    return (
        <Modal show onHide={onClose} size="xl" centered scrollable>
            <Modal.Header closeButton closeVariant="white" style={{ background: "linear-gradient(135deg, #1a1e52, #2e3192)", color: "#fff", borderBottom: "none", padding: "14px 20px" }}>
                <Modal.Title style={{ color: "#fff", fontSize: "1.15rem", fontWeight: 800, lineHeight: 1.3 }}>
                    Estadísticas · {nombreEvento}
                </Modal.Title>
            </Modal.Header>
            <Modal.Body style={{ background: "#f4f6fb" }}>
                {cargando ? <CargandoLogo texto="Cargando estadísticas" /> : (
                    <>
                        {error && <div className="alert alert-warning">{error}</div>}

                        <div className="card mb-3"><div className="card-body">
                            <div className="row g-2 align-items-end">
                                <div className="col-6 col-md-2"><label className="form-label mb-1 small">Desde</label><input type="date" className="form-control form-control-sm" value={desde} min={rango.min} max={hasta || rango.max} onChange={(e) => setDesde(e.target.value)} /></div>
                                <div className="col-6 col-md-2"><label className="form-label mb-1 small">Hasta</label><input type="date" className="form-control form-control-sm" value={hasta} min={desde || rango.min} max={rango.max} onChange={(e) => setHasta(e.target.value)} /></div>
                                <div className="col-6 col-md-3"><label className="form-label mb-1 small">Localidad</label>
                                    <select className="form-select form-select-sm" value={localidad} onChange={(e) => setLocalidad(e.target.value)}>
                                        <option value="">Todas</option>
                                        {localidades.map((l) => <option key={l} value={l}>{l}</option>)}
                                    </select></div>
                                <div className="col-6 col-md-2"><label className="form-label mb-1 small">Agrupar</label>
                                    <select className="form-select form-select-sm" value={agrupar} onChange={(e) => setAgrupar(e.target.value)}>
                                        <option value="dia">Por día</option><option value="semana">Por semana</option><option value="mes">Por mes</option>
                                    </select></div>
                                <div className="col-6 col-md-2"><label className="form-label mb-1 small">Medir</label>
                                    <select className="form-select form-select-sm" value={metrica} onChange={(e) => setMetrica(e.target.value)}>
                                        <option value="boletos">Boletos</option><option value="valor">Valor $</option>
                                    </select></div>
                                
                            </div>
                            <div className="d-flex flex-wrap gap-2 mt-2">
                                <button type="button" className="btn btn-sm btn-light border" onClick={() => atajo(7)}>Últimos 7 días</button>
                                <button type="button" className="btn btn-sm btn-light border" onClick={() => atajo(30)}>Últimos 30 días</button>
                                <button type="button" className="btn btn-sm btn-light border" onClick={() => atajo(0)}>Todo</button>
                                <button type="button" className={`btn btn-sm ${acumulado ? "btn-warning" : "btn-light border"}`} onClick={() => setAcumulado((v) => !v)} title="Mostrar u ocultar la línea de ventas acumuladas">{acumulado ? "✓ " : ""}Línea acumulada</button>
                                {(desde || hasta || localidad) && <button type="button" className="btn btn-sm btn-light border text-danger" onClick={() => { setDesde(""); setHasta(""); setLocalidad("") }}>Quitar filtros</button>}
                                <div className="ms-auto">
                                    <button type="button" className="btn btn-sm btn-primary" onClick={descargarPDF} disabled={generando || sinDatos}>
                                        <i className="fa fa-file-pdf"></i> {generando ? "Generando PDF…" : "Descargar PDF"}
                                    </button>
                                </div>
                            </div>
                        </div></div>

                        <div className="row g-3 mb-3">
                            {[["Boletos vendidos", totalBoletos], ["Valor de los boletos", dinero(totalValor)], [`Mejor ${agrupar === "dia" ? "día" : agrupar}`, mejor ? `${etiquetaGrupo(mejor.clave, agrupar)} · ${mejor.boletos}` : "—"], [`Promedio por ${agrupar === "dia" ? "día" : agrupar}`, promedio.toFixed(1)]].map(([t, v]) => (
                                <div className="col-6 col-md-3" key={t}><div className="card h-100"><div className="card-body py-2"><div className="small text-muted">{t}</div><div className="fs-5 fw-bold" style={{ color: "#1a1e52" }}>{v}</div></div></div></div>
                            ))}
                        </div>

                        {sinDatos ? <div className="alert alert-info">No hay ventas en ese periodo o localidad.</div> : (
                            <>
                                <div className="card mb-3"><div className="card-body">
                                    <h6 className="mb-2">Ventas por fecha</h6>
                                    <Chart chartType="ComboChart" {...comun} data={datosFecha}
                                        chartEvents={[{ eventName: "ready", callback: guardarImagen("fecha") }]}
                                        options={{ legend: { position: "bottom" }, colors: ["#2e3192", "#f98017"], seriesType: "bars", series: { 1: { type: "line", targetAxisIndex: 1, pointSize: 4 } }, bar: { groupWidth: "65%" }, vAxes: { 0: { title: unidad, minValue: 0 }, 1: { title: "Acumulado", minValue: 0 } }, hAxis: { slantedText: serie.length > 14 }, annotations: { textStyle: { fontSize: 10 } }, chartArea: { width: "82%" } }} />
                                </div></div>

                                <div className="row g-3 mb-3">
                                    <div className="col-12 col-lg-6"><div className="card h-100"><div className="card-body">
                                        <h6 className="mb-2">{unidad} por localidad</h6>
                                        <Chart chartType="PieChart" {...comun} data={datosPastel}
                                            chartEvents={[{ eventName: "ready", callback: guardarImagen("pastel") }]}
                                            options={{ pieHole: 0.4, colors: COLORES, legend: { position: "right" }, chartArea: { width: "92%", height: "85%" } }} />
                                    </div></div></div>
                                    <div className="col-12 col-lg-6"><div className="card h-100"><div className="card-body">
                                        <h6 className="mb-2">{unidad} por localidad (barras)</h6>
                                        <Chart chartType="ColumnChart" {...comun} data={datosBarras}
                                            chartEvents={[{ eventName: "ready", callback: guardarImagen("barras") }]}
                                            options={{ legend: { position: "none" }, bar: { groupWidth: "70%" }, annotations: { textStyle: { fontSize: 11, bold: true } }, vAxis: { minValue: 0 } }} />
                                    </div></div></div>
                                </div>

                                <div className="card"><div className="card-body">
                                    <div className="d-flex align-items-center justify-content-between flex-wrap mb-2">
                                        <h6 className="mb-0">Detalle por fecha</h6>
                                        <div className="btn-group btn-group-sm">
                                            <button type="button" className={`btn btn-light border ${orden.col === "clave" && orden.dir === "desc" ? "active" : ""}`} onClick={() => ordenar("clave", "desc")}>▼ Más recientes</button>
                                            <button type="button" className={`btn btn-light border ${orden.col === "clave" && orden.dir === "asc" ? "active" : ""}`} onClick={() => ordenar("clave", "asc")}>▲ Más antiguas</button>
                                            <button type="button" className={`btn btn-light border ${orden.col === "boletos" && orden.dir === "desc" ? "active" : ""}`} onClick={() => ordenar("boletos", "desc")}>▼ Más vendidas</button>
                                        </div>
                                    </div>
                                    <div className="table-responsive" style={{ maxHeight: 320 }}>
                                        <table className="table table-sm table-striped mb-0">
                                            <thead style={{ position: "sticky", top: 0 }}>
                                                <tr>
                                                    <th>Fecha <Flechas titulo="fecha" activa={orden.col === "clave"} dir={orden.dir} onClick={() => alternar("clave")} /></th>
                                                    <th className="text-end">Boletos <Flechas titulo="boletos" activa={orden.col === "boletos"} dir={orden.dir} onClick={() => alternar("boletos")} /></th>
                                                    <th className="text-end">Compras <Flechas titulo="compras" activa={orden.col === "compras"} dir={orden.dir} onClick={() => alternar("compras")} /></th>
                                                    <th className="text-end">Valor <Flechas titulo="valor" activa={orden.col === "valor"} dir={orden.dir} onClick={() => alternar("valor")} /></th>
                                                    <th className="text-end">Acumulado</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {tabla.map((g) => (
                                                    <tr key={g.clave}>
                                                        <td>{agrupar === "dia" ? moment(g.clave).format("ddd DD/MM/YYYY") : etiquetaGrupo(g.clave, agrupar)}</td>
                                                        <td className="text-end">{g.boletos}</td>
                                                        <td className="text-end">{g.compras}</td>
                                                        <td className="text-end">{dinero(g.valor)}</td>
                                                        <td className="text-end">{metrica === "valor" ? dinero(g.acumulado) : g.acumulado}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <div className="small text-muted mt-2">Son compras pagadas (sin cortesías ni devueltas). El valor es el precio de las entradas, sin comisiones ni IVA.</div>
                                </div></div>
                            </>
                        )}
                    </>
                )}
            </Modal.Body>
        </Modal>
    )
}
