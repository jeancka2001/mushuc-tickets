import { useEffect, useState } from "react";
import { Alert, Box, Card, CardContent, Chip, FormControlLabel, Switch, Typography } from "@mui/material";
import { AprobacionAutomaticaCasa593, GuardarAprobacionAutomaticaCasa593 } from "utils/Casa593AdminQuery";

// Interruptor de la aprobacion automatica de transferencias (Casa 593 -> Comisiones). Apagada por defecto: el comprobante se
// lee con el OCR pero siempre lo aprueba una persona. Encendida, se aprueba sola solo si TODAS las validaciones pasan.
export default function AprobacionAutomatica({ notificar }) {
    const [estado, setEstado] = useState(null);
    const [error, setError] = useState(null);
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        AprobacionAutomaticaCasa593()
            .then((r) => (r?.success ? setEstado(r) : setError(r?.message || "No se pudo ver la aprobación automática")))
            .catch(() => setError("No se pudo ver la aprobación automática"));
    }, []);

    if (error) return <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>;
    if (!estado) return null;

    const cambiar = async (activo) => {
        const aviso = activo
            ? "¿Encender la aprobación automática?\nLas transferencias cuyo comprobante pase TODAS las validaciones se aprobarán y acreditarán solas, sin que las revise una persona."
            : "¿Apagar la aprobación automática?\nTodos los comprobantes quedarán en revisión hasta que una persona los apruebe.";
        if (!window.confirm(aviso)) return;
        setGuardando(true);
        try {
            const r = await GuardarAprobacionAutomaticaCasa593(activo);
            if (r?.success) { setEstado(r); notificar(r.message, activo ? "warning" : "success"); }
            else notificar(r?.message || "No se pudo cambiar", "warning");
        } catch (_e) {
            notificar("No se pudo cambiar la aprobación automática", "error");
        } finally {
            setGuardando(false);
        }
    };

    const t = estado.topes || {};
    return (
        <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
                <Box display="flex" alignItems="center" gap={1} flexWrap="wrap" mb={1}>
                    <Typography variant="subtitle1">Transferencias: aprobación automática del comprobante</Typography>
                    <Chip size="small" color={estado.activo ? "success" : "default"} label={estado.activo ? "Encendida" : "Apagada"} />
                </Box>
                <FormControlLabel
                    control={<Switch checked={!!estado.activo} disabled={guardando} onChange={(e) => cambiar(e.target.checked)} inputProps={{ "aria-label": "Aprobación automática" }} />}
                    label={estado.activo ? "Los comprobantes válidos se aprueban solos" : "Todos los comprobantes los aprueba una persona"}
                />
                {estado.porServidor ? (
                    <Alert severity="info" sx={{ mt: 1 }}>Está encendida desde el servidor (CASA593_TRANSFERENCIA_AUTO). Para apagarla hay que quitarla allá.</Alert>
                ) : null}
                <Typography variant="body2" color="text.secondary" mt={1}>
                    Se aprueba sola solo si el monto coincide exacto y no pasa de <b>${Number(t.maxUsd || 0).toFixed(2)}</b>; la cuenta destino es nuestra
                    ({(t.bancos || []).join(" o ").toLowerCase()}); el banco que envía es de esos mismos bancos; la fecha es posterior a la compra; el número de comprobante
                    no está repetido (en otra orden ni en una compra de tickets); la foto no se usó antes y el cliente no pasó de <b>{t.maxPorDia}</b> aprobaciones automáticas en el día.
                    Si algo falla, queda en revisión. Las aprobadas solas se marcan <b>auto</b> en Órdenes.
                </Typography>
            </CardContent>
        </Card>
    );
}
