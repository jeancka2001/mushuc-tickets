import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import {
    Alert, Box, Button, Card, CardContent, Checkbox, Chip, FormControlLabel, IconButton, InputAdornment, Switch,
    TextField, Typography,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { GuardarConfigMeta, ProbarConexionMeta, VerConfigMeta } from "utils/MetaPixelQuery";
import PixelesPorConcierto from "./PixelesPorConcierto";
import TiktokGeneral from "./TiktokGeneral";

/* Ajustes > Pixel de Meta (Facebook / Instagram).
   Aqui se pegan el ID del pixel y el token de la API de Conversiones; el cambio aplica en ~15 s sin reiniciar
   nada. El token nunca se vuelve a mostrar (el backend solo dice si hay uno y sus ultimos 4 caracteres).
   Como funciona por dentro: utils/metaPixel.js (pagina) y function/metaCapi.js (backend). */

const ORIGEN = { ajustes: "guardado aquí", servidor: "configurado en el servidor" };

const PASOS = [
    "En business.facebook.com → Administrador de eventos → Conectar datos → Web: crea el pixel y copia su ID (el número largo).",
    "En la Configuración del pixel: apaga \"Coincidencia avanzada automática\" y \"Configuración automática de eventos\".",
    "En Configuración del negocio → Seguridad de la marca → Dominios: verifica mushucticket.com.",
    "En el pixel → Configuración → API de conversiones → Generar token de acceso. Cópialo (Meta lo muestra una sola vez).",
    "Pégalos aquí, pon el código de la pestaña \"Probar eventos\", guarda y toca \"Probar conexión\".",
    "Cuando todo llegue bien a \"Probar eventos\", borra el código de prueba y guarda.",
];

export default function MetaPixelView() {
    const dispatch = useDispatch();
    const notificar = (message, color = "bg-success", estado = "Pixel de Meta") => dispatch(setToastes({ show: true, message, color, estado }));

    const [datos, setDatos] = useState(null);
    const [form, setForm] = useState({ activo: false, pixelId: "", capiToken: "", borrarToken: false, testEventCode: "" });
    const [verToken, setVerToken] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [probando, setProbando] = useState(false);
    const [prueba, setPrueba] = useState(null);

    const cargar = async () => {
        try {
            const r = await VerConfigMeta();
            if (!r?.success) {
                notificar(r?.message || "No se pudo cargar la configuración", "bg-danger", "Error");
                return;
            }
            setDatos(r);
            setForm({
                activo: !!r.activo && (r.pixelOrigen !== null),
                pixelId: r.pixelOrigen === "ajustes" ? r.pixelId : "",
                capiToken: "",
                borrarToken: false,
                testEventCode: r.testEventOrigen === "ajustes" ? r.testEventCode : "",
            });
        } catch (err) {
            notificar(err?.response?.status === 403 ? "No tienes permiso para esta página" : "No se pudo cargar la configuración", "bg-danger", "Error");
        }
    };
    useEffect(() => { cargar(); }, []);

    const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

    const guardar = async () => {
        setGuardando(true);
        try {
            const r = await GuardarConfigMeta({
                activo: form.activo,
                pixelId: form.pixelId.trim(),
                capiToken: form.capiToken.trim(),
                borrarToken: form.borrarToken,
                testEventCode: form.testEventCode.trim(),
            });
            if (r?.success) {
                notificar(r.message);
                setPrueba(null);
                await cargar();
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
            const r = await ProbarConexionMeta();
            setPrueba({ ok: !!r?.success, mensaje: r?.message || "Sin respuesta" });
        } catch (_e) {
            setPrueba({ ok: false, mensaje: "No se pudo probar la conexión" });
        } finally {
            setProbando(false);
        }
    };

    if (!datos) {
        return <Box p={2}><Typography color="text.secondary">Cargando...</Typography></Box>;
    }

    const e = datos.estado;
    return (
        <Box p={{ xs: 1, md: 2 }} maxWidth={820}>
            <Typography variant="h5" mb={0.5}>Pixeles de publicidad (Meta / TikTok)</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Mide las visitas y ventas de tus anuncios. Solo funciona con clientes que aceptan las cookies, nunca en el panel,
                y la compra se informa desde el servidor cuando queda pagada (cualquier método de pago).
            </Typography>

            {!datos.migracion ? (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    Falta crear la tabla en la base de datos (actualización <b>2026-10-21-meta-configuracion</b>).
                    Mientras tanto solo funciona lo configurado en el servidor.
                </Alert>
            ) : null}

            <Box display="flex" gap={1} flexWrap="wrap" mb={2}>
                <Chip label={datos.pixelFuncionando ? "Pixel: funcionando" : "Pixel: apagado"} color={datos.pixelFuncionando ? "success" : "default"} />
                <Chip label={datos.capiFuncionando ? "Compras a Meta (API de Conversiones): funcionando" : "Compras a Meta: falta el token o el pixel"}
                    color={datos.capiFuncionando ? "success" : "default"} />
                {datos.testEventCode ? <Chip label="Modo prueba" color="warning" /> : null}
            </Box>

            <Typography variant="subtitle1" mb={1}>Pixel general de Meta (recibe todos los conciertos)</Typography>
            <Card variant="outlined" sx={{ mb: 2 }}>
                <CardContent>
                    <FormControlLabel
                        control={<Switch checked={form.activo} onChange={(ev) => cambiar("activo", ev.target.checked)} />}
                        label={form.activo ? "Activado" : "Desactivado (el pixel general no se carga ni envía nada; los pixeles por concierto tienen su propio interruptor)"}
                    />

                    <TextField
                        label="ID del pixel" fullWidth margin="normal" size="small"
                        value={form.pixelId} onChange={(ev) => cambiar("pixelId", ev.target.value.replace(/\D/g, ""))}
                        inputProps={{ inputMode: "numeric", maxLength: 25 }}
                        helperText={datos.pixelOrigen === "servidor" && !form.pixelId
                            ? `Vacío: se usa el del servidor (${datos.pixelId}).`
                            : "Solo números. Lo copias del Administrador de eventos."}
                    />

                    <TextField
                        label="Token de la API de Conversiones" fullWidth margin="normal" size="small"
                        type={verToken ? "text" : "password"} autoComplete="off"
                        value={form.capiToken} onChange={(ev) => cambiar("capiToken", ev.target.value.trim())}
                        disabled={form.borrarToken}
                        placeholder={datos.tieneToken ? `Hay un token ${ORIGEN[datos.tokenOrigen] || ""} (termina en …${datos.tokenFinal})` : "Pega aquí el token"}
                        helperText={datos.tieneToken
                            ? "Déjalo vacío para mantener el que ya está. Por seguridad no se vuelve a mostrar."
                            : "Sin token la página mide visitas, pero las compras no llegan a Meta."}
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton size="small" onClick={() => setVerToken((v) => !v)} aria-label={verToken ? "Ocultar token" : "Ver token"}>
                                        {verToken ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                    />
                    {datos.tokenOrigen === "ajustes" ? (
                        <FormControlLabel
                            control={<Checkbox checked={form.borrarToken} onChange={(ev) => setForm((f) => ({ ...f, borrarToken: ev.target.checked, capiToken: "" }))} />}
                            label="Borrar el token guardado aquí"
                        />
                    ) : null}

                    <TextField
                        label="Código de prueba (opcional)" fullWidth margin="normal" size="small"
                        value={form.testEventCode} onChange={(ev) => cambiar("testEventCode", ev.target.value.trim())}
                        helperText={"Está en la pestaña \"Probar eventos\" del pixel. Úsalo solo mientras pruebas."}
                    />
                    {form.testEventCode ? (
                        <Alert severity="warning" sx={{ mb: 1 }}>
                            Con el código de prueba puesto, las compras se envían a Meta como <b>prueba</b> y no cuentan para tus anuncios.
                            Bórralo y guarda cuando termines de probar.
                        </Alert>
                    ) : null}

                    <Box display="flex" gap={1} flexWrap="wrap" mt={1}>
                        <Button variant="contained" onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</Button>
                        <Button variant="outlined" onClick={probar} disabled={probando}>{probando ? "Probando..." : "Probar conexión"}</Button>
                    </Box>
                    {prueba ? <Alert severity={prueba.ok ? "success" : "error"} sx={{ mt: 2 }}>{prueba.mensaje}</Alert> : null}
                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                        "Probar conexión" usa lo que ya está guardado: guarda primero si cambiaste algo.
                        {datos.actualizado ? ` Última modificación: ${datos.actualizado}.` : ""}
                    </Typography>
                </CardContent>
            </Card>

            <TiktokGeneral tiktok={datos.tiktok} notificar={notificar} onGuardado={cargar} />

            <PixelesPorConcierto notificar={notificar} />

            {e ? (
                <Card variant="outlined" sx={{ mb: 2 }}>
                    <CardContent>
                        <Typography variant="subtitle1" mb={1}>Compras informadas a Meta (últimos 7 días)</Typography>
                        <Typography variant="body2">Compras web con permiso de cookies: <b>{e.comprasWeb}</b></Typography>
                        <Typography variant="body2">Enviadas a Meta: <b>{e.enviadas}</b></Typography>
                        <Typography variant="body2">Pagadas por enviar (se envían cada 2 minutos): <b>{e.porEnviar}</b></Typography>
                        <Typography variant="body2">Descartadas tras 5 intentos fallidos: <b>{e.descartadas}</b></Typography>
                        {e.ultimoError ? (
                            <Alert severity="error" sx={{ mt: 1 }}>Último error (compra #{e.ultimoError.compra}): {e.ultimoError.error}</Alert>
                        ) : null}
                    </CardContent>
                </Card>
            ) : null}

            <Card variant="outlined">
                <CardContent>
                    <Typography variant="subtitle1" mb={1}>Cómo obtener los datos</Typography>
                    <ol style={{ paddingLeft: 18, marginBottom: 0 }}>
                        {PASOS.map((p) => <li key={p}><Typography variant="body2" mb={0.5}>{p}</Typography></li>)}
                    </ol>
                </CardContent>
            </Card>
        </Box>
    );
}
