import { useCallback, useEffect, useState } from "react";
import {
    Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, FormControlLabel, IconButton, MenuItem, Stack, TextField, Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import { CambiarEstadoSoporte, ComentarSoporte, DetalleSoporte, TomarSoporte, mensajeSoporte } from "utils/SoporteQuery";
import { AYUDA_ESTADO, COLOR, ESTADOS, enlaceWhatsApp, fecha } from "./estados";

// Un ticket de soporte: datos del cliente, lo que escribio, estado y historial. Se abre sobre la lista.
const TIPO = { cliente: { texto: "Mensaje del cliente (chat)", color: "warning" }, nota: { texto: "Nota interna", color: "default" }, publica: { texto: "Respuesta al cliente", color: "success" }, estado: { texto: "Estado", color: "info" }, sistema: { texto: "Sistema", color: "default" } }

function Dato({ titulo, children }) {
    if (!children) return null
    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" display="block">{titulo}</Typography>
            <Typography variant="body2" sx={{ wordBreak: "break-word" }}>{children}</Typography>
        </Box>
    )
}

export default function DetalleSoporteTicket({ id, onCerrar, onCambio }) {
    const [datos, setDatos] = useState(null)
    const [error, setError] = useState("")
    const [estado, setEstado] = useState("")
    const [nota, setNota] = useState("")
    const [comentario, setComentario] = useState("")
    const [publico, setPublico] = useState(false)
    const [publicoElegido, setPublicoElegido] = useState(false) // si el equipo ya eligio a mano, no se cambia solo
    const [guardando, setGuardando] = useState(false)

    const cargar = useCallback(async () => {
        try {
            const r = await DetalleSoporte(id)
            setDatos(r); setEstado((e) => e || r.ticket.estado); setError("")
            setPublico((p) => (publicoElegido ? p : r.ticket.canal === "web"))
        } catch (e) { setError(mensajeSoporte(e, "No se pudo cargar el ticket")) }
    }, [id, publicoElegido])
    useEffect(() => { setDatos(null); setEstado(""); setPublicoElegido(false); cargar() }, [id]) // eslint-disable-line
    // Mientras el ticket esta abierto se revisa si el cliente escribio algo nuevo
    useEffect(() => { const i = setInterval(cargar, 15000); return () => clearInterval(i) }, [cargar])

    const ejecutar = async (accion, despues) => {
        setGuardando(true); setError("")
        try { await accion(); await cargar(); onCambio && onCambio(); despues && despues() }
        catch (e) { setError(mensajeSoporte(e, "No se pudo guardar")) }
        finally { setGuardando(false) }
    }

    const t = datos && datos.ticket
    const wa = t ? enlaceWhatsApp(t.telefono) : ""
    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="md">
            <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, pr: 6 }}>
                {t ? <>Ticket {t.codigo} <Chip size="small" color={COLOR[t.estado]} label={t.estado} /></> : "Ticket"}
                <IconButton aria-label="Cerrar" onClick={onCerrar} sx={{ position: "absolute", right: 8, top: 8 }}><CloseIcon /></IconButton>
            </DialogTitle>
            <DialogContent dividers>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                {!t && !error && <Box sx={{ py: 6, textAlign: "center" }}><CircularProgress size={28} /></Box>}
                {t && (
                    <Stack spacing={2.5}>
                        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
                            <Dato titulo="Cliente">{t.nombre}</Dato>
                            <Dato titulo="Cédula">{t.cedula}</Dato>
                            <Dato titulo="Correo">{t.email}</Dato>
                            <Dato titulo="Celular">
                                {t.telefono}
                                {wa && <Button size="small" href={wa} target="_blank" rel="noreferrer" startIcon={<WhatsAppIcon />} sx={{ ml: 1 }}>WhatsApp</Button>}
                            </Dato>
                            <Dato titulo="Tipo">{t.categoria_texto}</Dato>
                            <Dato titulo="Evento">{t.codigoEvento}</Dato>
                            <Dato titulo="Creado">{fecha(t.creado_en)}</Dato>
                            <Dato titulo="Responsable">{t.operador}</Dato>
                        </Box>

                        {t.esperando_equipo && <Alert severity="warning">El cliente escribió y está esperando tu respuesta. Contéstale abajo y la verá en el chat de la página.</Alert>}

                        <Box>
                            <Typography variant="caption" color="text.secondary">{t.canal === "web" ? "Primer mensaje del cliente (chat de la página)" : "Lo que escribió el cliente"}</Typography>
                            <Box sx={{ mt: 0.5, p: 1.5, borderRadius: 1, bgcolor: "action.hover", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{t.descripcion}</Box>
                        </Box>

                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "flex-start" }}>
                            {!t.id_operador && t.estado !== "Resuelto" && t.estado !== "Cerrado" && (
                                <Button variant="contained" disabled={guardando} onClick={() => ejecutar(() => TomarSoporte(t.id))}>Tomar este ticket</Button>
                            )}
                            <TextField select size="small" label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} sx={{ minWidth: 170 }} helperText={AYUDA_ESTADO[estado]}>
                                {ESTADOS.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
                            </TextField>
                            <TextField size="small" label="Nota del cambio (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} sx={{ flex: 1, minWidth: 220 }} inputProps={{ maxLength: 600 }} />
                            <Button variant="outlined" disabled={guardando || estado === t.estado} onClick={() => ejecutar(() => CambiarEstadoSoporte(t.id, estado, nota), () => setNota(""))}>Cambiar estado</Button>
                        </Box>

                        <Box>
                            <Typography variant="subtitle2" gutterBottom>Historial</Typography>
                            <Stack spacing={1}>
                                {datos.notas.length === 0 && <Typography variant="body2" color="text.secondary">Sin movimientos todavía.</Typography>}
                                {datos.notas.map((n) => (
                                    <Box key={n.id} sx={{ display: "flex", gap: 1, alignItems: "baseline", flexWrap: "wrap" }}>
                                        <Chip size="small" variant="outlined" color={(TIPO[n.tipo] || TIPO.nota).color} label={(TIPO[n.tipo] || TIPO.nota).texto} />
                                        <Typography variant="body2" sx={{ flex: 1, minWidth: 200, wordBreak: "break-word" }}>{n.texto}</Typography>
                                        <Typography variant="caption" color="text.secondary">{n.autor} · {fecha(n.creado_en)}</Typography>
                                    </Box>
                                ))}
                            </Stack>
                            <Box sx={{ mt: 2, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "flex-start" }}>
                                <TextField size="small" multiline minRows={2} fullWidth label={publico ? "Respuesta para el cliente" : "Nota interna (el cliente no la ve)"} value={comentario} onChange={(e) => setComentario(e.target.value)} inputProps={{ maxLength: 1000 }} />
                                <FormControlLabel control={<Checkbox checked={publico} onChange={(e) => { setPublicoElegido(true); setPublico(e.target.checked) }} />}
                                    label="Responder al cliente: lo verá en el chat de la página y al consultar su ticket" sx={{ flex: 1, m: 0 }} />
                                <Button variant="contained" disabled={guardando || !comentario.trim()} onClick={() => ejecutar(() => ComentarSoporte(t.id, comentario, publico), () => { setComentario("") })}>{publico ? "Enviar respuesta" : "Guardar nota"}</Button>
                            </Box>
                        </Box>
                    </Stack>
                )}
            </DialogContent>
        </Dialog>
    )
}
