import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import {
    Alert, Box, Button, Card, CardContent, Checkbox, Chip, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Table, TableBody, TableCell,
    TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { DestinatariosPush, EnviarPush, GenerarClavesPush, ResumenPush } from "utils/PushQuery";
import { pushSoportado, suscribirPush } from "utils/pushNotificaciones";

/* Ajustes > Notificaciones push: avisos que llegan al celular o computador de quien los aceptó (aunque tenga la página cerrada).
   Se le ofrece al cliente al abrir un concierto o al comprar. Además, el sistema avisa solo "tus boletos están listos" a quien
   compró y aceptó. Aquí se generan las claves (una sola vez), se arman los destinatarios con filtros, se ve a cuántos llegaría
   ANTES de enviar y se envían avisos (o una prueba a tu propio navegador / a una cédula). */

const DESTINOS = [
    { valor: "todos", texto: "Todos los suscriptores" },
    { valor: "miraron", texto: "Los que miraron un concierto" },
    { valor: "compradores", texto: "Clientes que generaron una orden (filtros)" },
    { valor: "cedulas", texto: "Personas específicas (por cédula)" },
];
const ESTADOS = [
    { valor: "pagado", texto: "Pagado" },
    { valor: "pendiente", texto: "Pendiente" },
    { valor: "comprobar", texto: "Por comprobar" },
    { valor: "anulado", texto: "Anulado" },
];
const FORM_INICIAL = { titulo: "", cuerpo: "", url: "/" };

// El enlace puede escribirse solo con el codigo del concierto (4K93VK o /4K93VK): se convierte en /?evento=4K93VK, que es lo que abre el concierto
const RUTAS_DEL_SITIO = ["admin", "auth", "compra", "bingo", "password", "asignar-asiento", "jessi", "mofle"];
export const normalizarEnlace = (texto) => {
    const t = String(texto || "").trim();
    const m = t.match(/^\/?([A-Za-z0-9]{4,12})$/);
    if (m && !RUTAS_DEL_SITIO.includes(m[1].toLowerCase())) return `/?evento=${m[1].toUpperCase()}`;
    return t || "/";
};
const FILTROS_INICIAL = { destino: "todos", codigoEvento: "", sinCompra: false, compraEvento: "", estados: [], desde: "", hasta: "", cedulas: "" };

// Lo que se manda al servidor segun lo elegido
export const armarFiltro = (f) => {
    if (f.destino === "miraron") return { codigoEvento: f.codigoEvento.trim(), ...(f.sinCompra ? { sinCompra: true } : {}) };
    if (f.destino === "compradores") {
        return { compra: { ...(f.compraEvento.trim() ? { codigoEvento: f.compraEvento.trim() } : {}), ...(f.estados.length ? { estados: f.estados } : {}),
            ...(f.desde ? { desde: f.desde } : {}), ...(f.hasta ? { hasta: f.hasta } : {}) } };
    }
    if (f.destino === "cedulas") return { cedulas: f.cedulas };
    return {};
};
const filtroCompleto = (f) => (f.destino === "miraron" ? f.codigoEvento.trim().length > 0 : f.destino === "cedulas" ? f.cedulas.trim().length > 0 : true);

// "Compradores de 4K93VK, pagado, desde 2026-10-01" para el historial
export const describirFiltro = (texto) => {
    let f = {};
    try { f = JSON.parse(texto || "{}") || {}; } catch (_e) { return ""; }
    if (f.endpoint) return "Prueba";
    const partes = [];
    if (f.cedulas) partes.push(`${f.cedulas.length} cédula(s)`);
    if (f.codigoEvento) partes.push(`${f.sinCompra ? "Miraron y no compraron" : "Miraron"} ${f.codigoEvento}`);
    if (f.compra) {
        const c = f.compra;
        partes.push(`Órdenes${c.codigoEvento ? ` de ${c.codigoEvento}` : ""}${c.estados ? ` (${c.estados.join(", ")})` : ""}${c.desde ? ` desde ${c.desde}` : ""}${c.hasta ? ` hasta ${c.hasta}` : ""}`);
    }
    return partes.join(" · ") || "Todos";
};

export default function NotificacionesPushView() {
    const dispatch = useDispatch();
    const notificar = (message, color = "bg-success", estado = "Listo") => dispatch(setToastes({ show: true, message, color, estado }));
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const [form, setForm] = useState(FORM_INICIAL);
    const [f, setF] = useState(FILTROS_INICIAL);
    const [vista, setVista] = useState(null); // { clave, resultado }: a cuantos llegaria el filtro ya consultado
    const [trabajando, setTrabajando] = useState("");

    const filtro = useMemo(() => armarFiltro(f), [f]);
    const claveFiltro = JSON.stringify(filtro);
    // Solo se puede enviar con la vista previa del filtro ACTUAL (si se cambia algo, hay que volver a verla)
    const vistaVigente = vista && vista.clave === claveFiltro ? vista.resultado : null;

    const cargar = async () => {
        try {
            const r = await ResumenPush();
            if (r?.success) { setDatos(r); setError(null); }
            else setError(r?.message || "No se pudo cargar");
        } catch (e) {
            setError(e?.response?.status === 403 ? "No tienes permiso para esta página" : "No se pudo cargar");
        }
    };
    useEffect(() => { cargar(); }, []);

    if (error) return <Alert severity="warning">{error}</Alert>;
    if (!datos) return <Typography color="text.secondary">Cargando...</Typography>;

    const cambiar = (campo, valor) => setForm((x) => ({ ...x, [campo]: valor }));
    const cambiarF = (campo, valor) => setF((x) => ({ ...x, [campo]: valor }));
    const listo = datos.tabla && datos.claves.configuradas;
    const valido = form.titulo.trim().length >= 3 && form.cuerpo.trim().length >= 3;
    const mayus = (v) => v.replace(/[^A-Za-z0-9_-]/g, "").toUpperCase();

    const generarClaves = async () => {
        setTrabajando("claves");
        try {
            const r = await GenerarClavesPush(false);
            notificar(r?.success ? "Claves generadas: ya se puede pedir permiso a los clientes" : (r?.message || "No se pudieron generar"), r?.success ? "bg-success" : "bg-warning");
            await cargar();
        } catch (_e) { notificar("No se pudieron generar las claves", "bg-danger", "Error"); } finally { setTrabajando(""); }
    };

    const verDestinatarios = async () => {
        setTrabajando("vista");
        try {
            const r = await DestinatariosPush(filtro);
            if (r?.success) setVista({ clave: claveFiltro, resultado: r });
            else notificar(r?.message || "No se pudo consultar", "bg-warning", "Aviso");
        } catch (_e) { notificar("No se pudo consultar a quién llegaría", "bg-danger", "Error"); } finally { setTrabajando(""); }
    };

    // Prueba: se suscribe ESTE navegador (pide permiso) y se le manda el aviso solo a el
    const probar = async () => {
        setTrabajando("prueba");
        try {
            if (!pushSoportado()) return notificar("Este navegador no soporta notificaciones", "bg-warning", "Aviso");
            const s = await suscribirPush({ pedirPermiso: true, permitirPanel: true });
            if (!s.ok || !s.endpoint) return notificar(s.motivo === "rechazado" ? "Bloqueaste las notificaciones en este navegador" : "No se pudo activar en este navegador", "bg-warning", "Aviso");
            const r = await EnviarPush({ titulo: form.titulo.trim(), cuerpo: form.cuerpo.trim(), url: normalizarEnlace(form.url), endpointPrueba: s.endpoint });
            notificar(r?.success ? (r.enviados ? "Prueba enviada: debería aparecer en unos segundos" : "No se pudo entregar la prueba") : (r?.message || "No se pudo enviar"), r?.success && r.enviados ? "bg-success" : "bg-warning");
            await cargar();
        } catch (_e) { notificar("No se pudo enviar la prueba", "bg-danger", "Error"); } finally { setTrabajando(""); }
    };

    const enviar = async () => {
        const n = vistaVigente.suscripciones;
        if (!window.confirm(`Se enviará este aviso a ${n} navegador(es) (${describirFiltro(claveFiltro)}):\n\n${form.titulo.trim()}\n${form.cuerpo.trim()}\n\nNo se puede deshacer. ¿Enviar?`)) return;
        setTrabajando("envio");
        try {
            const r = await EnviarPush({ titulo: form.titulo.trim(), cuerpo: form.cuerpo.trim(), url: normalizarEnlace(form.url), filtro });
            notificar(r?.message || (r?.success ? "Enviado" : "No se pudo enviar"), r?.success ? "bg-success" : "bg-warning");
            if (r?.success) { setForm(FORM_INICIAL); setVista(null); }
            await cargar();
        } catch (_e) { notificar("No se pudo enviar", "bg-danger", "Error"); } finally { setTrabajando(""); }
    };

    return (
        <Box>
            <Typography variant="h5" mb={1}>Notificaciones push</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Avisos que le llegan al cliente en su celular o computador aunque tenga la página cerrada. Solo reciben quienes los aceptaron:
                se les ofrece al abrir un concierto o al comprar. Además, el sistema avisa solo <b>"tus boletos están listos"</b> a quien compró y aceptó.
            </Typography>

            {!datos.tabla ? (
                <Alert severity="warning" sx={{ mb: 2 }}>Falta la actualización de la base de datos <b>2026-10-26-push-notificaciones</b>.</Alert>
            ) : null}

            <Card variant="outlined" sx={{ mb: 2 }}>
                <CardContent>
                    <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                        <Chip color={listo ? "success" : "default"} label={listo ? "Funcionando" : "Apagado"} />
                        <Chip label={`${datos.activas} suscriptores activos`} />
                        <Chip label={`${datos.conCompra || 0} con compra (reciben "boletos listos")`} />
                    </Box>
                    {datos.tabla && !datos.claves.configuradas ? (
                        <Box mt={2}>
                            <Alert severity="info" sx={{ mb: 1 }}>
                                Falta crear las claves de seguridad (se hace una sola vez). Después de generarlas, la página empezará a ofrecerles los avisos a los clientes.
                            </Alert>
                            <Button variant="contained" onClick={generarClaves} disabled={trabajando === "claves"}>{trabajando === "claves" ? "Generando..." : "Generar claves"}</Button>
                        </Box>
                    ) : null}
                </CardContent>
            </Card>

            {listo ? (
                <Card variant="outlined" sx={{ mb: 2 }}>
                    <CardContent>
                        <Typography variant="subtitle1" mb={1}>1. El aviso</Typography>
                        <TextField label="Título" fullWidth size="small" margin="dense" value={form.titulo} inputProps={{ maxLength: 120 }} onChange={(e) => cambiar("titulo", e.target.value)} />
                        <TextField label="Mensaje" fullWidth size="small" margin="dense" multiline minRows={2} value={form.cuerpo} inputProps={{ maxLength: 300 }}
                            onChange={(e) => cambiar("cuerpo", e.target.value)} helperText={`${form.cuerpo.length}/300`} />
                        <TextField label="Enlace al tocar el aviso" fullWidth size="small" margin="dense" value={form.url} onChange={(e) => cambiar("url", e.target.value)}
                            helperText="/ = la página principal. Para abrir un concierto escribe solo su código (ej. 4K93VK): se convierte en /?evento=4K93VK" />

                        <Typography variant="subtitle1" mt={2} mb={1}>2. ¿A quién?</Typography>
                        <FormControl size="small" fullWidth sx={{ mb: 1 }}>
                            <InputLabel id="destino-push">Destinatarios</InputLabel>
                            <Select labelId="destino-push" label="Destinatarios" value={f.destino} onChange={(e) => cambiarF("destino", e.target.value)}>
                                {DESTINOS.map((d) => <MenuItem key={d.valor} value={d.valor}>{d.texto}</MenuItem>)}
                            </Select>
                        </FormControl>

                        {f.destino === "miraron" ? (
                            <Box>
                                <TextField label="Código del concierto" size="small" margin="dense" value={f.codigoEvento} onChange={(e) => cambiarF("codigoEvento", mayus(e.target.value))} />
                                <FormControlLabel control={<Checkbox checked={f.sinCompra} onChange={(e) => cambiarF("sinCompra", e.target.checked)} />}
                                    label="Solo los que NO tienen una orden de ese concierto (miraron y no compraron)" />
                            </Box>
                        ) : null}

                        {f.destino === "compradores" ? (
                            <Box>
                                <Box display="flex" gap={2} flexWrap="wrap">
                                    <TextField label="Concierto (código, opcional)" size="small" margin="dense" value={f.compraEvento} onChange={(e) => cambiarF("compraEvento", mayus(e.target.value))}
                                        helperText="Vacío = de cualquier concierto" />
                                    <TextField label="Desde" type="date" size="small" margin="dense" InputLabelProps={{ shrink: true }} value={f.desde} onChange={(e) => cambiarF("desde", e.target.value)} />
                                    <TextField label="Hasta" type="date" size="small" margin="dense" InputLabelProps={{ shrink: true }} value={f.hasta} onChange={(e) => cambiarF("hasta", e.target.value)} />
                                </Box>
                                <Typography variant="caption" color="text.secondary">Estado de la orden (si no marcas ninguno, cualquier estado):</Typography>
                                <Box display="flex" gap={2} flexWrap="wrap">
                                    {ESTADOS.map((e) => (
                                        <FormControlLabel key={e.valor} label={e.texto}
                                            control={<Checkbox checked={f.estados.includes(e.valor)}
                                                onChange={(ev) => cambiarF("estados", ev.target.checked ? [...f.estados, e.valor] : f.estados.filter((x) => x !== e.valor))} />} />
                                    ))}
                                </Box>
                            </Box>
                        ) : null}

                        {f.destino === "cedulas" ? (
                            <TextField label="Cédulas (separadas por coma, espacio o línea)" fullWidth size="small" margin="dense" multiline minRows={2} value={f.cedulas}
                                onChange={(e) => cambiarF("cedulas", e.target.value)}
                                helperText="Sirve para probar con un cliente: recibe solo si aceptó avisos al comprar." />
                        ) : null}

                        <Box mt={1} display="flex" gap={1} flexWrap="wrap" alignItems="center">
                            <Button variant="outlined" onClick={verDestinatarios} disabled={!filtroCompleto(f) || !!trabajando}>{trabajando === "vista" ? "Consultando..." : "Ver a quién llegaría"}</Button>
                        </Box>
                        {vistaVigente ? (
                            <Alert severity={vistaVigente.suscripciones ? "success" : "warning"} sx={{ mt: 1 }}>
                                Llegaría a <b>{vistaVigente.suscripciones}</b> navegador(es){vistaVigente.clientes !== null && vistaVigente.clientes !== undefined ? <> · hay <b>{vistaVigente.clientes}</b> clientes con ese tipo de orden (solo reciben los que aceptaron avisos)</> : null}.
                                {vistaVigente.muestra.length ? (
                                    <Box display="flex" gap={0.5} flexWrap="wrap" mt={0.5}>
                                        {vistaVigente.muestra.map((m, i) => <Chip key={i} size="small" label={m.cedula || "sin compra"} />)}
                                    </Box>
                                ) : null}
                            </Alert>
                        ) : null}

                        <Typography variant="subtitle1" mt={2} mb={1}>3. Enviar</Typography>
                        <Box display="flex" gap={1} flexWrap="wrap">
                            <Button variant="outlined" onClick={probar} disabled={!valido || !!trabajando}>{trabajando === "prueba" ? "Enviando..." : "Enviarme una prueba a este navegador"}</Button>
                            <Button variant="contained" color="primary" onClick={enviar} disabled={!valido || !vistaVigente || !vistaVigente.suscripciones || !!trabajando}>
                                {trabajando === "envio" ? "Enviando..." : vistaVigente ? `Enviar a ${vistaVigente.suscripciones}` : "Enviar"}
                            </Button>
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                            Para enviar primero hay que ver a quién llegaría. Prueba antes con "Enviarme una prueba". Usa los avisos con medida: demasiados hacen que la gente los bloquee.
                        </Typography>
                    </CardContent>
                </Card>
            ) : null}

            {datos.porEvento.length ? (
                <Card variant="outlined" sx={{ mb: 2 }}>
                    <CardContent>
                        <Typography variant="subtitle1" mb={1}>Suscriptores por concierto (los que lo miraron)</Typography>
                        <Box display="flex" gap={1} flexWrap="wrap">
                            {datos.porEvento.map((e) => <Chip key={e.codigoEvento} label={`${e.codigoEvento}: ${e.total}`} onClick={() => setF({ ...FILTROS_INICIAL, destino: "miraron", codigoEvento: e.codigoEvento })} />)}
                        </Box>
                    </CardContent>
                </Card>
            ) : null}

            {datos.envios.length ? (
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="subtitle1" mb={1}>Últimos envíos</Typography>
                        <Table size="small">
                            <TableHead><TableRow><TableCell>Fecha</TableCell><TableCell>Aviso</TableCell><TableCell>Para</TableCell><TableCell align="right">Enviados</TableCell></TableRow></TableHead>
                            <TableBody>
                                {datos.envios.map((e) => (
                                    <TableRow key={e.id}>
                                        <TableCell>{e.fecha_ec}</TableCell>
                                        <TableCell><b>{e.titulo}</b><br />{e.cuerpo}</TableCell>
                                        <TableCell>{e.prueba ? "Prueba" : describirFiltro(e.filtros) || e.codigoEvento || "Todos"}</TableCell>
                                        <TableCell align="right">{e.enviados} / {e.total}{e.fallidos ? ` (${e.fallidos} fallidos)` : ""}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            ) : null}
        </Box>
    );
}
