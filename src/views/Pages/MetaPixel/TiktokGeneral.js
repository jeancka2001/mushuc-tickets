import { useEffect, useState } from "react";
import {
    Alert, Box, Button, Card, CardContent, Checkbox, Chip, FormControlLabel, IconButton, InputAdornment, Switch, TextField, Typography,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { GuardarTiktokGeneral, ProbarTiktokGeneral } from "utils/MetaPixelQuery";

/* Ajustes > Pixeles > Pixel general de TikTok: recibe toda la pagina (todos los conciertos), como el pixel general
   de Meta. Con el token de la Events API, el servidor tambien le avisa la COMPRA PAGADA (cualquier metodo de pago),
   aunque el cliente ya haya cerrado la pagina. El token nunca se vuelve a mostrar (solo sus ultimos 4 caracteres). */
export default function TiktokGeneral({ tiktok, notificar, onGuardado }) {
    const t = tiktok || {};
    const [activo, setActivo] = useState(false);
    const [pixelId, setPixelId] = useState("");
    const [token, setToken] = useState("");
    const [verToken, setVerToken] = useState(false);
    const [borrarToken, setBorrarToken] = useState(false);
    const [testEventCode, setTestEventCode] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [probando, setProbando] = useState(false);
    const [prueba, setPrueba] = useState(null);

    useEffect(() => {
        setActivo(!!t.activo && !!t.pixelId);
        setPixelId(t.origen === "ajustes" ? (t.pixelId || "") : "");
        setToken("");
        setBorrarToken(false);
        setTestEventCode(t.testEventCode || "");
    }, [t.activo, t.pixelId, t.origen, t.testEventCode, t.tokenFinal]);

    const guardar = async () => {
        setGuardando(true);
        try {
            const datos = { activo, pixelId: pixelId.trim() };
            // Token y codigo de prueba solo si la base de datos ya tiene sus columnas (si no, se guarda como antes)
            if (t.migracionToken) Object.assign(datos, { token: token.trim(), borrarToken, testEventCode: testEventCode.trim() });
            const r = await GuardarTiktokGeneral(datos);
            if (r?.success) {
                notificar(r.message);
                setPrueba(null);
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

    const probar = async () => {
        setProbando(true);
        setPrueba(null);
        try {
            const r = await ProbarTiktokGeneral();
            setPrueba({ ok: !!r?.success, mensaje: r?.message || "Sin respuesta" });
        } catch (_e) {
            setPrueba({ ok: false, mensaje: "No se pudo probar la conexión" });
        } finally {
            setProbando(false);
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
                    <Box display="flex" gap={1} flexWrap="wrap" mb={1}>
                        <Chip label={t.funcionando ? "TikTok general: funcionando" : "TikTok general: apagado"} color={t.funcionando ? "success" : "default"} />
                        <Chip label={t.comprasFuncionando ? "Compras pagadas a TikTok: funcionando" : "Compras pagadas a TikTok: falta el token"}
                            color={t.comprasFuncionando ? "success" : "default"} />
                        {t.testEventCode ? <Chip label="Modo prueba" color="warning" /> : null}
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

                    {t.migracionToken === false ? (
                        <Alert severity="info" sx={{ my: 1 }}>
                            Para agregar el token de TikTok (compras pagadas) falta la actualización de la base de datos <b>2026-10-23-tiktok-events-api</b>.
                        </Alert>
                    ) : (
                        <>
                            <TextField
                                label="Token de la Events API de TikTok (opcional)" fullWidth margin="normal" size="small"
                                type={verToken ? "text" : "password"} autoComplete="off"
                                value={token} onChange={(ev) => setToken(ev.target.value.trim())} disabled={borrarToken}
                                placeholder={t.tieneToken ? `Hay un token guardado (termina en …${t.tokenFinal})` : "Pega aquí el token"}
                                helperText={t.tieneToken
                                    ? "Déjalo vacío para mantener el que ya está. Por seguridad no se vuelve a mostrar."
                                    : "Con el token, TikTok también recibe la compra pagada aunque el cliente ya cerró la página. En TikTok: el pixel → Settings → Events API → Generate access token."}
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton size="small" onClick={() => setVerToken((v) => !v)} aria-label={verToken ? "Ocultar token de TikTok" : "Ver token de TikTok"}>
                                                {verToken ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                }}
                            />
                            {t.tokenOrigen === "ajustes" ? (
                                <FormControlLabel
                                    control={<Checkbox checked={borrarToken} onChange={(ev) => { setBorrarToken(ev.target.checked); setToken(""); }} />}
                                    label="Borrar el token de TikTok guardado aquí"
                                />
                            ) : null}
                            <TextField
                                label="Código de prueba de TikTok (opcional)" fullWidth margin="normal" size="small"
                                value={testEventCode} onChange={(ev) => setTestEventCode(ev.target.value.trim())}
                                helperText={"Está en la pestaña \"Test events\" del pixel en TikTok. Úsalo solo mientras pruebas."}
                            />
                            {testEventCode ? (
                                <Alert severity="warning" sx={{ mb: 1 }}>
                                    Con el código de prueba puesto, las compras pagadas se envían a TikTok como <b>prueba</b>. Bórralo y guarda cuando termines.
                                </Alert>
                            ) : null}
                        </>
                    )}

                    <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                        Recibe la visita, ver un concierto, pasar a pagar, el método de pago, la orden registrada y la compra pagada
                        (desde la página si el cliente sigue ahí; con token, también desde el servidor). Revísalo con "TikTok Pixel Helper".
                    </Typography>
                    <Box display="flex" gap={1} flexWrap="wrap">
                        <Button variant="contained" onClick={guardar} disabled={guardando || t.migracion === false}>
                            {guardando ? "Guardando..." : "Guardar TikTok"}
                        </Button>
                        {t.migracionToken ? (
                            <Button variant="outlined" onClick={probar} disabled={probando}>{probando ? "Probando..." : "Probar TikTok"}</Button>
                        ) : null}
                    </Box>
                    {prueba ? <Alert severity={prueba.ok ? "success" : "error"} sx={{ mt: 2 }}>{prueba.mensaje}</Alert> : null}
                </CardContent>
            </Card>
        </>
    );
}
