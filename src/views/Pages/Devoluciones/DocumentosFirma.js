import { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Table, TableBody, TableCell, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AutoFixHighOutlinedIcon from "@mui/icons-material/AutoFixHighOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import { BlobPlantilla, BorrarPlantilla, DocsPlantillas, EnviarDocumentos, SubirPlantilla, mensajeDevolucion } from "utils/DevolucionQuery";
import { archivoABase64, tamanoLegible } from "utils/archivoBase64";
import VisorArchivo from "./VisorArchivo";
import ActaEditor from "./ActaEditor";

/* Documentos para firmar: el equipo sube los documentos (PDF, Word o imagen), los guarda y elige cuales enviar por correo a las
   solicitudes elegidas. Cada cliente recibe un enlace privado donde descarga el documento y entrega sus copias.
   nuevaRonda: el cliente ya entrego archivos; se le manda un NUEVO enlace para que suba otros (lo anterior se conserva). */

export const IconoArchivo = ({ tipo, nombre, ...p }) => (/pdf/i.test(tipo || "") || /\.pdf$/i.test(nombre || "") ? <PictureAsPdfOutlinedIcon {...p} /> : /^image\//i.test(tipo || "") || /\.(jpe?g|png|webp)$/i.test(nombre || "") ? <ImageOutlinedIcon {...p} /> : <DescriptionOutlinedIcon {...p} />)

export default function DocumentosFirma({ codigoEvento, ids, onCerrar, onEnviado, esAdmin, nuevaRonda = false }) {
    const [lista, setLista] = useState(null)
    const [elegidos, setElegidos] = useState(() => new Set())
    const [mensaje, setMensaje] = useState("")
    const [general, setGeneral] = useState(false)
    const [subiendo, setSubiendo] = useState(false)
    const [enviando, setEnviando] = useState(false)
    const [aviso, setAviso] = useState(null)
    const [viendo, setViendo] = useState(-1)
    const [guia, setGuia] = useState({ marcadores: [], modelo: "" })
    const [editando, setEditando] = useState(null) // { doc?, duplicar? }
    const entrada = useRef(null)

    const cargar = useCallback(async () => {
        try { const r = await DocsPlantillas(codigoEvento); setLista(r.data || []); setGuia({ marcadores: r.marcadores || [], modelo: r.modelo || "" }) } catch (e) { setAviso({ tipo: "error", texto: mensajeDevolucion(e, "No se pudieron cargar los documentos") }); setLista([]) }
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
    const enviar = async () => {
        setEnviando(true); setAviso(null)
        try {
            const r = await EnviarDocumentos(codigoEvento, ids, [...elegidos], mensaje, nuevaRonda)
            if (!r.success) { setAviso({ tipo: "error", texto: r.message + (r.omitidas && r.omitidas.length ? ` (${r.omitidas.length} omitida(s))` : "") }); setEnviando(false); return }
            onEnviado(`Enviando a ${r.enviando} solicitud(es)${r.omitidas.length ? ` · ${r.omitidas.length} omitida(s) (resueltas, cerradas o sin correo)` : ""}. Pulsa Actualizar para ver el estado.`)
        } catch (err) { setAviso({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo enviar") }) }
        setEnviando(false)
    }
    const paraVisor = (lista || []).map((d) => ({ clave: `p${d.id}`, nombre: d.nombre, tipo: d.tipo, detalle: d.acta ? (ids.length ? "Con los datos de la primera solicitud elegida" : "Con datos de ejemplo") : tamanoLegible(d.tamano), cargar: () => BlobPlantilla(codigoEvento, d.id, d.acta && ids.length ? ids[0] : null) }))

    return (
        <>
            <Dialog open onClose={(_e, m) => { if (!enviando && m !== "backdropClick") onCerrar() }} fullWidth maxWidth="sm" scroll="paper">
                <DialogTitle>{nuevaRonda ? "Pedir nuevos archivos al cliente" : "Documentos para firmar"}</DialogTitle>
                <DialogContent dividers>
                    {nuevaRonda ? (
                        <Alert severity="info" sx={{ mb: 2 }}>
                            El cliente recibirá un <b>nuevo enlace</b> por correo para entregar otros archivos (hasta 3). <b>Lo que ya entregó se conserva</b> y el enlace anterior deja de funcionar.
                            Elige qué documentos se le muestran para descargar.
                        </Alert>
                    ) : (
                        <Typography variant="body2" color="text.secondary" mb={1.5}>
                            Sube los documentos que el cliente debe firmar (PDF, Word o imagen, máx. 5 MB). Quedan guardados para usarlos cuando quieras.
                        </Typography>
                    )}
                    {aviso ? <Alert severity={aviso.tipo} sx={{ mb: 1.5 }} onClose={() => setAviso(null)}>{aviso.texto}</Alert> : null}
                    {!lista ? <CircularProgress size={22} /> : (
                        <Table size="small"><TableBody>
                            {lista.map((d, i) => (
                                <TableRow key={d.id} hover>
                                    {ids.length ? <TableCell padding="checkbox"><Checkbox size="small" checked={elegidos.has(d.id)} onChange={() => alternar(d.id)} inputProps={{ "aria-label": `Enviar ${d.nombre}` }} /></TableCell> : null}
                                    <TableCell sx={{ width: 32, pr: 0 }}>{d.acta ? <AutoFixHighOutlinedIcon fontSize="small" color="primary" /> : <IconoArchivo tipo={d.tipo} nombre={d.nombre} fontSize="small" color="action" />}</TableCell>
                                    <TableCell sx={{ overflowWrap: "anywhere" }}>{d.nombre}
                                        <Typography variant="caption" display="block" color="text.secondary">{d.acta ? "Acta que se llena sola con los datos de cada cliente" : tamanoLegible(d.tamano)}{d.general ? " · para todos los eventos" : ""}</Typography></TableCell>
                                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                        <Button size="small" onClick={() => setViendo(i)}>Ver</Button>
                                        {d.acta ? (
                                            <>
                                                <Tooltip title="Editar el texto y los datos"><IconButton size="small" onClick={() => setEditando({ doc: d })} aria-label={`Editar ${d.nombre}`}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip>
                                                <Tooltip title="Duplicar (por ejemplo para otro evento)"><IconButton size="small" onClick={() => setEditando({ doc: d, duplicar: true })} aria-label={`Duplicar ${d.nombre}`}><ContentCopyOutlinedIcon fontSize="small" /></IconButton></Tooltip>
                                            </>
                                        ) : null}
                                        <Tooltip title="Quitar"><IconButton size="small" onClick={() => quitar(d)} aria-label={`Quitar ${d.nombre}`}><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!lista.length ? <TableRow><TableCell colSpan={4}>Todavía no hay documentos. Sube el primero.</TableCell></TableRow> : null}
                        </TableBody></Table>
                    )}
                    <Box mt={1.5} display="flex" gap={1.5} alignItems="center" flexWrap="wrap">
                        <input ref={entrada} type="file" hidden multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" onChange={subir} />
                        <Button variant="outlined" size="small" disabled={subiendo} onClick={() => entrada.current && entrada.current.click()}>{subiendo ? "Subiendo…" : "Subir documento(s)"}</Button>
                        <Button variant="outlined" size="small" startIcon={<AutoFixHighOutlinedIcon />} onClick={() => setEditando({})}>Crear acta con datos del cliente</Button>
                        {esAdmin ? <FormControlLabel control={<Checkbox size="small" checked={general} onChange={(e) => setGeneral(e.target.checked)} />} label={<Typography variant="body2">Para todos los eventos</Typography>} /> : null}
                    </Box>

                    {ids.length ? (
                        <Box mt={2.5}>
                            <Typography variant="subtitle2" mb={0.5}>{nuevaRonda ? "Pedir a" : "Enviar a"} {ids.length} solicitud(es) <Chip size="small" sx={{ ml: 0.5 }} label={`${elegidos.size} documento(s) elegido(s)`} /></Typography>
                            <TextField fullWidth multiline minRows={2} size="small" label={nuevaRonda ? "Qué debe corregir o agregar (opcional)" : "Mensaje para el cliente (opcional)"} value={mensaje} onChange={(e) => setMensaje(e.target.value)} inputProps={{ maxLength: 1000 }} />
                            <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                                Cada persona recibe un correo con un enlace privado para entregar hasta 3 archivos (documento firmado y copia de cédula). Se omiten las solicitudes Resueltas, Rechazadas o Canceladas.
                            </Typography>
                        </Box>
                    ) : <Alert severity="info" sx={{ mt: 2 }}>Para enviarlos, elige primero las solicitudes en la lista (casillas de la izquierda) y vuelve a abrir esta ventana.</Alert>}
                </DialogContent>
                <DialogActions>
                    <Button onClick={onCerrar} disabled={enviando}>Cerrar</Button>
                    {ids.length ? <Button variant="contained" disabled={enviando || !elegidos.size} onClick={enviar}>{enviando ? "Enviando…" : nuevaRonda ? `Enviar nuevo enlace a ${ids.length}` : `Enviar a ${ids.length}`}</Button> : null}
                </DialogActions>
            </Dialog>
            {editando ? (
                <ActaEditor codigoEvento={codigoEvento} doc={editando.doc} duplicar={editando.duplicar} modelo={guia.modelo} marcadores={guia.marcadores} esAdmin={esAdmin} solicitudId={ids.length ? ids[0] : null}
                    onCerrar={() => setEditando(null)} onGuardado={(t) => { setEditando(null); setAviso({ tipo: "success", texto: t }); cargar() }} />
            ) : null}
            {viendo >= 0 ? <VisorArchivo archivos={paraVisor} indice={viendo} onIndice={setViendo} onCerrar={() => setViendo(-1)} /> : null}
        </>
    )
}
