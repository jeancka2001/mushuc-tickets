import { useRef, useState } from "react";
import {
    Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField, Tooltip, Typography,
} from "@mui/material";
import { BlobVistaActa, GuardarActa, mensajeDevolucion } from "utils/DevolucionQuery";
import VisorArchivo from "./VisorArchivo";

/* Editor de un acta que se llena sola: el texto lleva marcadores {{nombre}}, {{valor_devolucion}}... que el sistema reemplaza con los datos de
   cada cliente al armar su PDF. Aqui tambien se configura por evento: ciudad, artista, motivo, que valor se devuelve y si hay un acta por orden. */

const VACIA = { texto: "", ciudad: "", artista: "", motivo: "Reprogramado", valor: "subtotal", ordenes: "por_orden", membrete: true }

export default function ActaEditor({ codigoEvento, doc, duplicar, modelo, marcadores, esAdmin, solicitudId, onCerrar, onGuardado }) {
    const nuevo = !doc || duplicar
    const [nombre, setNombre] = useState(doc ? (duplicar ? `${doc.nombre} (copia)` : doc.nombre) : "Acta de devolución")
    const [general, setGeneral] = useState(!!doc?.general && !duplicar)
    const [cfg, setCfg] = useState(() => ({ ...VACIA, ...(doc?.acta || {}), texto: doc?.acta?.texto || modelo || "" }))
    const [guardando, setGuardando] = useState(false)
    const [aviso, setAviso] = useState(null)
    const [vista, setVista] = useState(0)
    const area = useRef(null)

    const cambiar = (k, v) => setCfg((p) => ({ ...p, [k]: v }))
    const insertar = (clave) => {
        const marca = `{{${clave}}}`
        const el = area.current
        if (!el) { cambiar("texto", `${cfg.texto}${marca}`); return }
        const a = el.selectionStart; const b = el.selectionEnd
        cambiar("texto", cfg.texto.slice(0, a) + marca + cfg.texto.slice(b))
        setTimeout(() => { el.focus(); el.setSelectionRange(a + marca.length, a + marca.length) }, 0)
    }
    // Negrita: envuelve lo seleccionado con ** (si no hay seleccion, deja ** ** para escribir en medio); si ya estaba en negrita, la quita
    const negrita = () => {
        const el = area.current
        if (!el) return
        const a = el.selectionStart; const b = el.selectionEnd
        const t = cfg.texto
        const yaNegrita = a >= 2 && t.slice(a - 2, a) === "**" && t.slice(b, b + 2) === "**"
        const nuevo = yaNegrita ? t.slice(0, a - 2) + t.slice(a, b) + t.slice(b + 2) : t.slice(0, a) + "**" + t.slice(a, b) + "**" + t.slice(b)
        const ini = yaNegrita ? a - 2 : a + 2
        cambiar("texto", nuevo)
        setTimeout(() => { el.focus(); el.setSelectionRange(ini, ini + (b - a)) }, 0)
    }
    const guardar = async () => {
        if (!nombre.trim()) { setAviso("Ponle un nombre al documento."); return }
        if (!cfg.texto.trim()) { setAviso("El texto del documento está vacío."); return }
        setGuardando(true); setAviso(null)
        try {
            const r = await GuardarActa(codigoEvento, { id: nuevo ? undefined : doc.id, nombre, general, config: cfg })
            if (!r.success) { setAviso(r.message || "No se pudo guardar"); setGuardando(false); return }
            onGuardado(nuevo ? "Acta creada." : "Acta guardada.")
        } catch (e) { setAviso(mensajeDevolucion(e, "No se pudo guardar el acta")); setGuardando(false) }
    }
    const paraVisor = vista ? [{ clave: `vista${vista}`, nombre: `${nombre || "Acta"}.pdf`, tipo: "application/pdf", detalle: solicitudId ? "Con los datos de la solicitud elegida" : "Con datos de ejemplo", cargar: () => BlobVistaActa(codigoEvento, nombre, cfg, solicitudId) }] : []
    const sinMarcas = cfg.texto.length > 0 && !/\{\{\s*[a-z_]+\s*\}\}/i.test(cfg.texto)

    return (
        <>
            <Dialog open onClose={(_e, m) => { if (!guardando && m !== "backdropClick") onCerrar() }} fullWidth maxWidth="md" scroll="paper">
                <DialogTitle>{nuevo ? "Nueva acta con datos automáticos" : "Editar acta"}</DialogTitle>
                <DialogContent dividers>
                    <Typography variant="body2" color="text.secondary" mb={1.5}>
                        Escribe el texto del documento y usa los <b>marcadores</b> donde deba ir un dato del cliente: al descargarlo, el sistema los reemplaza por su nombre, cédula, valores, etc. y arma un PDF con el membrete de Mushuc Ticket.
                    </Typography>
                    {aviso ? <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setAviso(null)}>{aviso}</Alert> : null}

                    <Box display="flex" gap={1.5} flexWrap="wrap" mb={1.5}>
                        <TextField size="small" label="Nombre del documento" value={nombre} onChange={(e) => setNombre(e.target.value)} sx={{ flex: "1 1 260px" }} inputProps={{ maxLength: 100 }} />
                        {esAdmin ? <FormControlLabel control={<Checkbox size="small" checked={general} disabled={!nuevo} onChange={(e) => setGeneral(e.target.checked)} />} label={<Typography variant="body2">Para todos los eventos</Typography>} /> : null}
                    </Box>

                    <Typography variant="subtitle2" mb={0.5}>Datos de este evento</Typography>
                    <Box display="grid" gap={1.5} mb={2} sx={{ gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                        <TextField size="small" label="Ciudad ({{ciudad}})" value={cfg.ciudad} onChange={(e) => cambiar("ciudad", e.target.value)} inputProps={{ maxLength: 80 }} />
                        <TextField size="small" label="Artista ({{artista}})" value={cfg.artista} onChange={(e) => cambiar("artista", e.target.value)} helperText="Si lo dejas vacío se usa el nombre del evento" inputProps={{ maxLength: 120 }} />
                        <TextField size="small" label="Motivo ({{motivo}})" value={cfg.motivo} onChange={(e) => cambiar("motivo", e.target.value)} helperText="Ej.: Reprogramado, Cancelado" inputProps={{ maxLength: 120 }} />
                        <TextField select size="small" label="Valor que se devuelve" value={cfg.valor} onChange={(e) => cambiar("valor", e.target.value)} helperText="Sale en {{valor_devolucion}} y en letras">
                            <MenuItem value="subtotal">Solo el subtotal de las entradas (sin comisiones)</MenuItem>
                            <MenuItem value="total">Todo lo que pagó (con comisiones)</MenuItem>
                        </TextField>
                        <TextField select size="small" label="Si el cliente tiene varias órdenes" value={cfg.ordenes} onChange={(e) => cambiar("ordenes", e.target.value)} helperText="Con una sola orden no cambia nada">
                            <MenuItem value="por_orden">Un acta por cada orden de compra</MenuItem>
                            <MenuItem value="una">Una sola acta con todas (valores sumados)</MenuItem>
                        </TextField>
                        <FormControlLabel control={<Checkbox size="small" checked={cfg.membrete !== false} onChange={(e) => cambiar("membrete", e.target.checked)} />} label={<Typography variant="body2">Con membrete de Mushuc Ticket (cabecera y pie)</Typography>} />
                    </Box>

                    <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} mb={0.5}>
                        <Typography variant="subtitle2">Texto del documento</Typography>
                        <Box display="flex" gap={0.5}>
                            <Tooltip title="Selecciona un texto y pulsa para ponerlo en negrita (queda entre **dos asteriscos**)"><Button size="small" variant="outlined" onClick={negrita} sx={{ minWidth: 36, fontWeight: 800 }} aria-label="Negrita">B</Button></Tooltip>
                            <Button size="small" onClick={() => { if (!cfg.texto.trim() || window.confirm("Se reemplaza el texto actual por el modelo de acta. ¿Continuar?")) cambiar("texto", modelo || "") }}>Usar el modelo de acta</Button>
                        </Box>
                    </Box>
                    <Box display="flex" gap={0.5} flexWrap="wrap" mb={1} aria-label="Marcadores disponibles">
                        {(marcadores || []).map((m) => (
                            <Tooltip key={m.clave} title={m.ayuda}><Chip size="small" variant="outlined" clickable label={`{{${m.clave}}}`} onClick={() => insertar(m.clave)} /></Tooltip>
                        ))}
                    </Box>
                    <TextField fullWidth multiline minRows={12} maxRows={22} value={cfg.texto} onChange={(e) => cambiar("texto", e.target.value)} inputRef={area}
                        inputProps={{ maxLength: 20000, style: { fontFamily: "Consolas, monospace", fontSize: 13 } }} />
                    <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                        Toca un marcador para insertarlo donde está el cursor. Formato: <code># Título</code> (centrado), <code>## Subtítulo</code> (negrita), <code>- punto</code> (viñeta), <code>**palabra**</code> (negrita, también sirve con un marcador: <code>{"**{{nombre}}**"}</code>), <code>---pagina---</code> (salto de página); una línea en blanco separa los párrafos.
                    </Typography>
                    {sinMarcas ? <Alert severity="warning" sx={{ mt: 1 }}>El texto no tiene ningún marcador: todos los clientes recibirían el mismo documento.</Alert> : null}
                </DialogContent>
                <DialogActions>
                    <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
                    <Button onClick={() => setVista((v) => v + 1)} disabled={guardando || !cfg.texto.trim()}>{solicitudId ? "Vista previa con la solicitud elegida" : "Vista previa (datos de ejemplo)"}</Button>
                    <Button variant="contained" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
                </DialogActions>
            </Dialog>
            {vista ? <VisorArchivo archivos={paraVisor} indice={0} onIndice={() => {}} onCerrar={() => setVista(0)} /> : null}
        </>
    )
}
