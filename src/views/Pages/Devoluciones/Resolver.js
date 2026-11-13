import { useEffect, useRef, useState } from "react";
import {
    Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, TextField, Tooltip, Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import { archivoABase64, tamanoLegible } from "utils/archivoBase64";

/* Cerrar una devolucion: valor devuelto, nota, imagen(es) del comprobante y, si se quiere, un correo al cliente avisando que ya se le
   devolvio (con un enlace privado para que vea el comprobante). Sirve tambien para avisar o agregar comprobantes a una ya resuelta. */

const MAX = 3
const MAX_BYTES = 4 * 1024 * 1024
const ACEPTA = "image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"

export default function Resolver({ solicitud: s, onCerrar, onConfirmar }) {
    const yaResuelta = s.estado === "Devuelta"
    const tieneCorreo = String(s.email || "").includes("@")
    const [monto, setMonto] = useState(String(s.res_monto ?? s.valor ?? ""))
    const [nota, setNota] = useState(s.nota || "")
    const [mensaje, setMensaje] = useState("")
    const [notificar, setNotificar] = useState(tieneCorreo && !s.res_correo_estado)
    const [fotos, setFotos] = useState([]) // { id, nombre, datos, bytes, vista }
    const [leyendo, setLeyendo] = useState(false)
    const [guardando, setGuardando] = useState(false)
    const [error, setError] = useState("")
    const entrada = useRef(null)
    const previas = (s.comprobantes || []).length
    const caben = Math.max(0, MAX - previas - fotos.length)

    useEffect(() => () => fotos.forEach((f) => f.vista && URL.revokeObjectURL(f.vista)), []) // eslint-disable-line

    const elegir = async (e) => {
        const lista = Array.from(e.target.files || [])
        e.target.value = ""
        if (!lista.length) return
        setLeyendo(true); setError("")
        const nuevas = []; let problema = ""
        for (const f of lista.slice(0, caben)) {
            try {
                const esPdf = /pdf/i.test(f.type) || /\.pdf$/i.test(f.name)
                const { datos, nombre } = await archivoABase64(f, { reducirImagenes: true })
                const bytes = Math.floor((datos.length * 3) / 4)
                if (bytes > MAX_BYTES) { problema = `«${f.name}» pesa ${tamanoLegible(bytes)}: el máximo es 4 MB.`; continue }
                nuevas.push({ id: `${Date.now()}-${nuevas.length}-${fotos.length}`, nombre, datos, bytes, esPdf, vista: esPdf ? "" : URL.createObjectURL(f) })
            } catch (_err) { problema = `No se pudo leer «${f.name}».` }
        }
        if (lista.length > caben) problema = problema || `Solo caben ${MAX} imágenes en total.`
        setFotos((p) => [...p, ...nuevas])
        setLeyendo(false)
        if (problema) setError(problema)
    }
    const quitar = (id) => setFotos((p) => { const f = p.find((x) => x.id === id); if (f && f.vista) URL.revokeObjectURL(f.vista); return p.filter((x) => x.id !== id) })

    const montoNum = Number(String(monto).replace(",", "."))
    const montoMal = monto !== "" && (!Number.isFinite(montoNum) || montoNum < 0)
    const confirmar = async () => {
        if (montoMal) { setError("El valor devuelto no es válido."); return }
        if (notificar && !tieneCorreo) { setError("La solicitud no tiene un correo válido."); return }
        setGuardando(true); setError("")
        const r = await onConfirmar({ nota, monto: monto === "" ? null : montoNum, mensaje: notificar ? mensaje : "", notificar, comprobantes: fotos.map((f) => ({ nombre: f.nombre, datos: f.datos })) })
        if (r !== true) { setError(typeof r === "string" ? r : "No se pudo completar. Inténtalo de nuevo."); setGuardando(false) }
    }

    return (
        <Dialog open onClose={(_e, m) => { if (!guardando && m !== "backdropClick") onCerrar() }} fullWidth maxWidth="sm" scroll="paper">
            <DialogTitle>{yaResuelta ? "Aviso y comprobante de la devolución" : `Marcar ${s.codigo} como Resuelto`}</DialogTitle>
            <DialogContent dividers>
                <Typography variant="body2" color="text.secondary" mb={2}>
                    {yaResuelta
                        ? "Esta solicitud ya está resuelta. Aquí puedes agregar la imagen del comprobante y avisarle (o volver a avisarle) al cliente."
                        : "Confirma el valor devuelto y, si quieres, adjunta la imagen del comprobante y avisa al cliente por correo."}
                </Typography>
                {error ? <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert> : null}

                <Box display="flex" gap={1.5} flexWrap="wrap" mb={2}>
                    <TextField size="small" label="Valor devuelto" value={monto} onChange={(e) => setMonto(e.target.value)} error={montoMal} sx={{ width: 190 }}
                        InputProps={{ startAdornment: <InputAdornment position="start">USD $</InputAdornment> }} inputProps={{ inputMode: "decimal" }}
                        helperText={s.total_pagado ? `Entradas $${Number(s.valor).toFixed(2)} · pagó $${Number(s.total_pagado).toFixed(2)}` : " "} />
                    <TextField size="small" label="Nota interna (ej. N° de transferencia)" value={nota} onChange={(e) => setNota(e.target.value)} inputProps={{ maxLength: 500 }} sx={{ flex: 1, minWidth: 220 }} />
                </Box>

                <Typography variant="subtitle2" mb={0.5}>Comprobante de la devolución</Typography>
                <Box display="flex" gap={1.25} flexWrap="wrap" alignItems="stretch" mb={0.5}>
                    {previas ? <Box sx={{ width: 112, minHeight: 84, border: "1px dashed", borderColor: "divider", borderRadius: 1, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", p: 1 }}><Typography variant="caption" color="text.secondary">{previas} ya guardado{previas === 1 ? "" : "s"}</Typography></Box> : null}
                    {fotos.map((f) => (
                        <Box key={f.id} sx={{ position: "relative", width: 112, height: 84, borderRadius: 1, overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "action.hover", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {f.vista ? <img src={f.vista} alt={f.nombre} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <PictureAsPdfOutlinedIcon color="action" />}
                            <Tooltip title="Quitar"><IconButton size="small" onClick={() => quitar(f.id)} aria-label={`Quitar ${f.nombre}`} sx={{ position: "absolute", top: 2, right: 2, bgcolor: "background.paper", "&:hover": { bgcolor: "background.paper" } }}><CloseIcon sx={{ fontSize: 14 }} /></IconButton></Tooltip>
                        </Box>
                    ))}
                    {caben > 0 ? (
                        <Button variant="outlined" onClick={() => entrada.current && entrada.current.click()} disabled={leyendo || guardando}
                            sx={{ width: 112, height: 84, flexDirection: "column", gap: 0.25, textTransform: "none", lineHeight: 1.2 }}>
                            <AddPhotoAlternateOutlinedIcon /> <span style={{ fontSize: 12 }}>{leyendo ? "Preparando…" : "Agregar imagen"}</span>
                        </Button>
                    ) : null}
                    <input ref={entrada} type="file" hidden multiple accept={ACEPTA} onChange={elegir} />
                </Box>
                <Typography variant="caption" color="text.secondary" display="block" mb={2}>Opcional. Foto o captura de la transferencia (JPG, PNG, WEBP o PDF, hasta 4 MB, máximo {MAX}). El cliente la ve en un enlace privado.</Typography>

                <FormControlLabel control={<Checkbox checked={notificar} disabled={!tieneCorreo} onChange={(e) => setNotificar(e.target.checked)} />}
                    label={<span>Avisar al cliente por correo{tieneCorreo ? <> a <b>{s.email}</b></> : " (no tiene correo)"}</span>} />
                {s.res_correo_estado ? <Typography variant="caption" color="text.secondary" display="block" ml={4} mt={-0.5}>Último aviso: {s.res_correo_estado === "Enviado" ? "enviado" : s.res_correo_estado === "Pendiente" ? "enviándose" : "falló"}.</Typography> : null}
                {notificar ? (
                    <Box ml={4} mt={1}>
                        <TextField fullWidth size="small" multiline minRows={2} label="Mensaje para el cliente (opcional)" value={mensaje} onChange={(e) => setMensaje(e.target.value)} inputProps={{ maxLength: 500 }} />
                        <Box sx={{ mt: 1.25, p: 1.5, bgcolor: "action.hover", borderRadius: 1 }}>
                            <Typography variant="caption" color="text.secondary" display="block">Así lo verá:</Typography>
                            <Typography variant="body2" fontWeight={700}>Ya realizamos tu devolución</Typography>
                            <Typography variant="body2">Valor devuelto: <b>$ {Number.isFinite(montoNum) && monto !== "" ? montoNum.toFixed(2) : Number(s.valor || 0).toFixed(2)}</b> a tu cuenta de {s.banco}.</Typography>
                            {fotos.length || previas ? <Typography variant="body2">Botón «Ver comprobante» con la imagen que adjuntaste.</Typography> : <Typography variant="caption" color="text.secondary">Sin imagen, el correo no lleva el botón del comprobante.</Typography>}
                        </Box>
                    </Box>
                ) : null}
            </DialogContent>
            <DialogActions>
                <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
                <Button variant="contained" color="success" disableElevation onClick={confirmar} disabled={guardando || leyendo}>
                    {guardando ? "Guardando…" : yaResuelta ? (notificar ? "Guardar y enviar aviso" : "Guardar") : (notificar ? "Resolver y avisar" : "Marcar como resuelto")}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
