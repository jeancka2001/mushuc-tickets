import { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Table, TableBody, TableCell, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { AbrirPlantilla, BorrarPlantilla, DocsPlantillas, EnviarDocumentos, SubirPlantilla, mensajeDevolucion } from "utils/DevolucionQuery";
import { archivoABase64, tamanoLegible } from "utils/archivoBase64";

/* Documentos para firmar: el equipo sube los documentos (PDF, Word o imagen), los guarda y elige cuales enviar por correo a las
   solicitudes elegidas. Cada cliente recibe un enlace privado donde descarga el documento y sube sus copias. */

export default function DocumentosFirma({ codigoEvento, ids, onCerrar, onEnviado, esAdmin }) {
    const [lista, setLista] = useState(null)
    const [elegidos, setElegidos] = useState(() => new Set())
    const [mensaje, setMensaje] = useState("")
    const [general, setGeneral] = useState(false)
    const [subiendo, setSubiendo] = useState(false)
    const [enviando, setEnviando] = useState(false)
    const [aviso, setAviso] = useState(null)
    const entrada = useRef(null)

    const cargar = useCallback(async () => {
        try { const r = await DocsPlantillas(codigoEvento); setLista(r.data || []) } catch (e) { setAviso({ tipo: "error", texto: mensajeDevolucion(e, "No se pudieron cargar los documentos") }); setLista([]) }
    }, [codigoEvento])
    useEffect(() => { cargar() }, [cargar])

    const alternar = (id) => setElegidos((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
    const subir = async (e) => {
        const archivos = Array.from(e.target.files || [])
        e.target.value = ""
        if (!archivos.length) return
        setSubiendo(true); setAviso(null)
        let falla = ""
        for (const f of archivos) {
            try {
                const { datos } = await archivoABase64(f)
                const r = await SubirPlantilla(codigoEvento, f.name, datos, general)
                if (!r.success) falla = r.message
            } catch (err) { falla = mensajeDevolucion(err, "No se pudo subir el documento") }
        }
        await cargar()
        setSubiendo(false)
        setAviso(falla ? { tipo: "error", texto: falla } : { tipo: "success", texto: "Documento(s) guardado(s)." })
    }
    const quitar = async (d) => {
        if (!window.confirm(`¿Quitar «${d.nombre}»? Los clientes que ya lo recibieron dejarán de poder descargarlo.`)) return
        try { const r = await BorrarPlantilla(codigoEvento, d.id); if (!r.success) setAviso({ tipo: "error", texto: r.message }); setElegidos((p) => { const n = new Set(p); n.delete(d.id); return n }); await cargar() } catch (err) { setAviso({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo quitar") }) }
    }
    const ver = async (d) => { try { await AbrirPlantilla(codigoEvento, d.id, d.nombre, true) } catch (_e) { setAviso({ tipo: "error", texto: "No se pudo abrir el documento" }) } }
    const enviar = async () => {
        setEnviando(true); setAviso(null)
        try {
            const r = await EnviarDocumentos(codigoEvento, ids, [...elegidos], mensaje)
            if (!r.success) { setAviso({ tipo: "error", texto: r.message + (r.omitidas && r.omitidas.length ? ` (${r.omitidas.length} omitida(s))` : "") }); setEnviando(false); return }
            onEnviado(`Enviando a ${r.enviando} solicitud(es)${r.omitidas.length ? ` · ${r.omitidas.length} omitida(s) (cerradas o sin correo)` : ""}. Pulsa Actualizar para ver el estado.`)
        } catch (err) { setAviso({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo enviar") }) }
        setEnviando(false)
    }

    return (
        <Dialog open onClose={(_e, m) => { if (!enviando && m !== "backdropClick") onCerrar() }} fullWidth maxWidth="sm" scroll="paper">
            <DialogTitle>Documentos para firmar</DialogTitle>
            <DialogContent dividers>
                <Typography variant="body2" color="text.secondary" mb={1.5}>
                    Sube los documentos que el cliente debe firmar (PDF, Word o imagen, máx. 5 MB). Quedan guardados para usarlos cuando quieras.
                </Typography>
                {aviso ? <Alert severity={aviso.tipo} sx={{ mb: 1.5 }} onClose={() => setAviso(null)}>{aviso.texto}</Alert> : null}
                {!lista ? <CircularProgress size={22} /> : (
                    <Table size="small"><TableBody>
                        {lista.map((d) => (
                            <TableRow key={d.id} hover>
                                {ids.length ? <TableCell padding="checkbox"><Checkbox size="small" checked={elegidos.has(d.id)} onChange={() => alternar(d.id)} inputProps={{ "aria-label": `Enviar ${d.nombre}` }} /></TableCell> : null}
                                <TableCell sx={{ overflowWrap: "anywhere" }}>{d.nombre}
                                    <Typography variant="caption" display="block" color="text.secondary">{tamanoLegible(d.tamano)}{d.general ? " · para todos los eventos" : ""}</Typography></TableCell>
                                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                    <Button size="small" onClick={() => ver(d)}>Ver</Button>
                                    <Tooltip title="Quitar"><IconButton size="small" onClick={() => quitar(d)}><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip>
                                </TableCell>
                            </TableRow>
                        ))}
                        {!lista.length ? <TableRow><TableCell colSpan={3}>Todavía no hay documentos. Sube el primero.</TableCell></TableRow> : null}
                    </TableBody></Table>
                )}
                <Box mt={1.5} display="flex" gap={1.5} alignItems="center" flexWrap="wrap">
                    <input ref={entrada} type="file" hidden multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" onChange={subir} />
                    <Button variant="outlined" size="small" disabled={subiendo} onClick={() => entrada.current && entrada.current.click()}>{subiendo ? "Subiendo…" : "Subir documento(s)"}</Button>
                    {esAdmin ? <FormControlLabel control={<Checkbox size="small" checked={general} onChange={(e) => setGeneral(e.target.checked)} />} label={<Typography variant="body2">Para todos los eventos</Typography>} /> : null}
                </Box>

                {ids.length ? (
                    <Box mt={2.5}>
                        <Typography variant="subtitle2" mb={0.5}>Enviar a {ids.length} solicitud(es) <Chip size="small" sx={{ ml: 0.5 }} label={`${elegidos.size} documento(s) elegido(s)`} /></Typography>
                        <TextField fullWidth multiline minRows={2} size="small" label="Mensaje para el cliente (opcional)" value={mensaje} onChange={(e) => setMensaje(e.target.value)} inputProps={{ maxLength: 1000 }} />
                        <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                            Cada persona recibe un correo con un enlace privado para descargar los documentos y subir hasta 3 archivos (documento firmado y copia de cédula). Se omiten las solicitudes Devuelta, Rechazada o Cancelada.
                        </Typography>
                    </Box>
                ) : <Alert severity="info" sx={{ mt: 2 }}>Para enviarlos, elige primero las solicitudes en la lista (casillas de la izquierda) y vuelve a abrir esta ventana.</Alert>}
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar} disabled={enviando}>Cerrar</Button>
                {ids.length ? <Button variant="contained" disabled={enviando || !elegidos.size} onClick={enviar}>{enviando ? "Enviando…" : `Enviar a ${ids.length}`}</Button> : null}
            </DialogActions>
        </Dialog>
    )
}
