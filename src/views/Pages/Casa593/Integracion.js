import { useEffect, useState } from "react";
import {
    Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, IconButton,
    InputAdornment, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import {
    CrearTokenCasa593, GuardarWebhookCasa593, IntegracionCasa593, NuevoSecretoCasa593, ProbarAvisoCasa593, RevocarTokenCasa593,
} from "utils/Casa593AdminQuery";
import { formatearFecha } from "./comunes";

// Casa 593 > Integracion API: todo lo que necesita la pagina de La Casa 593 para cobrar con nuestras pasarelas
// (tarjeta, Deuna, banco y transferencia): tokens de produccion y de pruebas, URL de avisos (webhook), secreto
// de la firma, aviso de prueba y una referencia rapida de la API.

const copiar = (texto, notificar) => {
    navigator.clipboard?.writeText(texto);
    notificar("Copiado al portapapeles", "success");
};
const Codigo = ({ children }) => (
    <Box component="pre" sx={{ bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, overflowX: "auto", fontSize: "0.8em", m: 0, mb: 1.5, whiteSpace: "pre" }}>
        {children}
    </Box>
);
const Seccion = ({ titulo, subtitulo, children }) => (
    <Card variant="outlined" sx={{ mb: 2 }}>
        <CardContent>
            <Typography variant="subtitle1" fontWeight={600}>{titulo}</Typography>
            {subtitulo ? <Typography variant="body2" color="text.secondary" mb={1.5}>{subtitulo}</Typography> : null}
            {children}
        </CardContent>
    </Card>
);

function Tokens({ datos, modo, onCrear, onRevocar }) {
    const lista = (datos?.tokens || []).filter((t) => t.modo === modo);
    const prueba = modo === "prueba";
    return (
        <Box mb={2}>
            <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} mb={1}>
                <Box display="flex" alignItems="center" gap={1}>
                    <Typography fontWeight={600}>{prueba ? "Pruebas" : "Producción"}</Typography>
                    <Chip size="small" label={prueba ? "sin dinero real · simulador" : "cobros reales"} color={prueba ? "warning" : "success"} variant="outlined" />
                </Box>
                <Button size="small" variant={prueba ? "outlined" : "contained"} onClick={() => onCrear(modo)}>
                    Generar token de {prueba ? "pruebas" : "producción"}
                </Button>
            </Box>
            {lista.length ? (
                <Table size="small">
                    <TableHead><TableRow><TableCell>Nombre</TableCell><TableCell>Empieza con</TableCell><TableCell>Creado</TableCell><TableCell>Último uso</TableCell><TableCell>Estado</TableCell><TableCell /></TableRow></TableHead>
                    <TableBody>
                        {lista.map((t) => (
                            <TableRow key={t.id}>
                                <TableCell>{t.nombre}</TableCell>
                                <TableCell><code>{t.prefijo}…</code></TableCell>
                                <TableCell>{formatearFecha(t.fecha_creacion)}</TableCell>
                                <TableCell>{t.ultimo_uso ? formatearFecha(t.ultimo_uso) : "Nunca"}</TableCell>
                                <TableCell>{t.activo ? <Chip size="small" color="success" label="Activo" /> : <Chip size="small" label="Revocado" />}</TableCell>
                                <TableCell align="right">{t.activo ? <Button size="small" color="error" onClick={() => onRevocar(t)}>Revocar</Button> : null}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            ) : <Typography variant="body2" color="text.secondary">Todavía no hay tokens de {prueba ? "pruebas" : "producción"}.</Typography>}
        </Box>
    );
}

export default function Integracion({ notificar }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const [urls, setUrls] = useState({ url: "", urlPrueba: "" });
    const [verSecreto, setVerSecreto] = useState(false);
    const [tokenNuevo, setTokenNuevo] = useState(null);
    const [prueba, setPrueba] = useState(null);
    const [ocupado, setOcupado] = useState(false);

    const cargar = async () => {
        try {
            const r = await IntegracionCasa593();
            if (!r?.success) { setError(r?.message || "No se pudo cargar la integración"); return; }
            setDatos(r);
            setUrls({ url: r.webhook?.url || "", urlPrueba: r.webhook?.urlPrueba || "" });
            setError(null);
        } catch (err) {
            setError(err?.response?.status === 403 ? "No tienes permiso para ver esta sección" : "No se pudo cargar la integración");
        }
    };
    useEffect(() => { cargar(); }, []);

    const accion = async (fn, ok) => {
        setOcupado(true);
        try {
            const r = await fn();
            if (r?.success) { if (ok) notificar(typeof ok === "function" ? ok(r) : ok, "success"); await cargar(); }
            else notificar(r?.message || "No se pudo completar", "warning");
            return r;
        } catch (_e) {
            notificar("No se pudo completar", "error");
            return null;
        } finally { setOcupado(false); }
    };
    const crearToken = async (modo) => {
        if (!window.confirm(`¿Generar un token de ${modo === "prueba" ? "pruebas" : "producción"}? Se muestra una sola vez. Los tokens anteriores siguen activos hasta que los revoques.`)) return;
        const r = await accion(() => CrearTokenCasa593(modo));
        if (r?.success) setTokenNuevo(r);
    };
    const revocar = (t) => {
        if (!window.confirm(`¿Revocar el token "${t.nombre}" (${t.prefijo}…)? Deja de funcionar de inmediato.`)) return;
        accion(() => RevocarTokenCasa593(t.id), "Token revocado");
    };
    const nuevoSecreto = async () => {
        if (datos?.webhook?.secretoConfigurado && !window.confirm("¿Generar un secreto nuevo? El anterior deja de valer: hay que actualizarlo en la página de La Casa 593 o sus avisos fallarán la verificación.")) return;
        const r = await accion(() => NuevoSecretoCasa593(), "Secreto nuevo generado");
        if (r?.success) setVerSecreto(true);
    };
    const probar = async (modo) => {
        setPrueba(null);
        setOcupado(true);
        try { setPrueba({ modo, ...(await ProbarAvisoCasa593(modo)) }); await cargar(); } catch (_e) { setPrueba({ modo, success: false, message: "No se pudo enviar el aviso" }); } finally { setOcupado(false); }
    };

    if (error) return <Alert severity="warning">{error}</Alert>;
    if (!datos) return <Typography color="text.secondary">Cargando…</Typography>;
    const base = datos.baseUrl;
    const docs = base.replace(/\/api\/v1\/casa593_web$/, "/casa593_web/docs");
    const secreto = datos.webhook?.secreto || "";

    return (
        <Box>
            {!datos.habilitada ? <Alert severity="warning" sx={{ mb: 2 }}>La API todavía no está habilitada en el servidor: falta la actualización de la base de datos. Lo demás se puede configurar desde ya.</Alert> : null}
            <Alert severity="info" sx={{ mb: 2 }}>
                La página de La Casa 593 cobra la compra de votos con los medios de pago de Tickets Ecuador (tarjeta, Deuna, Banco Guayaquil/Facilito y transferencia)
                y recibe un aviso firmado cuando cada pago se confirma. Usen primero el <b>token de pruebas</b>: funciona igual, sin dinero real; el link de pago abre un simulador.
            </Alert>

            <Alert severity="success" sx={{ mb: 2 }} action={<Button color="inherit" size="small" href={docs} target="_blank" rel="noreferrer">Abrir documentación</Button>}>
                Documentación interactiva de la API: todas las rutas, ejemplos por método de pago y botón para probarlas con el token de pruebas.
                <Box component="span" sx={{ display: "block", fontSize: "0.85em" }}>{docs}</Box>
            </Alert>

            <Seccion titulo="1. Datos de conexión" subtitulo="Las llamadas se hacen desde el servidor de La Casa 593 (nunca desde el navegador del cliente).">
                <TextField fullWidth size="small" label="URL base" value={base} sx={{ mb: 1.5 }}
                    InputProps={{ readOnly: true, endAdornment: <InputAdornment position="end"><IconButton onClick={() => copiar(base, notificar)}><ContentCopyIcon fontSize="small" /></IconButton></InputAdornment> }} />
                <Codigo>{`Authorization: Bearer <token>\nContent-Type: application/json`}</Codigo>
                <Typography variant="body2" color="text.secondary">
                    El mismo servidor y las mismas rutas sirven para pruebas y producción: el token decide el modo. Un token de pruebas solo ve pagos de prueba, y uno de producción solo los reales.
                </Typography>
            </Seccion>

            <Seccion titulo="2. Tokens" subtitulo="El token se muestra una sola vez al generarlo. Guárdenlo en una variable de entorno del servidor. Si se filtra, revóquenlo y generen otro.">
                <Tokens datos={datos} modo="prueba" onCrear={crearToken} onRevocar={revocar} />
                <Divider sx={{ my: 2 }} />
                <Tokens datos={datos} modo="produccion" onCrear={crearToken} onRevocar={revocar} />
            </Seccion>

            <Seccion titulo="3. Avisos de pago (webhook)" subtitulo="Cuando un pago se confirma, Tickets Ecuador envía un POST firmado a esta URL. Con ese aviso se acreditan los votos.">
                <Grid container spacing={1.5} mb={1}>
                    <Grid item xs={12} md={6}>
                        <TextField fullWidth size="small" label="URL de avisos (producción)" placeholder="https://lacasa593.com/api/pagos/tickets"
                            value={urls.url} onChange={(e) => setUrls({ ...urls, url: e.target.value.trim() })} />
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <TextField fullWidth size="small" label="URL de avisos (pruebas, opcional)" placeholder="https://pruebas.lacasa593.com/api/pagos/tickets"
                            helperText="Si se deja vacía, los avisos de prueba van a la de producción con modo: prueba"
                            value={urls.urlPrueba} onChange={(e) => setUrls({ ...urls, urlPrueba: e.target.value.trim() })} />
                    </Grid>
                </Grid>
                <Button variant="contained" disabled={ocupado} onClick={() => accion(() => GuardarWebhookCasa593(urls.url, urls.urlPrueba), "URLs guardadas")} sx={{ mb: 2 }}>Guardar URLs</Button>

                <Box display="flex" gap={1} alignItems="center" flexWrap="wrap" mb={1.5}>
                    <TextField size="small" label="Secreto para verificar la firma" sx={{ minWidth: 380, flex: 1 }}
                        value={secreto ? (verSecreto ? secreto : "••••••••••••••••••••••••") : "Sin secreto: los avisos van sin firma"}
                        InputProps={{
                            readOnly: true,
                            endAdornment: secreto ? (<InputAdornment position="end">
                                <Tooltip title={verSecreto ? "Ocultar" : "Mostrar"}><IconButton onClick={() => setVerSecreto(!verSecreto)}>{verSecreto ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}</IconButton></Tooltip>
                                <Tooltip title="Copiar"><IconButton onClick={() => copiar(secreto, notificar)}><ContentCopyIcon fontSize="small" /></IconButton></Tooltip>
                            </InputAdornment>) : null,
                        }} />
                    <Button variant="outlined" disabled={ocupado} onClick={nuevoSecreto}>{secreto ? "Generar secreto nuevo" : "Generar secreto"}</Button>
                </Box>

                <Box display="flex" gap={1} flexWrap="wrap" mb={1}>
                    <Button size="small" variant="outlined" disabled={ocupado || !datos.webhook?.url} onClick={() => probar("produccion")}>Enviar aviso de prueba (producción)</Button>
                    <Button size="small" variant="outlined" disabled={ocupado || !(datos.webhook?.urlPrueba || datos.webhook?.url)} onClick={() => probar("prueba")}>Enviar aviso de prueba (pruebas)</Button>
                </Box>
                {prueba ? <Alert severity={prueba.success ? "success" : "warning"} sx={{ mb: 1 }}>{prueba.message}{prueba.url ? ` · ${prueba.url}` : ""}</Alert> : null}

                <Typography variant="subtitle2" mt={2} mb={0.5}>Últimos avisos de pago</Typography>
                {datos.avisos?.length ? (
                    <Table size="small">
                        <TableHead><TableRow><TableCell>Orden</TableCell><TableCell>Modo</TableCell><TableCell>Aviso</TableCell><TableCell>Respuesta</TableCell><TableCell>Enviado</TableCell></TableRow></TableHead>
                        <TableBody>
                            {datos.avisos.map((a) => (
                                <TableRow key={`${a.modo}-${a.ordenId}`}>
                                    <TableCell>{a.ordenId}</TableCell>
                                    <TableCell>{a.modo === "prueba" ? <Chip size="small" color="warning" variant="outlined" label="prueba" /> : "producción"}</TableCell>
                                    <TableCell>{a.notificacion === "enviada" ? <Chip size="small" color="success" label="Entregado" />
                                        : a.notificacion === "fallida" ? <Chip size="small" color="error" label="Falló (se reintenta)" />
                                        : a.notificacion === "sin_configurar" ? <Chip size="small" label="Sin URL" /> : <Chip size="small" label="Pendiente" />}</TableCell>
                                    <TableCell>{a.status ?? "—"}</TableCell>
                                    <TableCell>{a.en ? formatearFecha(a.en) : "—"}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                ) : <Typography variant="body2" color="text.secondary">Todavía no hay pagos confirmados desde la página.</Typography>}
            </Seccion>

            <Seccion titulo="4. Referencia rápida de la API" subtitulo="Montos en centavos de dólar (249 = $2.49). Errores: código HTTP + { success: false, codigo, mensaje }.">
                <Table size="small" sx={{ mb: 2 }}>
                    <TableHead><TableRow><TableCell>Llamada</TableCell><TableCell>Para qué</TableCell></TableRow></TableHead>
                    <TableBody>
                        <TableRow><TableCell><code>POST /pagos/cotizar</code></TableCell><TableCell>Total de cada método: {"{ montoCentavos, votos }"}</TableCell></TableRow>
                        <TableRow><TableCell><code>POST /pagos</code></TableCell><TableCell>Crea (o retoma) el pago: devuelve el link, el código de banco o las cuentas</TableCell></TableRow>
                        <TableRow><TableCell><code>GET /pagos/{"{ordenId}"}</code></TableCell><TableCell>Estado: pendiente, en_revision, pagado, anulado, monto_no_coincide</TableCell></TableRow>
                        <TableRow><TableCell><code>POST /pagos/{"{ordenId}"}/verificar</code></TableCell><TableCell>Revisa ya mismo con la pasarela (botón "Ya pagué")</TableCell></TableRow>
                        <TableRow><TableCell><code>POST /pagos/{"{ordenId}"}/comprobante</code></TableCell><TableCell>Transferencia: {"{ url }"} https de la foto del comprobante</TableCell></TableRow>
                        <TableRow><TableCell><code>POST /pagos/{"{ordenId}"}/anular</code></TableCell><TableCell>Anula un pago pendiente</TableCell></TableRow>
                        <TableRow><TableCell><code>POST /pagos/{"{ordenId}"}/simular</code></TableCell><TableCell>Solo pruebas: {"{ resultado: \"aprobado\" | \"rechazado\" }"}</TableCell></TableRow>
                    </TableBody>
                </Table>
                <Typography variant="body2" fontWeight={600} mb={0.5}>Crear un pago</Typography>
                <Codigo>{`curl -X POST ${base}/pagos \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{"ordenId":"LC-000123","montoCentavos":249,"votos":30,"paquete":"Pack 30","metodo":"tarjeta",
       "cliente":{"nombre":"Ana Pérez","correo":"ana@gmail.com","cedula":"0912345678","telefono":"0991234567"}}'`}</Codigo>
                <Typography variant="body2" mb={1}>
                    <b>metodo</b>: <code>tarjeta</code> (link PagoPlux), <code>deuna</code> (link a la app), <code>banco</code> (paga en Banco Guayaquil/Facilito a COMNET - SPEED con su cédula)
                    o <code>transferencia</code> (cuentas + foto del comprobante). <b>cliente.cedula</b> es obligatoria para tarjeta y banco.
                </Typography>
                <Typography variant="body2" fontWeight={600} mb={0.5}>Aviso que reciben (verificar la firma antes de acreditar)</Typography>
                <Codigo>{`POST <URL de avisos>
X-Tickets-Evento: pago.confirmado     X-Tickets-Modo: produccion | prueba
X-Tickets-Entrega: pago-LC-000123     X-Tickets-Firma: sha256=<HMAC-SHA256 del cuerpo con el secreto>

{"evento":"pago.confirmado","modo":"produccion","ordenId":"LC-000123","estado":"pagado","metodo":"tarjeta",
 "montoCentavos":249,"moneda":"USD","referenciaPago":"PPX-a1b2c3","pagadoEn":"2026-10-16T15:00:00.000Z"}`}</Codigo>
                <Typography variant="body2" mb={1}>
                    Respondan <code>200</code> en menos de 10 s. Si no, se reintenta durante ~3 días (5, 10, 20… minutos). El mismo aviso puede llegar dos veces:
                    acrediten los votos una sola vez por <code>ordenId</code>, y comprueben que <code>montoCentavos</code> es el de la orden.
                </Typography>
                <Typography variant="body2" fontWeight={600} mb={0.5}>Pruebas</Typography>
                <Typography variant="body2">
                    Con el token de pruebas, <code>POST /pagos</code> devuelve un link al simulador (también en <code>simuladorUrl</code>): ábranlo y toquen
                    "Aprobar el pago" para recibir el aviso firmado con <code>modo: "prueba"</code>. También pueden aprobar desde su código con <code>/simular</code>.
                    Los pagos de prueba aparecen en Órdenes con origen "Pruebas" y no mueven dinero.
                </Typography>
            </Seccion>

            <Dialog open={!!tokenNuevo} onClose={() => setTokenNuevo(null)} maxWidth="sm" fullWidth>
                <DialogTitle>Token de {tokenNuevo?.modo === "prueba" ? "pruebas" : "producción"} generado</DialogTitle>
                <DialogContent>
                    <Alert severity="warning" sx={{ mb: 2 }}>Cópialo ahora: no se vuelve a mostrar. Guárdalo en el servidor de La Casa 593, no en el código de la página.</Alert>
                    <TextField fullWidth size="small" value={tokenNuevo?.token || ""} InputProps={{
                        readOnly: true,
                        endAdornment: <InputAdornment position="end"><IconButton onClick={() => copiar(tokenNuevo.token, notificar)}><ContentCopyIcon fontSize="small" /></IconButton></InputAdornment>,
                    }} />
                </DialogContent>
                <DialogActions><Button onClick={() => setTokenNuevo(null)}>Ya lo copié</Button></DialogActions>
            </Dialog>
        </Box>
    );
}
