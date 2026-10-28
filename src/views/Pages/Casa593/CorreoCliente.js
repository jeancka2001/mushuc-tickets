import { useEffect, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from "@mui/material";
import { EnviarCorreoCasa593 } from "utils/Casa593AdminQuery";
import { textoPedirComprobanteRepetido, textoPedirDiferencia } from "./comunes";

// Plantillas del correo. El texto se puede editar antes de enviar.
// Cada una devuelve { asunto, mensaje }; diferencia / repetido solo aparecen cuando aplican a la orden.
export const plantillasCorreo = ({ nombre, ordenId, diferencia, repetido, paquete, monto }) => {
    const lista = [];
    if (diferencia) lista.push({ clave: "diferencia", texto: "Pagó menos de lo pedido",
        asunto: `Orden ${ordenId} de La Casa 593: falta parte del pago`, mensaje: textoPedirDiferencia({ nombre, ordenId, ...diferencia }) });
    if (repetido) lista.push({ clave: "repetido", texto: "Comprobante repetido",
        asunto: `Orden ${ordenId} de La Casa 593: necesitamos tu comprobante`, mensaje: textoPedirComprobanteRepetido({ nombre, ordenId, numero: repetido.numero, paquete, monto }) });
    lista.push({ clave: "libre", texto: "Mensaje libre", asunto: `Tu orden ${ordenId} de La Casa 593`,
        mensaje: `Hola${nombre ? ` ${String(nombre).trim().split(/\s+/)[0]}` : ""}, te escribimos por tu orden ${ordenId} de La Casa 593.\n\n` });
    return lista;
};

// Envia el correo desde el servidor (el destinatario sale de la orden) y muestra SI SALIO o por que no.
// onEnviado: se llama cuando salio, para refrescar el detalle (queda un comentario "Correo enviado a ...").
export default function CorreoCliente({ abierto, onClose, ordenId, correo, nombre, diferencia, repetido, paquete, monto, onEnviado }) {
    const plantillas = plantillasCorreo({ nombre, ordenId, diferencia, repetido, paquete, monto });
    const [clave, setClave] = useState(plantillas[0].clave);
    const [asunto, setAsunto] = useState(plantillas[0].asunto);
    const [mensaje, setMensaje] = useState(plantillas[0].mensaje);
    const [enviando, setEnviando] = useState(false);
    const [resultado, setResultado] = useState(null);
    useEffect(() => {
        if (!abierto) return;
        const p = plantillasCorreo({ nombre, ordenId, diferencia, repetido, paquete, monto });
        setClave(p[0].clave); setAsunto(p[0].asunto); setMensaje(p[0].mensaje); setResultado(null);
    }, [abierto, ordenId]);
    const elegir = (c) => {
        const p = plantillas.find((x) => x.clave === c);
        setClave(c); setAsunto(p.asunto); setMensaje(p.mensaje); setResultado(null);
    };
    const enviar = async () => {
        setEnviando(true);
        setResultado(null);
        try {
            const r = await EnviarCorreoCasa593(ordenId, asunto.trim(), mensaje.trim());
            setResultado({ ok: !!r?.success, texto: r?.message || (r?.success ? "Correo enviado" : "No se pudo enviar el correo") });
            if (r?.success && onEnviado) onEnviado(ordenId);
        } catch (_e) {
            setResultado({ ok: false, texto: "No se pudo enviar el correo: no hay conexión con el servidor" });
        } finally {
            setEnviando(false);
        }
    };
    const enviado = resultado?.ok;
    return (
        <Dialog open={!!abierto} onClose={enviando ? undefined : onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogTitle>Enviar correo al cliente</DialogTitle>
            <DialogContent dividers>
                <Typography variant="body2" color="text.secondary" mb={2}>
                    Se envía desde el sistema (infotickets@t-ickets.com) a <b>{correo}</b>. Queda un comentario en la orden con el resultado.
                </Typography>
                {plantillas.length > 1 ? (
                    <TextField select fullWidth size="small" label="Mensaje" value={clave} onChange={(e) => elegir(e.target.value)} sx={{ mb: 2 }} disabled={enviando || enviado}>
                        {plantillas.map((p) => <MenuItem key={p.clave} value={p.clave}>{p.texto}</MenuItem>)}
                    </TextField>
                ) : null}
                <TextField fullWidth size="small" label="Asunto" value={asunto} inputProps={{ maxLength: 150 }} onChange={(e) => setAsunto(e.target.value)} sx={{ mb: 2 }} disabled={enviando || enviado} />
                <TextField fullWidth multiline minRows={6} size="small" label="Mensaje" value={mensaje} inputProps={{ maxLength: 1500 }} onChange={(e) => setMensaje(e.target.value)} disabled={enviando || enviado} />
                <Box mt={1.5}>
                    {resultado ? <Alert severity={resultado.ok ? "success" : "error"}>{resultado.ok ? `✓ ${resultado.texto}` : resultado.texto}</Alert> : null}
                </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 1.5 }}>
                <Button onClick={onClose} disabled={enviando}>{enviado ? "Cerrar" : "Cancelar"}</Button>
                {!enviado ? (
                    <Button variant="contained" disabled={enviando || asunto.trim().length < 3 || mensaje.trim().length < 10} onClick={enviar}>
                        {enviando ? "Enviando..." : "Enviar correo"}
                    </Button>
                ) : null}
            </DialogActions>
        </Dialog>
    );
}
