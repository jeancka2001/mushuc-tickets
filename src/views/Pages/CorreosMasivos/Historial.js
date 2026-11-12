import { useCallback, useEffect, useState } from "react";
import {
    Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { CorreosAccion, CorreosCampana, CorreosCampanas, mensajeCorreos } from "utils/CorreosQuery";

const COLOR_ESTADO = { Enviando: "info", Pausada: "warning", Terminada: "success", Cancelada: "default" }
const COLOR_ENVIO = { Enviado: "success", Rechazado: "error", Error: "warning", Pendiente: "default" }
const fecha = (v) => {
    const d = v ? new Date(v) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : ""
}
const quien = (a) => {
    try {
        const x = typeof a === "string" ? JSON.parse(a) : a
        if (!x) return ""
        if (x.tipo === "prueba") return "Prueba"
        if (x.tipo === "lista") return `Lista (${x.cantidad ?? ""})`
        const q = { compraron: "compraron", no_compraron: "no compraron", todos: "todos" }[x.quien] || ""
        return `${x.eventos === "todos" ? "Todos los eventos" : `${(x.eventos || []).length} evento(s)`} · ${q}`
    } catch (_e) { return "" }
}
const csvCelda = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`

function Detalle({ id, onCerrar, notificar }) {
    const [datos, setDatos] = useState(null)
    const [estado, setEstado] = useState("")
    const [q, setQ] = useState("")
    const [pagina, setPagina] = useState(1)
    const [ocupado, setOcupado] = useState(false)

    const cargar = useCallback(async () => {
        try { setDatos(await CorreosCampana({ id, estado, q, pagina })) } catch (e) { notificar(mensajeCorreos(e, "No se pudo cargar"), "error") }
    }, [id, estado, q, pagina]) // eslint-disable-line
    useEffect(() => { cargar() }, [cargar])
    // Mientras esta enviando se refresca solo
    const enviando = datos?.campana?.estado === "Enviando"
    useEffect(() => { if (!enviando) return undefined; const t = setInterval(cargar, 5000); return () => clearInterval(t) }, [enviando, cargar])

    const accion = async (a) => {
        setOcupado(true)
        try {
            const r = await CorreosAccion(id, a)
            notificar(r.success ? "Listo" : r.message, r.success ? "success" : "warning")
            await cargar()
        } catch (e) { notificar(mensajeCorreos(e, "No se pudo"), "error") }
        setOcupado(false)
    }
    const descargar = async () => {
        try {
            const r = await CorreosCampana({ id, estado, q, pagina: 1, por: 5000 })
            const filas = [["Correo", "Nombre", "Estado", "Detalle", "Fecha"], ...r.envios.map((e) => [e.correo, e.nombre, e.estado, e.detalle, fecha(e.enviado_en)])]
            const blob = new Blob(["﻿" + filas.map((f) => f.map(csvCelda).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" })
            const a = document.createElement("a")
            a.href = URL.createObjectURL(blob); a.download = `correos-campana-${id}.csv`; a.click()
            URL.revokeObjectURL(a.href)
        } catch (e) { notificar(mensajeCorreos(e, "No se pudo descargar"), "error") }
    }

    const c = datos?.campana
    const r = datos?.resumen
    const hechos = r ? r.Enviado + r.Rechazado + r.Error : 0
    const paginas = datos ? Math.max(1, Math.ceil(datos.coincidencias / datos.por)) : 1
    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="md" scroll="paper">
            <DialogTitle>{c ? `${c.es_prueba ? "Prueba" : "Campaña"} #${c.id} · ${c.asunto}` : "Cargando…"}</DialogTitle>
            <DialogContent dividers>
                {!datos ? <CircularProgress size={24} /> : (
                    <>
                        <Box display="flex" gap={1} flexWrap="wrap" alignItems="center" mb={1}>
                            <Chip size="small" color={COLOR_ESTADO[c.estado]} label={c.estado === "Enviando" && !c.activa ? "Enviando (detenida: reanúdala)" : c.estado} />
                            <Typography variant="caption" color="text.secondary">{fecha(c.creado_en)} · {quien(c.audiencia)}</Typography>
                        </Box>
                        {c.nota ? <Alert severity={c.estado === "Pausada" ? "warning" : "info"} sx={{ mb: 1 }}>{c.nota}</Alert> : null}
                        {!c.es_prueba ? (
                            <Box mb={1.5}>
                                <Box display="flex" justifyContent="space-between" mb={0.5}>
                                    <Typography variant="body2"><b>{hechos}</b> de <b>{c.total}</b> procesados ({c.total ? Math.round((hechos / c.total) * 100) : 0} %)</Typography>
                                    {r.Pendiente > 0 && c.estado === "Enviando" ? <Typography variant="caption" color="text.secondary">Faltan {r.Pendiente} · unos {Math.max(1, Math.ceil((r.Pendiente * (c.pausa_ms || 1500)) / 60000))} min</Typography> : null}
                                </Box>
                                <LinearProgress variant="determinate" value={c.total ? (hechos / c.total) * 100 : 0} sx={{ height: 10, borderRadius: 5 }} />
                                {c.estado === "Enviando" && c.activa ? <Typography variant="caption" color="text.secondary">Se sigue enviando aunque cierres esta página.</Typography> : null}
                            </Box>
                        ) : null}
                        {c.estado === "Terminada" && !c.es_prueba ? (
                            <Alert severity={r.Error || r.Rechazado ? "warning" : "success"} sx={{ mb: 1.5 }}>
                                <b>Reporte final:</b> {r.Enviado} enviados · {r.Rechazado} rechazados · {r.Error} con error.
                                {r.Error ? " Puedes reintentar solo los que tuvieron error con el botón de abajo." : ""}
                            </Alert>
                        ) : null}
                        {(datos.motivos || []).length ? (
                            <Box mb={1.5}>
                                <Typography variant="caption" color="text.secondary">Motivos de los que no se enviaron:</Typography>
                                {datos.motivos.map((m, i) => (
                                    <Typography key={i} variant="body2" sx={{ overflowWrap: "anywhere" }}><b>{m.n}</b> · {m.estado} · {m.detalle}</Typography>
                                ))}
                            </Box>
                        ) : null}
                        <Box display="flex" gap={1} flexWrap="wrap" mb={1.5}>
                            {["Enviado", "Rechazado", "Error", "Pendiente"].map((e) => (
                                <Chip key={e} clickable color={estado === e ? COLOR_ENVIO[e] : "default"} variant={estado === e ? "filled" : "outlined"} label={`${e}: ${r[e]}`} onClick={() => { setEstado(estado === e ? "" : e); setPagina(1) }} />
                            ))}
                        </Box>
                        <Box display="flex" gap={1} flexWrap="wrap" mb={1.5}>
                            {c.estado === "Enviando" && c.activa ? <Button size="small" variant="outlined" disabled={ocupado} onClick={() => accion("pausar")}>Pausar</Button> : null}
                            {!c.es_prueba && (c.estado === "Pausada" || (c.estado === "Enviando" && !c.activa)) ? <Button size="small" variant="contained" disabled={ocupado} onClick={() => accion("reanudar")}>Reanudar</Button> : null}
                            {!c.es_prueba && r.Error > 0 && c.estado !== "Enviando" ? <Button size="small" variant="outlined" disabled={ocupado} onClick={() => accion("reintentar")}>Reintentar los {r.Error} con error</Button> : null}
                            {["Enviando", "Pausada"].includes(c.estado) ? <Button size="small" color="error" disabled={ocupado} onClick={() => window.confirm("Los correos pendientes ya no se enviarán. ¿Cancelar la campaña?") && accion("cancelar")}>Cancelar</Button> : null}
                            <Box flexGrow={1} />
                            <Button size="small" onClick={descargar}>Descargar CSV</Button>
                        </Box>
                        <TextField size="small" fullWidth placeholder="Buscar por correo o nombre" value={q} onChange={(e) => { setQ(e.target.value); setPagina(1) }} sx={{ mb: 1 }} />
                        <TableContainer sx={{ maxHeight: 360 }}>
                            <Table size="small" stickyHeader>
                                <TableHead><TableRow><TableCell>Correo</TableCell><TableCell>Nombre</TableCell><TableCell>Estado</TableCell><TableCell>Detalle</TableCell><TableCell>Hora</TableCell></TableRow></TableHead>
                                <TableBody>
                                    {datos.envios.map((e) => (
                                        <TableRow key={e.correo}>
                                            <TableCell>{e.correo}</TableCell><TableCell>{e.nombre}</TableCell>
                                            <TableCell><Chip size="small" color={COLOR_ENVIO[e.estado]} label={e.estado} /></TableCell>
                                            <TableCell sx={{ maxWidth: 260, overflowWrap: "anywhere" }}>{e.detalle}</TableCell><TableCell>{fecha(e.enviado_en)}</TableCell>
                                        </TableRow>
                                    ))}
                                    {!datos.envios.length ? <TableRow><TableCell colSpan={5}>Nada con ese filtro.</TableCell></TableRow> : null}
                                </TableBody>
                            </Table>
                        </TableContainer>
                        <Box display="flex" justifyContent="space-between" alignItems="center" mt={1}>
                            <Typography variant="caption">{datos.coincidencias} resultados · página {pagina} de {paginas}</Typography>
                            <Box><Button size="small" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>‹</Button><Button size="small" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>›</Button></Box>
                        </Box>
                        <Typography variant="overline" color="text.secondary" display="block" mt={1}>Correo enviado</Typography>
                        <iframe title="Correo enviado" sandbox="" srcDoc={c.html} style={{ width: "100%", height: 360, border: "1px solid #ddd", borderRadius: 6, background: "#fff" }} />
                    </>
                )}
            </DialogContent>
            <DialogActions><Button onClick={onCerrar}>Cerrar</Button></DialogActions>
        </Dialog>
    )
}

export default function Historial({ notificar, abrirId, onAbierto }) {
    const [lista, setLista] = useState(null)
    const [ver, setVer] = useState(null)
    const cargar = useCallback(async () => {
        try { const r = await CorreosCampanas(); setLista(r.data || []) } catch (e) { notificar(mensajeCorreos(e, "No se pudo cargar el historial"), "error"); setLista([]) }
    }, []) // eslint-disable-line
    useEffect(() => { cargar() }, [cargar])
    useEffect(() => { if (abrirId) { setVer(abrirId); onAbierto && onAbierto() } }, [abrirId]) // eslint-disable-line
    const hayActivas = (lista || []).some((c) => c.estado === "Enviando")
    useEffect(() => { if (!hayActivas) return undefined; const t = setInterval(cargar, 5000); return () => clearInterval(t) }, [hayActivas, cargar])

    if (!lista) return <CircularProgress size={24} />
    return (
        <>
            <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                    <TableHead><TableRow><TableCell>#</TableCell><TableCell>Asunto</TableCell><TableCell>A quién</TableCell><TableCell>Estado</TableCell><TableCell sx={{ minWidth: 150 }}>Avance</TableCell><TableCell align="right">Enviados</TableCell><TableCell align="right">Rechazados</TableCell><TableCell align="right">Errores</TableCell><TableCell align="right">Pendientes</TableCell><TableCell>Fecha</TableCell><TableCell /></TableRow></TableHead>
                    <TableBody>
                        {lista.map((c) => (
                            <TableRow key={c.id} hover>
                                <TableCell>{c.id}</TableCell>
                                <TableCell sx={{ maxWidth: 260, overflowWrap: "anywhere" }}>{c.es_prueba ? <Chip size="small" label="Prueba" sx={{ mr: 0.5 }} /> : null}{c.asunto}</TableCell>
                                <TableCell>{quien(c.audiencia)}</TableCell>
                                <TableCell><Chip size="small" color={COLOR_ESTADO[c.estado]} label={c.estado === "Enviando" && !c.activa ? "Detenida" : c.estado} /></TableCell>
                                <TableCell>{c.es_prueba ? "—" : (
                                    <Box><Typography variant="caption">{c.enviados + c.rechazados + c.errores} de {c.total}</Typography>
                                        <LinearProgress variant="determinate" value={c.total ? ((c.enviados + c.rechazados + c.errores) / c.total) * 100 : 0} sx={{ height: 6, borderRadius: 3 }} /></Box>)}</TableCell>
                                <TableCell align="right">{c.enviados}</TableCell><TableCell align="right">{c.rechazados}</TableCell><TableCell align="right">{c.errores}</TableCell><TableCell align="right">{c.pendientes}</TableCell>
                                <TableCell>{fecha(c.creado_en)}</TableCell>
                                <TableCell><Button size="small" onClick={() => setVer(c.id)}>Ver</Button></TableCell>
                            </TableRow>
                        ))}
                        {!lista.length ? <TableRow><TableCell colSpan={11}>Todavía no se ha enviado ningún correo.</TableCell></TableRow> : null}
                    </TableBody>
                </Table>
            </TableContainer>
            {ver ? <Detalle id={ver} onCerrar={() => { setVer(null); cargar() }} notificar={notificar} /> : null}
        </>
    )
}
