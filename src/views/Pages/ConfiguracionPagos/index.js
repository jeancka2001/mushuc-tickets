import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import {
    ListarConfiguracionPagos, ActualizarConfiguracionPago, ToggleConfiguracionPago,
    ListarPagosPlataforma,
} from "utils/ConfiguracionPagosQuery";
import PagosPorTicketera from "./PagosPorTicketera";
import ComisionesEventoMetodo from "./ComisionesEventoMetodo";
import { logWithCallback } from "utilsstile.js/style";
import {
    Box, Button, Card, CardContent, TextField, Typography, Switch,
    FormControlLabel, IconButton, Tooltip, Chip, Checkbox, Alert, Collapse, Tabs, Tab,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore"; 

const ES_SECRETO = (clave) => /secreto|secreta|token|clave|password/i.test(clave);

function CampoCredencial({ clave, valor, onChange }) {
    const [verSecreto, setVerSecreto] = useState(false);
    if (typeof valor === "boolean") {
        return (
            <FormControlLabel
                key={clave}
                control={<Checkbox checked={valor} onChange={(e) => onChange(clave, e.target.checked)} />}
                label={clave}
            />
        );
    }
    const secreto = ES_SECRETO(clave);
    return (
        <TextField
            key={clave}
            label={clave}
            size="small"
            fullWidth
            margin="dense"
            type={secreto && !verSecreto ? "password" : "text"}
            value={valor ?? ""}
            onChange={(e) => onChange(clave, e.target.value)}
            InputProps={secreto ? {
                endAdornment: (
                    <IconButton size="small" onClick={() => setVerSecreto(!verSecreto)}>
                        {verSecreto ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                ),
            } : undefined}
        />
    );
}

function TarjetaMetodo({ config, onGuardar, onToggle, onCopiar }) {
    const [credenciales, setCredenciales] = useState(config.credenciales);
    const [webhookUrl, setWebhookUrl] = useState(config.webhook_url || "");
    const [guardando, setGuardando] = useState(false);
    // Colapsada por defecto: con ~14 metodos la pagina quedaba enorme con
    // todas las tarjetas abiertas a la vez. Se expande individualmente
    // haciendo click en el encabezado o en la flechita.
    const [expandido, setExpandido] = useState(false);

    const cambiarCampo = (clave, valor) => {
        setCredenciales((prev) => ({ ...prev, [clave]: valor }));
    };

    const guardar = async () => {
        setGuardando(true);
        try {
            await onGuardar(config.metodo, { credenciales, webhook_url: webhookUrl });
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Card sx={{ mb: 3 }}>
            <CardContent>
                <Box
                    display="flex" justifyContent="space-between" alignItems="center"
                    sx={{ cursor: "pointer" }}
                    onClick={() => setExpandido((v) => !v)}
                >
                    <Box display="flex" alignItems="center" gap={1}>
                        <IconButton size="small" sx={{ transform: expandido ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }}>
                            <ExpandMoreIcon fontSize="small" />
                        </IconButton>
                        <Typography variant="h6">{config.metodo}</Typography>
                        <Chip
                            label={config.activo ? "Activo" : "Desactivado"}
                            size="small"
                            color={config.activo ? "success" : "default"}
                        />
                    </Box>
                    <FormControlLabel
                        onClick={(e) => e.stopPropagation()}
                        control={
                            <Switch
                                checked={config.activo}
                                onChange={(e) => onToggle(config.metodo, e.target.checked)}
                            />
                        }
                        label={config.activo ? "Activado" : "Desactivado"}
                    />
                </Box>

                <Collapse in={expandido} timeout="auto" unmountOnExit>
                    <Box mt={2}>
                        <Typography variant="subtitle2" color="text.secondary" mb={0.5}>Credenciales</Typography>
                        <Box display="flex" flexDirection="column" gap={0}>
                            {Object.keys(credenciales).length === 0 ? (
                                <Typography variant="body2" color="text.secondary">Sin credenciales configuradas.</Typography>
                            ) : (
                                Object.entries(credenciales).map(([clave, valor]) => (
                                    <CampoCredencial key={clave} clave={clave} valor={valor} onChange={cambiarCampo} />
                                ))
                            )}
                        </Box>

                        <Typography variant="subtitle2" color="text.secondary" mt={2} mb={0.5}>Webhook</Typography>
                        <Box display="flex" alignItems="center" gap={1}>
                            <TextField
                                size="small"
                                fullWidth
                                value={webhookUrl}
                                onChange={(e) => setWebhookUrl(e.target.value)}
                                placeholder="URL del webhook (si aplica)"
                            />
                            <Tooltip title="Copiar">
                                <span>
                                    <IconButton size="small" disabled={!webhookUrl} onClick={() => onCopiar(webhookUrl)}>
                                        <ContentCopyIcon fontSize="small" />
                                    </IconButton>
                                </span>
                            </Tooltip>
                        </Box>

                        <ComisionesEventoMetodo metodo={config.metodo} plataforma="tickets" />

                        <Box mt={2}>
                            <Button variant="contained" size="small" onClick={guardar} disabled={guardando}>
                                {guardando ? "Guardando..." : "Guardar cambios"}
                            </Button>
                        </Box>
                    </Box>
                </Collapse>
            </CardContent>
        </Card>
    );
}

export default function ConfiguracionPagosView() {
    const dispatch = useDispatch();
    const [configs, setConfigs] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [sesionExpirada, setSesionExpirada] = useState(false);
    // Ticketeras con % propio (backend nuevo). null = backend viejo: la pagina se ve como siempre.
    // fija = se abrio desde el panel de Mushuc: solo se muestra lo de Mushuc (las tarjetas con credenciales son de
    // Tickets Ecuador y ni se piden).
    const [ticketeras, setTicketeras] = useState(null);
    const [fija, setFija] = useState(null);
    const [ticketera, setTicketera] = useState("tickets");

    const cargar = async () => {
        try {
            const resp = await ListarConfiguracionPagos();
            setConfigs(Array.isArray(resp?.data) ? resp.data : []);
            setSesionExpirada(false);
        } catch (err) {
            logWithCallback(err);
            setSesionExpirada(err?.response?.status === 401 || err?.response?.status === 403);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        ListarPagosPlataforma().then((resp) => {
            if (!resp?.success) return false;
            setTicketeras(Array.isArray(resp.plataformas) ? resp.plataformas : null);
            if (resp.fija) {
                setFija(resp.plataforma);
                setTicketera(resp.plataforma);
            }
            return !!resp.fija;
        }).catch(() => false).then((esFija) => {
            if (esFija) setCargando(false);
            else cargar();
        });
    }, []);

    const guardarConfig = async (metodo, parms) => {
        try {
            const resp = await ActualizarConfiguracionPago(metodo, parms);
            if (resp?.success) {
                dispatch(setToastes({ show: true, message: `${metodo} actualizado`, color: "bg-success", estado: "Listo" }));
                await cargar();
            } else {
                dispatch(setToastes({ show: true, message: resp?.message || "No se pudo guardar", color: "bg-danger", estado: "Error" }));
            }
        } catch (err) {
            logWithCallback(err);
            dispatch(setToastes({ show: true, message: "No se pudo guardar", color: "bg-danger", estado: "Error" }));
        }
    };

    const toggleConfig = async (metodo, activo) => {
        try {
            const resp = await ToggleConfiguracionPago(metodo, activo);
            if (resp?.success) {
                dispatch(setToastes({ show: true, message: activo ? `${metodo} activado` : `${metodo} desactivado`, color: "bg-success", estado: "Listo" }));
                await cargar();
            } else {
                // Antes esto se quedaba sin aviso -- el switch volvia a su
                // estado anterior (config.activo sin cambiar) sin que se
                // notara POR QUE, pareciendo que el metodo seguia
                // "desactivado" para siempre.
                dispatch(setToastes({ show: true, message: resp?.message || "No se pudo cambiar el estado", color: "bg-danger", estado: "Error" }));
            }
        } catch (err) {
            logWithCallback(err);
            dispatch(setToastes({
                show: true,
                message: err?.response?.status === 401 || err?.response?.status === 403
                    ? "Tu sesión expiró. Cerrá sesión y volvé a iniciar sesión para poder activar/desactivar métodos."
                    : "No se pudo cambiar el estado (error de conexión).",
                color: "bg-danger",
                estado: "Error",
            }));
        }
    };

    const copiar = (texto) => {
        navigator.clipboard?.writeText(texto);
        dispatch(setToastes({ show: true, message: "Copiado al portapapeles", color: "bg-success", estado: "Copiado" }));
    };

    return (
        <Box p={2}>
            <Typography variant="h5" mb={1}>Métodos de Pago</Typography>
            <Typography variant="body2" color="text.secondary" mb={ticketeras ? 1 : 3}>
                {fija
                    ? "Comisión y activación de cada método de pago. Los cambios tienen efecto real en las compras."
                    : "Credenciales, webhook y activación/desactivación de cada pasarela. Los cambios acá tienen efecto real en las compras (se leen desde la base de datos, con un cache corto de 15 segundos)."}
            </Typography>

            {ticketeras && !fija && (
                <Tabs value={ticketera} onChange={(_e, v) => setTicketera(v)} sx={{ mb: 2 }}>
                    {ticketeras.map((t) => <Tab key={t.id} value={t.id} label={t.nombre} />)}
                </Tabs>
            )}

            {ticketeras && ticketera === "tickets" && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    La comisión % y el botón Activar de estas tarjetas son solo de Tickets Ecuador. Las credenciales y el
                    webhook son del servicio de pagos de Tickets Ecuador.
                </Alert>
            )}

            {ticketera !== "tickets" ? (
                <PagosPorTicketera plataforma={ticketera} />
            ) : sesionExpirada ? (
                <Alert severity="warning">Tu sesión expiró. Cerrá sesión y volvé a iniciar sesión para ver esta página.</Alert>
            ) : cargando ? (
                <Typography color="text.secondary">Cargando...</Typography>
            ) : (
                configs.map((config) => (
                    <TarjetaMetodo
                        key={config.metodo}
                        config={config}
                        onGuardar={guardarConfig}
                        onToggle={toggleConfig}
                        onCopiar={copiar}
                    />
                ))
            )}
        </Box>
    );
}
