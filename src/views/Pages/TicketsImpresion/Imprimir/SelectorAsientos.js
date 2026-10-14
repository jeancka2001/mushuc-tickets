import { useEffect, useMemo, useRef, useState } from "react";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel,
    MenuItem, Paper, Radio, RadioGroup, TextField, Tooltip, Typography,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { AsientosImpresion, mensajeErrorApi } from "utils/ImpresionBoletosQuery";
import { precioTexto } from "../diseno";
import { calcularPrecio } from "../precios";
import PanelPrecio, { useConfigPrecio } from "./PanelPrecio";
import {
    agrupar, asientosDelRango, entraEnBloque, filasDe, mesasDe, nombreMesa, resumirSeleccion, seleccionable, tipoDeAsientos,
} from "./seleccion";

// Elegir los asientos de una localidad a imprimir:
// - en el mapa: clic en sillas/entradas, Shift+clic para un tramo, clic en la mesa o en el nombre de la fila
//   para elegirla completa;
// - escribiendo un rango: de la mesa X a la Y (todas o algunas sillas), de la fila X a la Y (sillas tal a
//   tal) o del N° X al Y en las no numeradas; o "siguientes N libres".

export { agrupar }

export const COLORES = {
    disponible: { fondo: "#ffffff", borde: "#9e9e9e", texto: "#222", nombre: "Libre" },
    vendido: { fondo: "#bbdefb", borde: "#1976d2", texto: "#0d47a1", nombre: "Vendido (se imprime copia)" },
    ocupado: { fondo: "#cfd8dc", borde: "#607d8b", texto: "#263238", nombre: "Ocupado / asignado a mano" },
    en_proceso: { fondo: "#eeeeee", borde: "#e0e0e0", texto: "#aaa", nombre: "En un carrito (no se imprime)" },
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

const OPCIONES_INICIALES = { tipo: "normal", texto_reservada: "RESERVADO", nombre: "", cedula: "", telefono: "", nota: "" }
const RANGO_INICIAL = { desde: "", hasta: "", sillaDesde: "", sillaHasta: "", siguientes: "" }

const detalleAsiento = (a, c) => [
    c.nombre, a.cedula ? `Titular: ${a.cedula}` : null,
    a.descuento ? `Vendido con descuento ${a.descuento.nombre} (${a.descuento.porcentaje}%)` : null,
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

export default function SelectorAsientos({ codigoEvento, evento, localidades, metodos = [], descuentos = [], recarga, preseleccion, onImprimir, imprimiendo, notificar }) {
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
    const ultimo = useRef(null)
    const preseleccionAplicada = useRef(null)

    useEffect(() => {
        if (preseleccion?.id_localidades) setIdLocalidad(String(preseleccion.id_localidades))
        else if (!idLocalidad && localidades.length) setIdLocalidad(String(localidades[0].id_localidades))
    }, [localidades, preseleccion])

    useEffect(() => {
        if (!idLocalidad) return
        let vigente = true
        setCargando(true)
        AsientosImpresion(codigoEvento, idLocalidad)
            .then((r) => {
                if (!vigente) return
                setAsientos(Array.isArray(r?.data) ? r.data : [])
                setError(r?.success ? null : r?.message || "No se pudieron cargar los asientos")
                // Al llegar desde "Agregar entradas" se dejan elegidas las nuevas
                if (preseleccion && preseleccionAplicada.current !== preseleccion && String(preseleccion.id_localidades) === String(idLocalidad)) {
                    preseleccionAplicada.current = preseleccion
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
    const tipo = useMemo(() => tipoDeAsientos(asientos), [asientos])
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

    const aplicarRango = (poner) => {
        const lista = asientosDelRango(asientos, tipo, { ...rango, ...incluir })
        if (!lista.length) { notificar("No hay asientos que entren en ese rango", "warning"); return }
        cambiar(lista.map((a) => a.id), poner)
        notificar(`${poner ? "Agregados" : "Quitados"} ${lista.length} asiento(s)`, "info")
    }

    const elegirSiguientes = () => {
        const n = parseInt(rango.siguientes, 10)
        if (!(n > 0)) return
        const libres = agrupar(asientos).flatMap((g) => g.asientos).filter((a) => a.clase === "disponible" && !a.impresion && !seleccion.has(a.id))
        cambiar(libres.slice(0, n).map((a) => a.id), true)
        if (libres.length < n) notificar(`Solo quedan ${libres.length} libres sin imprimir`, "warning")
    }

    const elegidos = useMemo(() => asientos.filter((a) => seleccion.has(a.id)), [asientos, seleccion])
    const resumenTexto = useMemo(() => resumirSeleccion(elegidos), [elegidos])
    const resumen = {
        libres: elegidos.filter((a) => !a.impresion && a.clase === "disponible").length,
        copias: elegidos.filter((a) => !a.impresion && a.clase !== "disponible").length,
        reimpresiones: elegidos.filter((a) => a.impresion).length,
    }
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
        const datos = cortesia
            ? { tipo: "cortesia", texto_reservada: configPrecio.textoCortesia, nombre: opciones.nombre, cedula: opciones.cedula, telefono: opciones.telefono, nota: opciones.nota }
            : reservada ? opciones : { tipo: "normal" }
        onImprimir(elegidos.map((a) => a.id), {
            ...datos,
            reimprimir: resumen.reimpresiones > 0,
            precios: preciosDe(elegidos, conDescuentoCompra),
        }, { cortesiaEnPrecio: !!configPrecio.cortesiaComoTexto })
    }

    const imprimir = () => {
        if (!elegidos.length) return
        if (configPrecio.tipoPrecio.startsWith("manual") && !cortesia && !(parseFloat(configPrecio.manual) >= 0)) {
            notificar("Escribe el precio en 'Precio en el boleto'", "warning")
            return
        }
        if (resumen.reimpresiones && !window.confirm(`${resumen.reimpresiones} boleto(s) ya estaban impresos y se volverán a imprimir con el MISMO QR (solo uno podrá entrar). ¿Continuar?`)) return
        const conDescuento = elegidos.filter((a) => a.descuento)
        if (conDescuento.length && !cortesia) { setAvisoDescuento(conDescuento); return }
        enviar(false)
    }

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
                <Paper variant="outlined" sx={{ p: 1.5, mb: 2, display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
                    <TextField size="small" select label="Localidad a imprimir" value={idLocalidad} onChange={(e) => setIdLocalidad(e.target.value)} sx={{ minWidth: 280 }}>
                        {localidades.map((l) => (
                            <MenuItem key={l.id_localidades} value={String(l.id_localidades)}>
                                {l.localidad} · {l.tipo === "correlativo" ? "no numerada" : l.tipo === "mesa" ? "mesas" : "filas"} · {l.disponibles} libres de {l.total}
                            </MenuItem>
                        ))}
                    </TextField>
                    <Box display="flex" gap={0.5} flexWrap="wrap">
                        {FILTROS.map((f) => (
                            <Chip key={f.valor} label={f.texto} size="small" color={filtro === f.valor ? "primary" : "default"}
                                variant={filtro === f.valor ? "filled" : "outlined"} onClick={() => setFiltro(f.valor)} />
                        ))}
                    </Box>
                    {localidad ? (
                        <Typography variant="body2" color="text.secondary">
                            Impresos: {localidad.impresos} · Reservados: {localidad.reservadas} · Fallidos: {localidad.fallidas}
                        </Typography>
                    ) : null}
                </Paper>

                {/* Rango escrito */}
                <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
                    <Typography variant="subtitle2" mb={1.5}>
                        {tipo === "mesa" ? "Imprimir de una mesa a otra" : tipo === "fila" ? "Imprimir de una fila a otra" : "Imprimir un rango de entradas"}
                    </Typography>
                    <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                        {tipo === "mesa" ? selectorDesdeHasta(mesas.map((m) => ({ valor: m.mesa, texto: `${m.nombre}${m.fila ? ` (fila ${m.fila})` : ""}` })), "mesa") : null}
                        {tipo === "fila" ? selectorDesdeHasta(filas.map((f) => ({ valor: f, texto: `Fila ${f}` })), "fila") : null}
                        {tipo === "correlativo" ? (
                            <>
                                {campo("desde", "Del N°", { type: "number", sx: { width: 110 } })}
                                {campo("hasta", "al N°", { type: "number", sx: { width: 110 } })}
                            </>
                        ) : (
                            <>
                                {campo("sillaDesde", "Sillas desde", { type: "number", placeholder: "todas", sx: { width: 120 } })}
                                {campo("sillaHasta", "hasta", { type: "number", sx: { width: 100 } })}
                            </>
                        )}
                        <Button size="small" variant="contained" startIcon={<AddIcon />} disabled={!rango.desde} onClick={() => aplicarRango(true)}>Agregar</Button>
                        <Button size="small" variant="outlined" startIcon={<RemoveIcon />} disabled={!rango.desde} onClick={() => aplicarRango(false)}>Quitar</Button>
                    </Box>
                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                        {tipo === "mesa" ? "Ej.: de la mesa A1 a la A4 con sillas 1 a 6. Deja las sillas vacías para las mesas completas." : null}
                        {tipo === "fila" ? "Ej.: de la fila A a la C, sillas 10 a 20. Deja las sillas vacías para las filas completas." : null}
                        {tipo === "correlativo" ? "Ej.: del N° 101 al 200." : null}
                    </Typography>
                    <Divider sx={{ my: 1.5 }} />
                    <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                        {campo("siguientes", "Siguientes libres", { type: "number", sx: { width: 140 } })}
                        <Button size="small" variant="outlined" onClick={elegirSiguientes}>Elegir</Button>
                        <FormControlLabel control={<Checkbox size="small" checked={incluir.incluirVendidos} onChange={(e) => setIncluir({ ...incluir, incluirVendidos: e.target.checked })} />}
                            label={<Typography variant="body2">Incluir vendidos (copia)</Typography>} />
                        <FormControlLabel control={<Checkbox size="small" checked={incluir.incluirImpresos} onChange={(e) => setIncluir({ ...incluir, incluirImpresos: e.target.checked })} />}
                            label={<Typography variant="body2">Incluir ya impresos (reimprimir)</Typography>} />
                        <Button size="small" color="inherit" onClick={() => setSeleccion(new Set())} disabled={!seleccion.size}>Quitar selección</Button>
                    </Box>
                </Paper>

                {/* Mapa */}
                {error ? <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert> : null}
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
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, position: { lg: "sticky" }, top: { lg: 80 } }}>
                <Typography variant="subtitle2" mb={1}>Imprimir</Typography>
                <RadioGroup value={opciones.tipo} onChange={(e) => setOpciones({ ...opciones, tipo: e.target.value })}>
                    <FormControlLabel value="normal" control={<Radio size="small" />} label="Boleto normal" />
                    <FormControlLabel value="reservada" control={<Radio size="small" />} label="Impresión reservada (a nombre de alguien)" />
                    <FormControlLabel value="cortesia" control={<Radio size="small" />} label="Cortesía ($ 0)" />
                </RadioGroup>
                {cortesia ? (
                    <Box display="flex" flexDirection="column" gap={1.25} mt={1}>
                        <TextField size="small" label="A nombre de (opcional)" value={opciones.nombre} onChange={(e) => setOpciones({ ...opciones, nombre: e.target.value })} />
                        <TextField size="small" label="Cédula" value={opciones.cedula} onChange={(e) => setOpciones({ ...opciones, cedula: e.target.value })} />
                        <TextField size="small" label="Nota / motivo" value={opciones.nota} onChange={(e) => setOpciones({ ...opciones, nota: e.target.value })} placeholder="Ej.: prensa, auspiciante, artista" />
                    </Box>
                ) : null}
                {reservada ? (
                    <Box display="flex" flexDirection="column" gap={1.25} mt={1}>
                        <TextField size="small" label="Texto en {reservada}" value={opciones.texto_reservada} helperText="Lo que sale en el cuadro de reservada: RESERVADO, CORTESÍA, PRENSA, AUSPICIANTE..."
                            onChange={(e) => setOpciones({ ...opciones, texto_reservada: e.target.value })} />
                        <TextField size="small" label="Nombre" value={opciones.nombre} onChange={(e) => setOpciones({ ...opciones, nombre: e.target.value })} />
                        <TextField size="small" label="Cédula" value={opciones.cedula} onChange={(e) => setOpciones({ ...opciones, cedula: e.target.value })} />
                        <TextField size="small" label="Teléfono" value={opciones.telefono} onChange={(e) => setOpciones({ ...opciones, telefono: e.target.value })} />
                        <TextField size="small" label="Nota" value={opciones.nota} multiline minRows={2} onChange={(e) => setOpciones({ ...opciones, nota: e.target.value })} />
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
                    {resumen.reimpresiones ? <Typography variant="caption" display="block" color="warning.main">{resumen.reimpresiones} ya impreso(s): se reimprimen</Typography> : null}
                    {elegidos.some((a) => a.descuento) && !cortesia ? <Typography variant="caption" display="block" color="error">{elegidos.filter((a) => a.descuento).length} vendido(s) con descuento: al imprimir se pregunta el precio</Typography> : null}
                </Box>
                <Button fullWidth variant="contained" size="large" sx={{ mt: 2 }} startIcon={<PrintIcon />}
                    disabled={!elegidos.length || imprimiendo} onClick={imprimir}>
                    {imprimiendo ? "Imprimiendo..." : `Imprimir ${elegidos.length || ""} boleto(s)`}
                </Button>
            </Paper>
            <AvisoDescuento asientos={avisoDescuento} onElegir={enviar} onCerrar={() => setAvisoDescuento(null)} />
        </Box>
    )
}
