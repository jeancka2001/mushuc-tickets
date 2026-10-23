import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, Chip, FormControlLabel, Switch, TextField, Typography } from "@mui/material";
import { GuardarTiktokGeneral } from "utils/MetaPixelQuery";

/* Ajustes > Pixeles > Pixel general de TikTok: recibe toda la pagina (todos los conciertos), como el pixel general
   de Meta. Los pixeles de TikTok de un organizador van en "Pixeles por concierto". No usa token. */
export default function TiktokGeneral({ tiktok, notificar, onGuardado }) {
    const t = tiktok || {};
    const [activo, setActivo] = useState(false);
    const [pixelId, setPixelId] = useState("");
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        setActivo(!!t.activo && !!t.pixelId);
        setPixelId(t.origen === "ajustes" ? (t.pixelId || "") : "");
    }, [t.activo, t.pixelId, t.origen]);

    const guardar = async () => {
        setGuardando(true);
        try {
            const r = await GuardarTiktokGeneral({ activo, pixelId: pixelId.trim() });
            if (r?.success) {
                notificar(r.message);
                if (onGuardado) await onGuardado();
            } else {
                notificar(r?.message || "No se pudo guardar", "bg-warning", "Revisa los datos");
            }
        } catch (_e) {
            notificar("No se pudo guardar", "bg-danger", "Error");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <>
            <Typography variant="subtitle1" mb={1}>Pixel general de TikTok (recibe todos los conciertos)</Typography>
            <Card variant="outlined" sx={{ mb: 2 }}>
                <CardContent>
                    {t.migracion === false ? (
                        <Alert severity="warning" sx={{ mb: 2 }}>
                            Falta la actualización de la base de datos <b>2026-10-23-tiktok-general</b>.
                        </Alert>
                    ) : null}
                    <Box mb={1}>
                        <Chip label={t.funcionando ? "TikTok general: funcionando" : "TikTok general: apagado"} color={t.funcionando ? "success" : "default"} />
                    </Box>
                    <FormControlLabel
                        control={<Switch checked={activo} onChange={(ev) => setActivo(ev.target.checked)} />}
                        label={activo ? "Activado" : "Desactivado (el pixel general de TikTok no se carga)"}
                    />
                    <TextField
                        label="ID del pixel general de TikTok" fullWidth margin="normal" size="small"
                        value={pixelId} onChange={(ev) => setPixelId(ev.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())}
                        helperText={t.origen === "servidor" && !pixelId
                            ? `Vacío: se usa el del servidor (${t.pixelId}).`
                            : "Letras y números (ej. DBCJ7GRC77U0O9VIJ5N0). Lo copias de TikTok Ads Manager → Herramientas → Eventos."}
                    />
                    <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                        Recibe la visita, ver un concierto, pasar a pagar, el método de pago y la orden registrada de toda la página.
                        Revísalo con la extensión "TikTok Pixel Helper". No necesita token.
                    </Typography>
                    <Button variant="contained" onClick={guardar} disabled={guardando || t.migracion === false}>
                        {guardando ? "Guardando..." : "Guardar TikTok"}
                    </Button>
                </CardContent>
            </Card>
        </>
    );
}
