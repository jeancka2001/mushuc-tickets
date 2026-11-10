import { useEffect, useMemo, useRef, useState } from "react";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel,
    MenuItem, Paper, Radio, RadioGroup, TextField, Tooltip, Typography,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { AsientosImpresion, ElegirCorrelativo, mensajeErrorApi } from "utils/ImpresionBoletosQuery";
import { datosBoleto, precioTexto } from "../diseno";
import BoletoRender from "../BoletoRender";
import { calcularPrecio } from "../precios";
import PanelPrecio, { useConfigPrecio } from "./PanelPrecio";
import {
    agrupar, asientosDelRango, entraEnBloque, filasDe, mesasDe, nombreMesa, resumenCorrelativo, resumirSeleccion, seleccionable,
    tipoDeAsientos, tramos,
} from "./seleccion";

// Elegir los asientos de una localidad a imprimir:
// - en el mapa: clic en sillas/entradas, Shift+clic para un tramo, clic en la mesa o en el nombre de la fila
//   para elegirla completa;
// - escribiendo un rango: de la mesa X a la Y (todas o algunas sillas), de la fila X a la Y (sillas tal a
//   tal) o del N° X al Y en las no numeradas; o "siguientes N libres".

import { codigoDeMuestra } from "../Editor/codigoMuestra"
export { agrupar }

// Falta imprimirlo bien: libre sin imprimir, o que salio mal (asi "siguientes libres" no deja numeros saltados)
export const pendienteDeImprimir = (a) => (a.clase === "disponible" && !a.impresion) || a.impresion?.estado === "Fallida"

export const COLORES = {
    disponible: { fondo: "#ffffff", borde: "#9e9e9e", texto: "#222", nombre: "Libre" },
    vendido: { fondo: "#bbdefb", borde: "#1976d2", texto: "#0d47a1", nombre: "Vendido (se imprime copia)" },
    por_pagar: { fondo: "#ffecb3", borde: "#ffa000", texto: "#8d5300", nombre: "En compra por pagar (se imprime copia)" },
    ocupado: { fondo: "#cfd8dc", borde: "#607d8b", texto: "#263238", nombre: "Ocupado / asignado a mano" },
    en_proceso: { fondo: "#eeeeee", borde: "#e0e0e0", texto: "#aaa", nombre: "En un carrito, sin compra aún (no se imprime)" },
    impreso: { fondo: "#c8e6c9", borde: "#2e7d32", texto: "#1b5e20", nombre: "Impreso" },
    reservada: { fondo: "#e1bee7", borde: "#7b1fa2", texto: "#4a148c", nombre: "Impreso reservado" },
    fallida: { fondo: "#ffe0b2", borde: "#ef6c00", texto: "#e65100", nombre: "Impresión fallida" },
}

export const estadoVisual = (a) => {
    if (a.impresion) {
        if (a.impresion.estado === "Fallida") return "fallida"
        return a.impresion.tipo === "reservada" ? "reservada" : "impreso"
    }
    return a.clase
}

const FILTROS = [
    { valor: "todos", texto: "Todos" },
    { valor: "sin_imprimir", texto: "Sin imprimir" },
    { valor: "impresos", texto: "Impresos" },
    { valor: "reservados", texto: "Reservados" },
    { valor: "fallidos", texto: "Fallidos" },
]
const pasaFiltro = (a, filtro) => {
    const e = estadoVisual(a)
    if (filtro === "sin_imprimir") return !a.impresion
    if (filtro === "impresos") return !!a.impresion
    if (filtro === "reservados") return e === "reservada"
    if (filtro === "fallidos") return e === "fallida"
    return true
}

// Reservada y cortesia: solo el nombre (el texto del cuadro es "RESERVADO" / "CORTESÍA")
const OPCIONES_INICIALES = { tipo: "normal", nombre: "", qrNumerico: false, qrDigitos: 6, usarFisicos: false, seccionFisica: "" }
const PX_POR_MM = 96 / 25.4
const RANGO_INICIAL = { desde: "", hasta: "", sillaDesde: "", sillaHasta: "", siguientes: "" }

const detalleAsiento = (a, c) => [
    c.nombre, a.cedula ? `Titular: ${a.cedula}` : null,
    a.descuento ? `Vendido con descuento ${a.descuento.nombre} (${a.descuento.porcentaje}%)` : null,
    a.compra && a.clase === "por_pagar" ? `Compra #${a.compra.id} pendiente${a.compra.forma_pago ? ` (${a.compra.forma_pago})` : ""}` : null,
    a.impresion ? `Impreso ${a.impresion.veces_impreso} vez/veces${a.impresion.nombre ? ` · ${a.impresion.nombre}` : ""}` : null,
    a.codigo ? `QR ${a.codigo}` : null,
].filter(Boolean).join(" · ")

// Una silla / entrada del mapa
function Silla({ a, elegido, onClick, redonda, style }) {
    const c = COLORES[estadoVisual(a)] || COLORES.disponible
    return (
        <Tooltip title={detalleAsiento(a, c)} disableInteractive>
            <Box
                onClick={onClick}
                data-silla={a.numero}
                sx={{
                    minWidth: redonda ? 24 : 34, width: redonda ? 24 : undefined, height: redonda ? 24 : 28, px: redonda ? 0 : 0.5,
                    borderRadius: redonda ? "50%" : 1, fontSize: redonda ? 10 : 12, fontWeight: 700,
                    display: "flex", alignItems: "center", justifyContent: "center", userSelect: "none", position: "relative",
                    cursor: seleccionable(a) ? "pointer" : "not-allowed",
                    background: elegido ? "#1976d2" : c.fondo, color: elegido ? "#fff" : c.texto,
                    border: `${elegido ? 2 : 1}px solid ${elegido ? "#0d47a1" : c.borde}`,
                    ...style,
                }}
            >
                {a.numero || "?"}
                {a.descuento ? <Box component="span" sx={{ position: "absolute", top: -4, right: -4, width: 8, height: 8, borderRadius: "50%", background: "#d32f2f", border: "1px solid #fff" }} /> : null}
            </Box>
        </Tooltip>
    )
}

// Mesa redonda con sus sillas alrededor
function Mesa({ grupo, seleccion, onSilla, onMesa }) {
    const n = grupo.asientos.length
    const radio = Math.max(40, n * 4.6)
    const lado = radio * 2 + 30
    const elegidas = grupo.asientos.filter((a) => seleccion.has(a.id)).length
    return (
        <Box sx={{ position: "relative", width: lado, height: lado, flex: "none" }}>
            <Box
                onClick={() => onMesa(grupo)}
                sx={{
                    position: "absolute", left: "50%", top: "50%", width: radio * 1.15, height: radio * 1.15, transform: "translate(-50%,-50%)",
                    borderRadius: "50%", background: elegidas === n ? "#1976d2" : elegidas ? "#90caf9" : "#f5f5f5",
                    color: elegidas === n ? "#fff" : "#333", border: "1px solid #bdbdbd", cursor: "pointer",
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", userSelect: "none",
                }}
            >
                <Typography variant="caption" fontWeight={700} lineHeight={1.1}>{nombreMesa(grupo.mesa)}</Typography>
                <Typography variant="caption" lineHeight={1.1} sx={{ fontSize: 10 }}>{elegidas}/{n}</Typography>
            </Box>
            {grupo.asientos.map((a, i) => {
                const angulo = (2 * Math.PI * i) / n - Math.PI / 2
                return (
                    <Silla key={a.id} a={a} redonda elegido={seleccion.has(a.id)} onClick={(evt) => onSilla(evt, a)}
                        style={{ position: "absolute", left: lado / 2 + radio * Math.cos(angulo) - 12, top: lado / 2 + radio * Math.sin(angulo) - 12 }} />
                )
            })}
        </Box>
    )
}

// Boletos vendidos con descuento: se pregunta si el papel lleva el precio con descuento o completo
function AvisoDescuento({ asientos, onElegir, onCerrar }) {
    if (!asientos) return null
    const grupos = {}
    for (const a of asientos) {
        const k = `${a.descuento.nombre} (${a.descuento.porcentaje}%${a.descuento.aplica_sobre === "base" ? " sobre el precio base" : ""})`
        grupos[k] = (grupos[k] || 0) + 1
    }
    return (
        <Dialog open onClose={onCerrar} maxWidth="xs" fullWidth>
            <DialogTitle>Hay boletos con descuento</DialogTitle>
            <DialogContent>
                <Typography variant="body2" mb={1}>
                    {asientos.length} de los boletos elegidos se vendieron con descuento:
                </Typography>
                {Object.entries(grupos).map(([k, n]) => <Typography key={k} variant="body2">• {k}: {n} boleto(s)</Typography>)}
                <Typography variant="body2" mt={1.5}>¿Qué precio va impreso en esos boletos?</Typography>
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="outlined" onClick={() => onElegir(false)}>Precio completo</Button>
                <Button variant="contained" onClick={() => onElegir(true)}>Con el descuento</Button>
            </DialogActions>
        </Dialog>
    )
}

// Progreso de impresion de la localidad: cuantas entradas ya estan impresas del total
export function BarraImpresion({ impresas, fallidas = 0, total, detalle }) {
    const pct = (n) => (total ? Math.min(100, (n * 100) / total) : 0)
    return (
        <Box>
            <Box display="flex" justifyContent="space-between" alignItems="baseline" flexWrap="wrap" gap={1} mb={0.5}>
                <Typography variant="body2">
                    Impresión: <b>{impresas}</b> de <b>{total}</b> entradas impresas ({Math.round(pct(impresas))}%)
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    Faltan por imprimir: <b>{Math.max(0, total - impresas)}</b>{fallidas ? ` · ${fallidas} salieron mal (por reimprimir)` : ""}
                </Typography>
            </Box>
            <Box display="flex" sx={{ height: 22, borderRadius: 1, overflow: "hidden", background: "#eceff1", border: "1px solid #cfd8dc" }}>
                <Box sx={{ width: `${pct(impresas)}%`, background: "#43a047", transition: "width .4s" }} />
                {fallidas ? <Box sx={{ width: `${pct(fallidas)}%`, background: "#fb8c00" }} /> : null}
            </Box>
            {detalle ? <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>{detalle}</Typography> : null}
        </Box>
    )
}

// No numeradas: en vez de dibujar miles de entradas, la barra de impresion y como estan las demas
function ProgresoCorrelativo({ resumen, elegidos }) {
    if (!resumen) return null
    const impresas = resumen.impresos + resumen.reservadas + resumen.cortesias
    const venta = [
        { clave: "vendidos", n: resumen.vendidos, color: COLORES.vendido, texto: "Vendidas en línea" },
        { clave: "por_pagar", n: resumen.por_pagar || 0, color: COLORES.por_pagar, texto: "En compras por pagar" },
        { clave: "en_proceso", n: resumen.en_proceso, color: COLORES.en_proceso, texto: "En un carrito" },
        { clave: "ocupados", n: resumen.ocupados, color: COLORES.ocupado, texto: "Apartadas (impresas / a mano)" },
        { clave: "libres", n: resumen.libres, color: COLORES.disponible, texto: "Libres" },
    ]
    const pct = (n) => (resumen.total ? (n * 100) / resumen.total : 0)
    return (
        <Box>
            <BarraImpresion impresas={impresas} fallidas={resumen.fallidas} total={resumen.total}
                detalle={`Normales ${resumen.impresos} · Reservadas ${resumen.reservadas} · Cortesías ${resumen.cortesias} · Entradas del N° ${resumen.minimo ?? "—"} al ${resumen.maximo ?? "—"}`} />
            <Typography variant="caption" color="text.secondary" display="block" mt={2} mb={0.5}>Estado de las entradas</Typography>
            <Box display="flex" sx={{ height: 12, borderRadius: 1, overflow: "hidden", border: "1px solid #bdbdbd" }}>
                {venta.filter((x) => x.n > 0).map((x) => (
                    <Tooltip key={x.clave} title={`${x.texto}: ${x.n}`}>
                        <Box sx={{ width: `${pct(x.n)}%`, minWidth: 3, background: x.color.fondo, borderRight: "1px solid #fff" }} />
                    </Tooltip>
                ))}
            </Box>
            <Box display="flex" gap={1.5} flexWrap="wrap" mt={0.75}>
                {venta.map((x) => (
                    <Box key={x.clave} display="flex" alignItems="center" gap={0.5}>
                        <Box sx={{ width: 12, height: 12, borderRadius: 0.5, background: x.color.fondo, border: `1px solid ${x.color.borde}` }} />
                        <Typography variant="caption">{x.texto}: <b>{x.n}</b></Typography>
                    </Box>
                ))}
            </Box>
            {elegidos.length ? (
                <Typography variant="body2" mt={1.5}>Elegidas para imprimir: <b>{elegidos.length}</b> (N° {tramos(elegidos.map((a) => a.numero))})</Typography>
            ) : null}
        </Box>
    )
}

// Asi sale el boleto con lo elegido (primer boleto, tipo y precio actuales). Clic para verlo en grande.
function VistaPrevia({ diseno, datos }) {
    const [grande, setGrande] = useState(false)
    if (!diseno) return null
    const ancho = (px) => Math.min(1, px / (diseno.ancho * PX_POR_MM))
    const boleto = (escala) => (
        <Box sx={{ width: diseno.ancho * PX_POR_MM * escala, height: diseno.alto * PX_POR_MM * escala, overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,.3)", background: "#fff" }}>
            <Box sx={{ transform: `scale(${escala})`, transformOrigin: "0 0" }}>
                <BoletoRender diseno={diseno} datos={datos} />
            </Box>
        </Box>
    )
    return (
        <Box mt={2}>
            <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>Así sale el boleto (clic para verlo en grande):</Typography>
            <Box onClick={() => setGrande(true)} sx={{ cursor: "zoom-in", display: "inline-block" }}>{boleto(ancho(300))}</Box>
            <Dialog open={grande} onClose={() => setGrande(false)} maxWidth="lg">
                <DialogTitle>Así sale el boleto</DialogTitle>
                <DialogContent sx={{ background: "#e9ecef", p: 3 }}>{boleto(Math.min(2, 900 / (diseno.ancho * PX_POR_MM)))}</DialogContent>
                <DialogActions><Button onClick={() => setGrande(false)}>Cerrar</Button></DialogActions>
            </Dialog>
        </Box>
    )
}

export default function SelectorAsientos({ codigoEvento, evento, diseno, localidades, metodos = [], descuentos = [], fisicos = [], recarga, preseleccion, onImprimir, onReimprimirUltima, imprimiendo, notificar }) {
    const [idLocalidad, setIdLocalidad] = useState("")
    const [asientos, setAsientos] = useState([])
    const [cargando, setCargando] = useState(false)
    const [error, setError] = useState(null)
    const [seleccion, setSeleccion] = useState(() => new Set())
    const [filtro, setFiltro] = useState("todos")
    const [rango, setRango] = useState(RANGO_INICIAL)
    const [incluir, setIncluir] = useState({ incluirVendidos: false, incluirImpresos: false })
    const [opciones, setOpciones] = useState(OPCIONES_INICIALES)
    const [configPrecio, cambiarPrecio] = useConfigPrecio(codigoEvento)
    const [avisoDescuento, setAvisoDescuento] = useState(null)
    const [resumenCorr, setResumenCorr] = useState(null)
    const [especificos, setEspecificos] = useState(false)
    const ultimo = useRef(null)
    const preseleccionAplicada = useRef(null)
    // No numeradas con el servidor anterior (manda todas las entradas): se guardan aqui, sin dibujarlas
    const todasCorr = useRef(null)

    useEffect(() => {
        if (preseleccion?.id_localidades) setIdLocalidad(String(preseleccion.id_localidades))
        else if (!idLocalidad && localidades.length) setIdLocalidad(String(localidades[0].id_localidades))
    }, [localidades, preseleccion])

    useEffect(() => {
        if (!idLocalidad) return
        let vigente = true
        setCargando(true)
        AsientosImpresion(codigoEvento, idLocalidad)
            .then(async (r) => {
                if (!vigente) return
                const datos = Array.isArray(r?.data) ? r.data : []
                const loc = localidades.find((l) => String(l.id_localidades) === String(idLocalidad))
                // No numerada (correlativa): NUNCA se dibujan sus entradas, solo la barra. Normalmente el servidor
                // manda solo el resumen; si manda todas (version anterior) se calcula aqui y se guardan aparte.
                const correlativa = !!r?.resumen || loc?.tipo === "correlativo" || (datos.length > 0 && tipoDeAsientos(datos) === "correlativo")
                todasCorr.current = correlativa && !r?.resumen ? datos : null
                setResumenCorr(correlativa ? r?.resumen || resumenCorrelativo(datos) : null)
                setAsientos(correlativa ? [] : datos)
                setError(r?.success ? null : r?.message || "No se pudieron cargar los asientos")
                // Al llegar desde "Agregar entradas" se dejan elegidas las nuevas
                if (preseleccion && preseleccionAplicada.current !== preseleccion && String(preseleccion.id_localidades) === String(idLocalidad)) {
                    preseleccionAplicada.current = preseleccion
                    if (correlativa && (preseleccion.ids || []).length) {
                        const ids = new Set(preseleccion.ids)
                        const e = todasCorr.current ? { data: todasCorr.current.filter((a) => ids.has(a.id)) } : await ElegirCorrelativo(codigoEvento, idLocalidad, { ids: preseleccion.ids })
                        if (!vigente) return
                        setAsientos(e?.data || [])
                    }
                    setSeleccion(new Set(preseleccion.ids || []))
                } else {
                    setSeleccion(new Set())
                }
            })
            .catch((err) => vigente && setError(mensajeErrorApi(err, "No se pudieron cargar los asientos")))
            .finally(() => vigente && setCargando(false))
        return () => { vigente = false }
    }, [codigoEvento, idLocalidad, recarga, preseleccion])

    useEffect(() => { setRango(RANGO_INICIAL) }, [idLocalidad])

    const localidad = localidades.find((l) => String(l.id_localidades) === String(idLocalidad))
    const esCorrelativo = !!resumenCorr || localidad?.tipo === "correlativo"
    const tipo = useMemo(() => (esCorrelativo ? "correlativo" : tipoDeAsientos(asientos)), [asientos, esCorrelativo])
    const visibles = useMemo(() => asientos.filter((a) => pasaFiltro(a, filtro)), [asientos, filtro])
    const grupos = useMemo(() => agrupar(visibles), [visibles])
    const orden = useMemo(() => grupos.flatMap((g) => g.asientos), [grupos])
    const filas = useMemo(() => filasDe(asientos), [asientos])
    const mesas = useMemo(() => mesasDe(asientos), [asientos])

    const cambiar = (ids, poner) => setSeleccion((s) => {
        const n = new Set(s)
        ids.forEach((id) => (poner ? n.add(id) : n.delete(id)))
        return n
    })

    const clicSilla = (evt, a) => {
        if (!seleccionable(a)) return
        if (evt.shiftKey && ultimo.current !== null) {
            const i = orden.findIndex((x) => x.id === ultimo.current)
            const j = orden.findIndex((x) => x.id === a.id)
            if (i >= 0 && j >= 0) {
                const [d, h] = i < j ? [i, j] : [j, i]
                cambiar(orden.slice(d, h + 1).filter((x) => x.id === a.id || entraEnBloque(x, incluir)).map((x) => x.id), true)
                ultimo.current = a.id
                return
            }
        }
        ultimo.current = a.id
        cambiar([a.id], !seleccion.has(a.id))
    }

    // Mesa o fila completa: elige las que entran en bloque; si ya estaban todas, las quita
    const clicGrupo = (g) => {
        const ids = g.asientos.filter((a) => entraEnBloque(a, incluir)).map((a) => a.id)
        const yaEstaban = g.asientos.filter((a) => seleccion.has(a.id)).map((a) => a.id)
        if (!ids.length && yaEstaban.length) { cambiar(yaEstaban, false); return }
        if (!ids.length) { notificar("No hay asientos libres sin imprimir aquí (revisa las opciones de incluir)", "warning"); return }
        const todas = ids.every((id) => seleccion.has(id))
        cambiar(todas ? yaEstaban : ids, !todas)
    }

    // No numeradas: el servidor elige (no se tienen todas las entradas en la pagina) y se suman a lo elegido
    const elegirCorrelativoLocal = (filtro) => {
        const todas = agrupar(todasCorr.current).flatMap((g) => g.asientos).filter((a) => !seleccion.has(a.id))
        const lista = filtro.siguientes
            ? todas.filter(pendienteDeImprimir).slice(0, filtro.siguientes)
            : asientosDelRango(todas, "correlativo", { ...incluir, desde: filtro.desde, hasta: filtro.hasta ?? "" })
        return { data: lista.slice(0, 500), recortado: lista.length > 500 }
    }
    const traerCorrelativo = async (filtro) => {
        try {
            const r = todasCorr.current
                ? elegirCorrelativoLocal(filtro)
                : await ElegirCorrelativo(codigoEvento, idLocalidad, { ...incluir, ...filtro, excluir: [...seleccion] })
            const lista = r?.data || []
            if (!lista.length) { notificar("No hay entradas que entren ahí (revisa las opciones de incluir)", "warning"); return }
            setAsientos((prev) => {
                const ids = new Set(prev.map((a) => a.id))
                return [...prev, ...lista.filter((a) => !ids.has(a.id))]
            })
            cambiar(lista.map((a) => a.id), true)
            notificar(`Agregadas ${lista.length} entrada(s)${r.recortado ? " (máximo 500 por impresión)" : ""}`, r.recortado ? "warning" : "info")
        } catch (err) {
            notificar(mensajeErrorApi(err, "No se pudieron elegir las entradas"), "error")
        }
    }

    const aplicarRango = (poner) => {
        if (esCorrelativo) {
            if (poner) { traerCorrelativo({ desde: Number(rango.desde), hasta: rango.hasta === "" ? undefined : Number(rango.hasta) }); return }
            const lista = asientosDelRango(asientos, "correlativo", { ...rango, incluirVendidos: true, incluirImpresos: true }).filter((a) => seleccion.has(a.id))
            cambiar(lista.map((a) => a.id), false)
            notificar(`Quitadas ${lista.length} entrada(s)`, "info")
            return
        }
        const lista = asientosDelRango(asientos, tipo, { ...rango, ...incluir })
        if (!lista.length) { notificar("No hay asientos que entren en ese rango", "warning"); return }
        cambiar(lista.map((a) => a.id), poner)
        notificar(`${poner ? "Agregados" : "Quitados"} ${lista.length} asiento(s)`, "info")
    }

    const elegirSiguientes = () => {
        const n = parseInt(rango.siguientes, 10)
        if (!(n > 0)) return
        if (esCorrelativo) { traerCorrelativo({ siguientes: n }); return }
        const libres = agrupar(asientos).flatMap((g) => g.asientos).filter((a) => pendienteDeImprimir(a) && !seleccion.has(a.id))
        cambiar(libres.slice(0, n).map((a) => a.id), true)
        if (libres.length < n) notificar(`Solo quedan ${libres.length} libres sin imprimir`, "warning")
    }

    const elegidos = useMemo(() => asientos.filter((a) => seleccion.has(a.id)), [asientos, seleccion])
    const resumenTexto = useMemo(() => resumirSeleccion(elegidos), [elegidos])
    const resumen = {
        libres: elegidos.filter((a) => !a.impresion && a.clase === "disponible").length,
        copias: elegidos.filter((a) => !a.impresion && a.clase !== "disponible" && a.clase !== "por_pagar").length,
        porPagar: elegidos.filter((a) => !a.impresion && a.clase === "por_pagar").length,
        reimpresiones: elegidos.filter((a) => a.impresion).length,
    }
    // Codigos de boletos fisicos subidos: por defecto los de la seccion con el mismo nombre que la localidad
    const seccionDeLocalidad = fisicos.find((f) => String(f.seccion).trim().toLowerCase() === String(localidad?.localidad || "").trim().toLowerCase())
    const seccionFisicaElegida = opciones.seccionFisica || (seccionDeLocalidad ? seccionDeLocalidad.seccion : "")
    const disponiblesFisicos = (fisicos.find((f) => f.seccion === seccionFisicaElegida) || {}).disponibles || 0
    const reservada = opciones.tipo === "reservada"
    const cortesia = opciones.tipo === "cortesia"
    const metodo = metodos.find((m) => m.metodo === configPrecio.metodo) || null
    const descuentoEvento = descuentos.find((d) => String(d.id) === String(configPrecio.descuentoId)) || null

    // Precio de cada boleto: el descuento de su compra (si se eligio imprimirlo) o el del evento elegido arriba
    const preciosDe = (lista, conDescuentoCompra) => Object.fromEntries(lista.map((a) => {
        const descuento = a.descuento ? (conDescuentoCompra ? a.descuento : null) : descuentoEvento
        const p = calcularPrecio({ localidad, evento, config: configPrecio, metodo, descuento, cortesia })
        const { total, ...detalle } = p
        return [a.id, { total, detalle }]
    }))
    const valorTotal = useMemo(
        () => Object.values(preciosDe(elegidos, true)).reduce((suma, p) => suma + p.total, 0),
        [elegidos, configPrecio, metodo, descuentoEvento, cortesia, localidad, evento]
    )

    const enviar = (conDescuentoCompra) => {
        setAvisoDescuento(null)
        const datos = cortesia || reservada ? { tipo: opciones.tipo, nombre: opciones.nombre } : { tipo: "normal" }
        onImprimir(elegidos.map((a) => a.id), {
            ...datos,
            reimprimir: resumen.reimpresiones > 0,
            usar_fisicos: !!opciones.usarFisicos && resumen.libres > 0,
            seccion_fisica: opciones.usarFisicos ? (seccionFisicaElegida || undefined) : undefined,
            qr_numerico: !!opciones.qrNumerico,
            qr_digitos: Math.min(7, Math.max(4, parseInt(opciones.qrDigitos, 10) || 6)),
            precios: preciosDe(elegidos, conDescuentoCompra),
        }, { cortesiaEnPrecio: !!configPrecio.cortesiaComoTexto })
    }

    const imprimir = () => {
        if (!elegidos.length) return
        if (reservada && !opciones.nombre.trim()) { notificar("Escribe el nombre de la reserva", "warning"); return }
        if (configPrecio.tipoPrecio.startsWith("manual") && !cortesia && !(parseFloat(configPrecio.manual) >= 0)) {
            notificar("Escribe el precio en 'Precio en el boleto'", "warning")
            return
        }
        if (resumen.porPagar && !window.confirm(`${resumen.porPagar} boleto(s) están en compras en línea que todavía no se pagan. Se imprime el boleto de esa compra (mismo QR); si la compra se anula, ese papel deja de corresponder. ¿Continuar?`)) return
        const yaBien = elegidos.filter((a) => a.impresion && a.impresion.estado !== "Fallida").length
        if (yaBien && !window.confirm(`${yaBien} boleto(s) ya estaban impresos y se volverán a imprimir con el MISMO QR (solo uno podrá entrar). ¿Continuar?`)) return
        const conDescuento = elegidos.filter((a) => a.descuento)
        if (conDescuento.length && !cortesia) { setAvisoDescuento(conDescuento); return }
        enviar(false)
    }

    const primero = elegidos[0] || null
    const datosVista = useMemo(() => {
        const a = primero || { numero: "1", fila: tipo === "fila" ? "A" : null, mesa: null, codigo: codigoDeMuestra(codigoEvento) }
        const descuento = a.descuento ? a.descuento : descuentoEvento
        const { total, ...detalle } = calcularPrecio({ localidad, evento, config: configPrecio, metodo, descuento, cortesia })
        return datosBoleto(evento, {
            localidad: localidad?.localidad, fila: a.fila, silla: a.fila || a.mesa ? a.numero : "", mesa: a.mesa ? nombreMesa(a.mesa) : "",
            numero: a.numero, codigo: a.codigo || codigoDeMuestra(codigoEvento),
            reservada: reservada ? "RESERVADO" : "", nombre: reservada || cortesia ? opciones.nombre : "",
            cortesia: cortesia ? "CORTESÍA" : "", cortesiaEnPrecio: cortesia && !!configPrecio.cortesiaComoTexto,
            detalle: { ...detalle, total },
        })
    }, [primero, tipo, localidad, evento, configPrecio, metodo, descuentoEvento, cortesia, reservada, opciones.nombre])

    const campo = (clave, label, extra = {}) => (
        <TextField size="small" label={label} value={rango[clave]} onChange={(e) => setRango({ ...rango, [clave]: e.target.value })} {...extra} />
    )
    const selectorDesdeHasta = (opcionesLista, etiqueta) => (
        <>
            <TextField size="small" select label={`De la ${etiqueta}`} value={rango.desde} onChange={(e) => setRango({ ...rango, desde: e.target.value })} sx={{ minWidth: 120 }}>
                {opcionesLista.map((o) => <MenuItem key={o.valor} value={o.valor}>{o.texto}</MenuItem>)}
            </TextField>
            <TextField size="small" select label={`a la ${etiqueta}`} value={rango.hasta} onChange={(e) => setRango({ ...rango, hasta: e.target.value })} sx={{ minWidth: 120 }}>
                <MenuItem value="">(solo esa)</MenuItem>
                {opcionesLista.map((o) => <MenuItem key={o.valor} value={o.valor}>{o.texto}</MenuItem>)}
            </TextField>
        </>
    )

    return (
        <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1fr) 340px" }, alignItems: "start" }}>
            <Box minWidth={0}>
                {onReimprimirUltima ? (
                    <Alert severity="info" sx={{ mb: 2 }} action={<Button color="inherit" size="small" disabled={imprimiendo} onClick={onReimprimirUltima}>Reimprimir la última impresión</Button>}>
                        ¿Se canceló o salió mal la última impresión? Repítela con el mismo QR, sin saltar números.
                    </Alert>
                ) : null}
                <Paper variant="outlined" sx={{ p: 1.5, mb: 2, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
                    <TextField size="small" select label="Localidad a imprimir" value={idLocalidad} onChange={(e) => setIdLocalidad(e.target.value)} sx={{ minWidth: 280 }}>
                        {localidades.map((l) => (
                            <MenuItem key={l.id_localidades} value={String(l.id_localidades)}>
                                {l.localidad}{{ correlativo: " · no numerada", mesa: " · mesas", fila: " · filas" }[l.tipo] || ""} · {l.disponibles} libres de {l.total}
                            </MenuItem>
                        ))}
                    </TextField>
                    <Box display={esCorrelativo ? "none" : "flex"} gap={0.5} flexWrap="wrap">
                        {FILTROS.map((f) => (
                            <Chip key={f.valor} label={f.texto} size="small" color={filtro === f.valor ? "primary" : "default"}
                                variant={filtro === f.valor ? "filled" : "outlined"} onClick={() => setFiltro(f.valor)} />
                        ))}
                    </Box>
                    {localidad && !esCorrelativo ? (
                        <Box flexBasis="100%">
                            <BarraImpresion impresas={localidad.impresos} fallidas={localidad.fallidas} total={localidad.total}
                                detalle={`Reservadas ${localidad.reservadas} · Libres ${localidad.disponibles}`} />
                        </Box>
                    ) : null}
                </Paper>

                {/* No numeradas: barra de impresion + cuantas imprimir (sin entradas individuales) */}
                {esCorrelativo ? (
                    <>
                        <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
                            {cargando ? <Box p={3} display="flex" justifyContent="center"><CircularProgress /></Box> : <ProgresoCorrelativo resumen={resumenCorr} elegidos={elegidos} />}
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
                            <Typography variant="subtitle2" mb={1.5}>¿Cuántas entradas imprimir?</Typography>
                            <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                                {campo("siguientes", "Cantidad", { type: "number", sx: { width: 120 }, inputProps: { min: 1, max: 500 } })}
                                <Button variant="contained" startIcon={<AddIcon />} disabled={!(parseInt(rango.siguientes, 10) > 0)} onClick={elegirSiguientes}>
                                    Elegir las siguientes libres
                                </Button>
                                <Button size="small" color="inherit" disabled={!seleccion.size}
                                    onClick={() => { setSeleccion(new Set()); setAsientos([]) }}>Quitar selección</Button>
                            </Box>
                            <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                                Toma las siguientes entradas libres en orden (máximo 500 por impresión). Puedes repetirlo para sumar más.
                            </Typography>
                            <Button size="small" sx={{ mt: 1 }} onClick={() => setEspecificos(!especificos)}>
                                {especificos ? "Ocultar números específicos" : "Elegir números específicos (del N° al N°)"}
                            </Button>
                            {especificos ? (
                                <Box mt={1} display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                                    {campo("desde", "Del N°", { type: "number", sx: { width: 110 } })}
                                    {campo("hasta", "al N°", { type: "number", sx: { width: 110 } })}
                                    <Button size="small" variant="outlined" startIcon={<AddIcon />} disabled={!rango.desde} onClick={() => aplicarRango(true)}>Agregar</Button>
                                    <Button size="small" variant="outlined" startIcon={<RemoveIcon />} disabled={!rango.desde} onClick={() => aplicarRango(false)}>Quitar</Button>
                                    <FormControlLabel control={<Checkbox size="small" checked={incluir.incluirVendidos} onChange={(e) => setIncluir({ ...incluir, incluirVendidos: e.target.checked })} />}
                                        label={<Typography variant="body2">Incluir vendidos y por pagar (copia)</Typography>} />
                                    <FormControlLabel control={<Checkbox size="small" checked={incluir.incluirImpresos} onChange={(e) => setIncluir({ ...incluir, incluirImpresos: e.target.checked })} />}
                                        label={<Typography variant="body2">Incluir ya impresos (reimprimir)</Typography>} />
                                </Box>
                            ) : null}
                        </Paper>
                    </>
                ) : (
                <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
                    <Typography variant="subtitle2" mb={1.5}>
                        {tipo === "mesa" ? "Imprimir de una mesa a otra" : tipo === "fila" ? "Imprimir de una fila a otra" : "Imprimir un rango de entradas"}
                    </Typography>
                    <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                        {tipo === "mesa" ? selectorDesdeHasta(mesas.map((m) => ({ valor: m.mesa, texto: `${m.nombre}${m.fila ? ` (fila ${m.fila})` : ""}` })), "mesa") : null}
                        {tipo === "fila" ? selectorDesdeHasta(filas.map((f) => ({ valor: f, texto: `Fila ${f}` })), "fila") : null}
                        {campo("sillaDesde", "Sillas desde", { type: "number", placeholder: "todas", sx: { width: 120 } })}
                        {campo("sillaHasta", "hasta", { type: "number", sx: { width: 100 } })}
                        <Button size="small" variant="contained" startIcon={<AddIcon />} disabled={!rango.desde} onClick={() => aplicarRango(true)}>Agregar</Button>
                        <Button size="small" variant="outlined" startIcon={<RemoveIcon />} disabled={!rango.desde} onClick={() => aplicarRango(false)}>Quitar</Button>
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                        {tipo === "mesa" ? "Ej.: de la mesa A1 a la A4 con sillas 1 a 6. Deja las sillas vacías para las mesas completas." : null}
                        {tipo === "fila" ? "Ej.: de la fila A a la C, sillas 10 a 20. Deja las sillas vacías para las filas completas." : null}
                    </Typography>
                    <Divider sx={{ my: 1.5 }} />
                    <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                        {campo("siguientes", "Siguientes libres", { type: "number", sx: { width: 140 } })}
                        <Button size="small" variant="outlined" onClick={elegirSiguientes}>Elegir</Button>
                        <FormControlLabel control={<Checkbox size="small" checked={incluir.incluirVendidos} onChange={(e) => setIncluir({ ...incluir, incluirVendidos: e.target.checked })} />}
                            label={<Typography variant="body2">Incluir vendidos y por pagar (copia)</Typography>} />
                        <FormControlLabel control={<Checkbox size="small" checked={incluir.incluirImpresos} onChange={(e) => setIncluir({ ...incluir, incluirImpresos: e.target.checked })} />}
                            label={<Typography variant="body2">Incluir ya impresos (reimprimir)</Typography>} />
                        <Button size="small" color="inherit" disabled={!seleccion.size}
                            onClick={() => { setSeleccion(new Set()); if (esCorrelativo) setAsientos([]) }}>Quitar selección</Button>
                    </Box>
                </Paper>

                )}

                {/* Mapa */}
                {error ? <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert> : null}
                {esCorrelativo ? null : (
                <Paper variant="outlined" sx={{ p: 1.5, minHeight: 200 }}>
                    <Box display="flex" gap={1.5} flexWrap="wrap" mb={1.5}>
                        {Object.entries(COLORES).map(([k, c]) => (
                            <Box key={k} display="flex" alignItems="center" gap={0.5}>
                                <Box sx={{ width: 14, height: 14, borderRadius: 0.5, background: c.fondo, border: `1px solid ${c.borde}` }} />
                                <Typography variant="caption">{c.nombre}</Typography>
                            </Box>
                        ))}
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
                        <Box component="span" sx={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "#d32f2f", mr: 0.5 }} />
                        Punto rojo: vendido con descuento.
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
                        {tipo === "mesa"
                            ? "Clic en una silla para elegirla · clic en la mesa para elegirla completa · Shift+clic elige el tramo."
                            : "Clic para elegir · Shift+clic elige todo el tramo · clic en el nombre de la fila la elige completa."}
                    </Typography>
                    {cargando ? <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box> : null}
                    {!cargando && !grupos.length ? <Typography color="text.secondary">No hay asientos para mostrar.</Typography> : null}

                    {!cargando && tipo === "mesa" ? (
                        filasDe(visibles).map((fila) => (
                            <Box key={fila} mb={1.5}>
                                <Typography variant="caption" fontWeight={700} color="text.secondary">FILA {fila}</Typography>
                                <Box display="flex" gap={1} flexWrap="wrap">
                                    {grupos.filter((g) => g.fila === fila).map((g) => (
                                        <Mesa key={g.clave} grupo={g} seleccion={seleccion} onSilla={clicSilla} onMesa={clicGrupo} />
                                    ))}
                                </Box>
                            </Box>
                        ))
                    ) : null}

                    {!cargando && tipo !== "mesa" ? grupos.map((g) => (
                        <Box key={g.clave || "todos"} display="flex" gap={1} mb={0.75} alignItems="flex-start">
                            {g.titulo ? (
                                <Button size="small" onClick={() => clicGrupo(g)} sx={{ minWidth: 96, justifyContent: "flex-start", flex: "none" }}>{g.titulo}</Button>
                            ) : null}
                            <Box display="flex" gap={0.5} flexWrap="wrap">
                                {g.asientos.map((a) => <Silla key={a.id} a={a} elegido={seleccion.has(a.id)} onClick={(evt) => clicSilla(evt, a)} />)}
                            </Box>
                        </Box>
                    )) : null}
                </Paper>
                )}
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, position: { lg: "sticky" }, top: { lg: 80 } }}>
                <Typography variant="subtitle2" mb={1}>Imprimir</Typography>
                <RadioGroup value={opciones.tipo} onChange={(e) => setOpciones({ ...opciones, tipo: e.target.value })}>
                    <FormControlLabel value="normal" control={<Radio size="small" />} label="Boleto normal" />
                    <FormControlLabel value="reservada" control={<Radio size="small" />} label="Impresión reservada (a nombre de alguien)" />
                    <FormControlLabel value="cortesia" control={<Radio size="small" />} label="Cortesía ($ 0)" />
                </RadioGroup>
                {reservada || cortesia ? (
                    <TextField size="small" fullWidth sx={{ mt: 1 }} value={opciones.nombre} onChange={(e) => setOpciones({ ...opciones, nombre: e.target.value })}
                        label={reservada ? "Nombre de la reserva" : "A nombre de (opcional)"} />
                ) : null}
                <FormControlLabel sx={{ mt: 0.5, alignItems: "flex-start" }}
                    control={<Checkbox size="small" checked={!!opciones.qrNumerico} onChange={(e) => setOpciones({ ...opciones, qrNumerico: e.target.checked })} />}
                    label={<Typography variant="body2">QR numérico al azar (rifas)<Typography variant="caption" display="block" color="text.secondary">Solo para esta impresión. Si el evento es rifa, configúralo en la pestaña Rifa y no hace falta marcar esto.</Typography></Typography>} />
                {opciones.qrNumerico ? (
                    <TextField size="small" type="number" sx={{ mt: 0.5, mb: 0.5, width: 190 }} label="Cantidad de dígitos (4 a 7)"
                        value={opciones.qrDigitos} inputProps={{ min: 4, max: 7 }}
                        onChange={(e) => setOpciones({ ...opciones, qrDigitos: e.target.value })}
                        helperText={`Ej. ${"1234567".slice(0, Math.min(7, Math.max(4, parseInt(opciones.qrDigitos, 10) || 6)))}`} />
                ) : null}
                <FormControlLabel sx={{ mt: 0.5, alignItems: "flex-start" }} disabled={!fisicos.length}
                    control={<Checkbox size="small" checked={!!opciones.usarFisicos} onChange={(e) => setOpciones({ ...opciones, usarFisicos: e.target.checked })} />}
                    label={<Typography variant="body2">Usar los códigos de boletos físicos subidos
                        <Typography variant="caption" display="block" color="text.secondary">
                            {fisicos.length
                                ? "Cada boleto sale con el siguiente código subido (Evento → Boletos físicos), en orden. Solo para los libres."
                                : "No hay códigos subidos para este evento (Evento → Boletos físicos)."}
                        </Typography></Typography>} />
                {opciones.usarFisicos && fisicos.length ? (
                    <Box mb={0.5}>
                        <TextField size="small" select fullWidth label="Sección de los códigos" value={seccionFisicaElegida}
                            onChange={(e) => setOpciones({ ...opciones, seccionFisica: e.target.value })}>
                            {fisicos.map((f) => <MenuItem key={f.seccion} value={f.seccion}>{f.seccion} · {f.disponibles} disponibles</MenuItem>)}
                        </TextField>
                        {resumen.libres > disponiblesFisicos ? (
                            <Typography variant="caption" color="warning.main" display="block" mt={0.5}>
                                Elegiste {resumen.libres} libre(s) y quedan {disponiblesFisicos} código(s) en esa sección: los que no alcancen no se imprimen.
                            </Typography>
                        ) : null}
                    </Box>
                ) : null}
                <PanelPrecio config={configPrecio} cambiar={cambiarPrecio} localidad={localidad} evento={evento}
                    metodos={metodos} descuentos={descuentos} cortesia={cortesia} />
                <Box mt={2} p={1.25} sx={{ background: "#f5f5f5", borderRadius: 1 }}>
                    <Typography variant="body2"><b>{elegidos.length}</b> boleto(s) elegidos{elegidos.length && !cortesia ? ` · valor impreso ${precioTexto(valorTotal)}` : ""}</Typography>
                    {resumenTexto.length ? (
                        <Box my={0.75} sx={{ maxHeight: 180, overflowY: "auto" }}>
                            {resumenTexto.map((t) => <Typography key={t} variant="caption" display="block">• {t}</Typography>)}
                        </Box>
                    ) : null}
                    {resumen.libres ? <Typography variant="caption" display="block">{resumen.libres} libre(s): quedan apartados y ya no se venden en línea</Typography> : null}
                    {resumen.copias ? <Typography variant="caption" display="block">{resumen.copias} ya vendido(s) o asignado(s): se imprime su copia con el mismo QR</Typography> : null}
                    {resumen.porPagar ? <Typography variant="caption" display="block" color="warning.main">{resumen.porPagar} en compras por pagar: se imprime el boleto de esa compra (si se anula la compra, el papel deja de valer)</Typography> : null}
                    {resumen.reimpresiones ? <Typography variant="caption" display="block" color="warning.main">{resumen.reimpresiones} ya impreso(s): se reimprimen</Typography> : null}
                    {elegidos.some((a) => a.descuento) && !cortesia ? <Typography variant="caption" display="block" color="error">{elegidos.filter((a) => a.descuento).length} vendido(s) con descuento: al imprimir se pregunta el precio</Typography> : null}
                </Box>
                <VistaPrevia diseno={diseno} datos={datosVista} />
                <Button fullWidth variant="contained" size="large" sx={{ mt: 2 }} startIcon={<PrintIcon />}
                    disabled={!elegidos.length || imprimiendo} onClick={imprimir}>
                    {imprimiendo ? "Imprimiendo..." : `Imprimir ${elegidos.length || ""} boleto(s)`}
                </Button>
            </Paper>
            <AvisoDescuento asientos={avisoDescuento} onElegir={enviar} onCerrar={() => setAvisoDescuento(null)} />
        </Box>
    )
}
