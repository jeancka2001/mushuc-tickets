import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, Paper, Switch, TextField, Typography } from "@mui/material";
import { DocsPlantillas, EnviarDocumentos, GuardarAutoDocs, mensajeDevolucion } from "utils/DevolucionQuery";
import { POR_ATENDER } from "./reporte";

/* Envio automatico del evento: apenas el cliente registra su solicitud, recibe por correo los documentos elegidos aqui,
   con el enlace para devolverlos firmados. Tambien permite mandarselos de una vez a quienes ya la habian registrado. */

const MAX_DE_UNA_VEZ = 300

export default function AutoDocumentos({ codigoEvento, auto, solicitudes, version, onAdministrarDocumentos, onGuardado, onMensaje }) {
    const [plantillas, setPlantillas] = useState(null)
    const [activo, setActivo] = useState(!!auto?.activo)
    const [elegidos, setElegidos] = useState(auto?.documentos || [])
    const [mensaje, setMensaje] = useState(auto?.mensaje || "")
    const [ocupado, setOcupado] = useState("")

    useEffect(() => {
        let vigente = true
        DocsPlantillas(codigoEvento).then((r) => vigente && setPlantillas(r?.data || [])).catch(() => vigente && setPlantillas([]))
        return () => { vigente = false }
    }, [codigoEvento, version])

    if (!auto?.disponible) {
        return <Alert severity="info" sx={{ mb: 3, maxWidth: 760 }}>Para enviar los documentos automáticamente falta correr la migración 2026-12-02-devoluciones-envio-automatico.sql en la base de datos.</Alert>
    }

    const validos = (plantillas || []).filter((p) => elegidos.includes(p.id)).map((p) => p.id)
    const igual = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
    const cambios = activo !== auto.activo || mensaje !== auto.mensaje || (plantillas !== null && !igual(validos, auto.documentos))
    // A quienes aun no se les ha enviado nada (las de cuenta ajena se revisan y envian a mano)
    const sinEnviar = (solicitudes || []).filter((s) => POR_ATENDER.includes(s.estado) && !s.docs_estado && !s.titular_distinto)

    const guardar = async () => {
        setOcupado("guardar")
        try {
            const r = await GuardarAutoDocs(codigoEvento, { activo, documentos: validos, mensaje })
            if (!r?.success) { onMensaje({ tipo: "error", texto: r?.message || "No se pudo guardar" }); return }
            onGuardado(r.auto)
            onMensaje({ tipo: "success", texto: r.auto.activo ? "Envío automático activado." : "Envío automático guardado (apagado)." })
        } catch (err) {
            onMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo guardar") })
        } finally {
            setOcupado("")
        }
    }

    const enviarPendientes = async () => {
        const ids = sinEnviar.slice(0, MAX_DE_UNA_VEZ).map((s) => s.id)
        if (!window.confirm(`Se enviará un correo con ${validos.length} documento(s) a ${ids.length} cliente(s). ¿Continuar?`)) return
        setOcupado("enviar")
        try {
            const r = await EnviarDocumentos(codigoEvento, ids, validos, mensaje)
            onMensaje(r?.success ? { tipo: "success", texto: `Enviando documentos a ${r.enviando} cliente(s).` } : { tipo: "error", texto: r?.message || "No se pudo enviar" })
            if (r?.success) onGuardado(null)
        } catch (err) {
            onMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo enviar") })
        } finally {
            setOcupado("")
        }
    }

    return (
        <Paper variant="outlined" sx={{ p: 2, mb: 3, maxWidth: 760 }}>
            <Typography variant="h6" gutterBottom>Envío automático de documentos</Typography>
            <FormControlLabel control={<Switch checked={activo} onChange={(e) => setActivo(e.target.checked)} />}
                label={activo ? "Activado: al enviar sus datos, el cliente recibe los documentos para firmar" : "Apagado: los documentos se envían a mano"} />
            <Typography variant="body2" fontWeight={600} mt={1}>Documentos que se envían</Typography>
            {plantillas === null ? <Typography variant="body2" color="text.secondary">Cargando…</Typography>
                : !plantillas.length ? <Alert severity="warning" sx={{ mt: 0.5 }}>Todavía no hay documentos para firmar. Súbelos o créalos primero.</Alert>
                    : plantillas.map((p) => (
                        <FormControlLabel key={p.id} sx={{ display: "block" }} label={`${p.nombre}${p.general ? " (para todos los eventos)" : ""}`}
                            control={<Checkbox size="small" checked={elegidos.includes(p.id)} onChange={() => setElegidos((x) => (x.includes(p.id) ? x.filter((i) => i !== p.id) : [...x, p.id]))} />} />
                    ))}
            <Button size="small" onClick={onAdministrarDocumentos} sx={{ mt: 0.5 }}>Subir o crear documentos</Button>
            <TextField fullWidth size="small" multiline minRows={2} label="Mensaje en el correo (opcional)" value={mensaje} onChange={(e) => setMensaje(e.target.value)} inputProps={{ maxLength: 1000 }} sx={{ mt: 1.5 }} />
            <Alert severity="info" sx={{ mt: 1.5 }}>Si la cuenta para devolver es de otra persona, no se envía solo: queda anotado para que lo revises y lo mandes a mano.</Alert>
            <Box display="flex" gap={1.5} mt={2} flexWrap="wrap">
                <Button variant="contained" onClick={guardar} disabled={!!ocupado || !cambios || (activo && !validos.length)}>{ocupado === "guardar" ? "Guardando…" : "Guardar"}</Button>
                {sinEnviar.length ? (
                    <Button variant="outlined" onClick={enviarPendientes} disabled={!!ocupado || !validos.length}>
                        {ocupado === "enviar" ? "Enviando…" : `Enviar ahora a las ${Math.min(sinEnviar.length, MAX_DE_UNA_VEZ)} sin documentos`}
                    </Button>
                ) : null}
            </Box>
        </Paper>
    )
}
