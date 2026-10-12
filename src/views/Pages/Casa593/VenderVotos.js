import { useEffect, useState } from "react";
import {
    Alert, Autocomplete, Box, Button, Card, CardActionArea, CardContent, Checkbox, Chip, Divider, FormControlLabel,
    Grid, IconButton, InputAdornment, Link, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import {
    AnularOrden, AprobarTransferenciaCasa593, ConfirmarCodigo, CrearCuenta, CrearOrden, DarVotos, DatosTransferencia, EstadoCliente,
    GenerarLink, OrdenesPendientes, Paquetes, PedirCodigo, VerificarPago, Votacion,
} from "utils/Casa593AdminQuery";
import { dinero } from "./comunes";

// Cargo por servicio del link de pago: MISMA tabla que el bot ("Código resultado orden casa 593"),
// para que el cliente pague igual compre por WhatsApp o desde la pagina. votos del plan -> dolares
const CARGO_POR_PLAN = { 10: 0.36, 30: 0.43, 75: 0.55, 300: 1.01 };
const CARGO_OTRO_PLAN = 1.0;
const cargoDe = (votos) => (CARGO_POR_PLAN[votos] !== undefined ? CARGO_POR_PLAN[votos] : CARGO_OTRO_PLAN);

const MENSAJES = {
    DEMASIADAS_SOLICITUDES: "Demasiados intentos seguidos. Espera unos minutos.",
    CODIGO_INVALIDO: "El código no es correcto.",
    CODIGO_EXPIRADO: "El código venció. Pide uno nuevo.",
    CODIGO_AGOTADO: "Se agotaron los intentos de ese código. Pide uno nuevo.",
    CUENTA_BLOQUEADA: "La cuenta de La Casa 593 está bloqueada.",
    TELEFONO_CON_CUENTA: "Este número ya creó una cuenta antes: vincúlalo con el correo con el que se registró.",
    EMAIL_NO_ENTREGABLE: "Ese correo no recibe mensajes. Usa otro.",
    REGISTRO_EXPIRADO: "Pasaron más de 15 minutos. Vuelve a pedir el código.",
    REGISTRO_INVALIDO: "El alta ya no es válida. Vuelve a pedir el código.",
    EMAIL_YA_REGISTRADO: "Ese correo ya tiene cuenta. Pide el código otra vez para vincularla.",
    DEMASIADAS_ORDENES_PENDIENTES: "El cliente ya tiene 3 compras sin pagar. Paga o anula una.",
    COMPRAS_SUSPENDIDAS: "La cuenta no puede comprar ni usar votos.",
    USUARIO_NO_VERIFICADO: "La cuenta no tiene el correo verificado.",
    PAQUETE_NO_ENCONTRADO: "Ese paquete ya no está a la venta.",
    LINK_NO_GENERADO: "La pasarela no generó el link. Intenta de nuevo.",
    METODO_NO_DISPONIBLE: "Ese método todavía no está activo (falta la actualización de la base de datos).",
    REFERENCIA_INVALIDA: "Escribe el número de comprobante (3 a 60 caracteres).",
    TRANSFERENCIA_EN_REVISION: "Hay un comprobante por revisar: apruébalo en la pestaña Órdenes.",
    PAGO_PENDIENTE: "Todavía no se registra el pago. Espera 1-2 minutos y vuelve a verificar.",
    MONTO_NO_COINCIDE: "El monto pagado no coincide con la compra. Revísalo en Órdenes.",
    SALDO_INSUFICIENTE: "El cliente no tiene tantos votos.",
    JORNADA_NO_ABIERTA: "La votación está cerrada.",
    PARTICIPANTE_NO_HABILITADO: "Ese participante ya no está habilitado.",
    VINCULO_NO_ENCONTRADO: "El número ya no está vinculado. Búscalo de nuevo.",
    SERVICIO_OCUPADO: "Hay muchas solicitudes en este momento. Intenta en unos segundos.",
    TIEMPO_AGOTADO: "La Casa 593 tardó demasiado. Intenta de nuevo.",
};
const mensajeDe = (r) => MENSAJES[r?.codigo] || r?.mensaje || "No se pudo completar. Intenta de nuevo.";

function Paso({ numero, titulo, children }) {
    return (
        <Card variant="outlined" sx={{ mb: 2 }}>
            <CardContent>
                <Typography variant="subtitle1" mb={1.5}><Chip size="small" label={numero} sx={{ mr: 1 }} />{titulo}</Typography>
                {children}
            </CardContent>
        </Card>
    );
}

// ---------- Vincular o crear la cuenta del cliente ----------
function Vincular({ telefono, onListo, notificar }) {
    const [correo, setCorreo] = useState("");
    const [codigoEnviado, setCodigoEnviado] = useState(false);
    const [codigo, setCodigo] = useState("");
    const [alta, setAlta] = useState(false);
    const [datos, setDatos] = useState({ nombre: "", apellido: "", ciudad: "" });
    const [acepto, setAcepto] = useState(false);
    const [ocupado, setOcupado] = useState(false);

    const enviar = async () => {
        setOcupado(true);
        try {
            const r = await PedirCodigo(telefono, correo);
            if (r?.success) { setCodigoEnviado(true); notificar("Código enviado al correo del cliente (vale 10 minutos)", "success"); }
            else notificar(r?.sugerencia ? `¿Quisiste decir ${r.sugerencia}?` : mensajeDe(r), "warning");
        } catch (_e) { notificar("No se pudo enviar el código", "error"); } finally { setOcupado(false); }
    };
    const confirmar = async () => {
        setOcupado(true);
        try {
            const r = await ConfirmarCodigo(telefono, codigo, correo);
            if (r?.success && r.faltaCrearCuenta) { setAlta(true); notificar("El correo no tiene cuenta: completa los datos para crearla", "info"); }
            else if (r?.success) { notificar(`Cliente vinculado: ${r.nombre || ""}`, "success"); onListo(); }
            else {
                notificar(mensajeDe(r) + (r?.intentosRestantes ? ` Quedan ${r.intentosRestantes} intentos.` : ""), "warning");
                if (["CODIGO_EXPIRADO", "CODIGO_AGOTADO", "TELEFONO_CON_CUENTA"].includes(r?.codigo)) { setCodigoEnviado(false); setCodigo(""); }
            }
        } catch (_e) { notificar("No se pudo confirmar el código", "error"); } finally { setOcupado(false); }
    };
    const crear = async () => {
        setOcupado(true);
        try {
            const r = await CrearCuenta({ telefono, ...datos });
            if (r?.success) { notificar(`Cuenta creada y vinculada: ${r.nombre || datos.nombre}`, "success"); onListo(); }
            else {
                notificar(mensajeDe(r), "warning");
                if (["REGISTRO_EXPIRADO", "REGISTRO_INVALIDO", "EMAIL_YA_REGISTRADO", "TELEFONO_CON_CUENTA"].includes(r?.codigo)) {
                    setAlta(false); setCodigoEnviado(false); setCodigo("");
                }
            }
        } catch (_e) { notificar("No se pudo crear la cuenta", "error"); } finally { setOcupado(false); }
    };

    if (alta) {
        const valido = ["nombre", "apellido", "ciudad"].every((k) => datos[k].trim().length >= 2) && acepto;
        return (
            <Box>
                <Alert severity="info" sx={{ mb: 2 }}>El correo <b>{correo}</b> no tiene cuenta en La Casa 593. Completa los datos para crearla (sin contraseña).</Alert>
                <Grid container spacing={1.5} mb={1}>
                    {["nombre", "apellido", "ciudad"].map((k) => (
                        <Grid item xs={12} sm={4} key={k}>
                            <TextField fullWidth size="small" label={k[0].toUpperCase() + k.slice(1)} value={datos[k]}
                                inputProps={{ maxLength: 120 }} onChange={(e) => setDatos({ ...datos, [k]: e.target.value })} />
                        </Grid>
                    ))}
                </Grid>
                <FormControlLabel sx={{ mb: 1 }} control={<Checkbox checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />}
                    label={<span>El cliente leyó y <b>aceptó</b> los <Link href="https://lacasa593.com/terminos" target="_blank" rel="noreferrer">términos de La Casa 593</Link></span>} />
                <Box><Button variant="contained" disabled={!valido || ocupado} onClick={crear}>Crear cuenta y vincular</Button></Box>
            </Box>
        );
    }
    return (
        <Box>
            <Alert severity="warning" sx={{ mb: 2 }}>Este número no está vinculado. El cliente recibirá un código de 6 dígitos en su correo.</Alert>
            <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                <TextField size="small" label="Correo del cliente" value={correo} onChange={(e) => setCorreo(e.target.value.trim())} sx={{ minWidth: 280 }} disabled={codigoEnviado} />
                {!codigoEnviado ? (
                    <Button variant="contained" disabled={ocupado || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)} onClick={enviar}>Enviar código</Button>
                ) : (
                    <>
                        <TextField size="small" label="Código (6 dígitos)" value={codigo} sx={{ width: 160 }}
                            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} />
                        <Button variant="contained" disabled={ocupado || codigo.length !== 6} onClick={confirmar}>Confirmar</Button>
                        <Button size="small" onClick={() => { setCodigoEnviado(false); setCodigo(""); }}>Cambiar correo</Button>
                    </>
                )}
            </Box>
        </Box>
    );
}

// ---------- Comprar votos: paquete -> link de pago -> verificar ----------
function Comprar({ telefono, estado, onCambio, notificar }) {
    const [paquetes, setPaquetes] = useState([]);
    const [pendientes, setPendientes] = useState({ data: [], tieneCedula: false });
    const [orden, setOrden] = useState(null);
    const [cedula, setCedula] = useState("");
    const [link, setLink] = useState("");
    const [ocupado, setOcupado] = useState(false);
    // Como paga el cliente: tarjeta (link PagoPlux), deuna (link de la app Deuna) o transferencia (lo confirma el admin)
    const [metodo, setMetodo] = useState("pagoplux");
    const [transferencia, setTransferencia] = useState(null);
    const [referencia, setReferencia] = useState("");

    const cargar = async () => {
        try {
            const [p, o] = await Promise.all([Paquetes(), OrdenesPendientes(telefono)]);
            setPaquetes(p?.success ? p.data || [] : []);
            setPendientes({ data: o?.data || [], tieneCedula: !!o?.tieneCedula });
        } catch (_e) { notificar("No se pudieron cargar los paquetes", "error"); }
    };
    useEffect(() => { cargar(); setOrden(null); setLink(""); }, [telefono]);
    // Al cambiar de compra o de metodo se empieza de cero (el link anterior queda en el historial de la orden)
    useEffect(() => { setLink(""); setTransferencia(null); setReferencia(""); }, [orden?.ordenId, metodo]);
    useEffect(() => {
        if (metodo !== "transferencia" || !orden) return;
        DatosTransferencia(telefono, orden.ordenId)
            .then((r) => (r?.success ? setTransferencia(r) : notificar(mensajeDe(r), "warning")))
            .catch(() => notificar("No se pudieron cargar las cuentas", "error"));
    }, [metodo, orden?.ordenId]);

    const elegir = async (paquete) => {
        // Si ya tiene ese paquete sin pagar, se retoma esa compra (igual que el bot)
        const previa = pendientes.data.find((o) => o.paqueteId && String(o.paqueteId) === String(paquete.id));
        if (previa) { setOrden({ ...previa, tieneCedula: pendientes.tieneCedula }); setLink(""); return notificar("Retomamos la compra sin pagar de ese paquete", "info"); }
        setOcupado(true);
        try {
            const r = await CrearOrden(telefono, paquete.id);
            if (r?.success) { setOrden(r); setLink(""); onCambio(); cargar(); }
            else notificar(mensajeDe(r), "warning");
        } catch (_e) { notificar("No se pudo crear la compra", "error"); } finally { setOcupado(false); }
    };
    const generarLink = async () => {
        setOcupado(true);
        try {
            const r = await GenerarLink({ telefono, ordenId: orden.ordenId, cedula: metodo === "deuna" ? undefined : cedula || undefined,
                comision: 0, comisionTicketera: cargoDe(Number(orden.votos)), metodo });
            if (r?.success) { setLink(r.link); cargar(); }
            else notificar(r?.codigo === "CEDULA_REQUERIDA" ? "Falta la cédula o RUC del cliente" : mensajeDe(r), "warning");
        } catch (_e) { notificar("No se pudo generar el link", "error"); } finally { setOcupado(false); }
    };
    const verificar = async () => {
        setOcupado(true);
        try {
            const r = await VerificarPago(telefono, orden.ordenId);
            if (r?.success) {
                notificar(`Pago confirmado: +${r.votosAcreditados} votos. Saldo: ${r.saldoVotos}` + (r.jornadaAbierta === false ? " (la votación cerró: quedan para la próxima)" : ""), "success");
                setOrden(null); setLink(""); onCambio(); cargar();
            } else notificar(mensajeDe(r), r?.codigo === "PAGO_PENDIENTE" ? "info" : "warning");
        } catch (_e) { notificar("No se pudo verificar el pago", "error"); } finally { setOcupado(false); }
    };
    const aprobarTransferencia = async () => {
        const ref = referencia.trim();
        if (!window.confirm(`¿La transferencia de ${dinero(monto)} ya está en la cuenta (comprobante ${ref})?\nSe acreditan los votos al cliente.`)) return;
        setOcupado(true);
        try {
            const r = await AprobarTransferenciaCasa593(orden.ordenId, ref);
            if (r?.success) {
                notificar(`Transferencia aprobada: +${r.votosAcreditados} votos. Saldo: ${r.saldoVotos}`, "success");
                setOrden(null); onCambio(); cargar();
            } else notificar(mensajeDe(r), "warning");
        } catch (_e) { notificar("No se pudo aprobar la transferencia", "error"); } finally { setOcupado(false); }
    };
    const anular = async (o) => {
        if (!window.confirm(`¿Anular la compra ${o.paquete || ""} sin pagar?`)) return;
        const r = await AnularOrden(telefono, o.ordenId).catch(() => null);
        notificar(r?.success ? "Compra anulada" : mensajeDe(r), r?.success ? "success" : "warning");
        if (orden?.ordenId === o.ordenId) { setOrden(null); setLink(""); }
        onCambio(); cargar();
    };

    const monto = orden ? Number(orden.montoCentavos) / 100 : 0;
    const cargo = orden ? cargoDe(Number(orden.votos)) : 0;
    const textoWhatsApp = encodeURIComponent(metodo === "deuna"
        ? `Hola ${estado?.nombre || ""} 👋 Paga tus votos de La Casa 593 (${orden?.paquete || ""}) con tu app Deuna: ${link}`
        : `Hola ${estado?.nombre || ""} 👋 Este es tu link para pagar tus votos de La Casa 593 (${orden?.paquete || ""}): ${link}`);
    const numeroWa = String(telefono).replace(/\D/g, "").replace(/^0/, "593");

    return (
        <Box>
            {pendientes.data.length ? (
                <Box mb={2}>
                    <Typography variant="subtitle2" mb={0.5}>Compras sin pagar</Typography>
                    {pendientes.data.map((o) => (
                        <Box key={o.ordenId} display="flex" alignItems="center" gap={1} mb={0.5} flexWrap="wrap">
                            <Chip size="small" label={`${o.paquete} · ${o.votos} votos · ${dinero(o.montoCentavos / 100)}`} />
                            <Button size="small" onClick={() => { setOrden({ ...o, tieneCedula: pendientes.tieneCedula }); setLink(""); }}>Pagar</Button>
                            <Button size="small" color="error" onClick={() => anular(o)}>Anular</Button>
                        </Box>
                    ))}
                </Box>
            ) : null}

            <Typography variant="subtitle2" mb={1}>Paquetes</Typography>
            <Grid container spacing={1.5} mb={2}>
                {paquetes.map((p) => (
                    <Grid item xs={6} md={3} key={p.id}>
                        <Card variant="outlined" sx={{ borderColor: orden?.paqueteId === p.id ? "primary.main" : undefined }}>
                            <CardActionArea disabled={ocupado} onClick={() => elegir(p)}>
                                <CardContent sx={{ textAlign: "center" }}>
                                    <Typography variant="subtitle2">{p.destacado ? "⭐ " : ""}{p.nombre}</Typography>
                                    <Typography variant="h6">{p.votos} votos</Typography>
                                    <Typography variant="body2">{dinero(p.precioCentavos / 100)} + cargo {dinero(cargoDe(p.votos))}</Typography>
                                </CardContent>
                            </CardActionArea>
                        </Card>
                    </Grid>
                ))}
            </Grid>

            {orden ? (
                <Card variant="outlined" sx={{ bgcolor: "action.hover" }}>
                    <CardContent>
                        <Typography variant="subtitle1">{orden.paquete} · {orden.votos} votos</Typography>
                        <Typography variant="body2">
                            {metodo === "transferencia"
                                ? <>Transferencia sin cargo por servicio: <b>Total {dinero(monto)}</b></>
                                : <>Precio {dinero(monto)} + cargo por servicio {dinero(cargo)} = <b>Total {dinero(monto + cargo)}</b></>}
                        </Typography>
                        <ToggleButtonGroup size="small" exclusive color="primary" value={metodo} sx={{ mt: 1.5 }}
                            onChange={(_e, v) => v && setMetodo(v)}>
                            <ToggleButton value="pagoplux">Tarjeta</ToggleButton>
                            <ToggleButton value="deuna">Deuna</ToggleButton>
                            <ToggleButton value="transferencia">Transferencia</ToggleButton>
                        </ToggleButtonGroup>
                        <Divider sx={{ my: 1.5 }} />
                        {metodo === "transferencia" ? (
                            !transferencia ? <Typography color="text.secondary">Cargando cuentas...</Typography> : (
                                <Box>
                                    <Typography variant="body2" mb={1}>
                                        El cliente transfiere <b>{dinero(monto)}</b> a <b>{transferencia.titular}</b> (RUC {transferencia.ruc}):
                                    </Typography>
                                    <Box component="ul" sx={{ mt: 0, mb: 1.5, pl: 3 }}>
                                        {(transferencia.cuentas || []).map((c) => (
                                            <li key={c.numero}><Typography variant="body2">{c.banco} · Cta. {c.tipo} <b>{c.numero}</b></Typography></li>
                                        ))}
                                    </Box>
                                    <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
                                        <TextField size="small" label="N° de comprobante del banco" value={referencia} inputProps={{ maxLength: 60 }}
                                            onChange={(e) => setReferencia(e.target.value)} />
                                        <Button variant="contained" color="success" disabled={ocupado || referencia.trim().length < 3} onClick={aprobarTransferencia}>
                                            Ya llegó: acreditar votos
                                        </Button>
                                    </Box>
                                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                                        Acredita solo cuando veas el dinero en la cuenta. Queda guardado quién lo aprobó.
                                    </Typography>
                                </Box>
                            )
                        ) : !link ? (
                            <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
                                {metodo === "pagoplux" && !orden.tieneCedula ? (
                                    <TextField size="small" label="Cédula o RUC del cliente" value={cedula}
                                        onChange={(e) => setCedula(e.target.value.replace(/\D/g, "").slice(0, 13))} />
                                ) : null}
                                <Button variant="contained" disabled={ocupado || (metodo === "pagoplux" && !orden.tieneCedula && cedula.length !== 10 && cedula.length !== 13)} onClick={generarLink}>
                                    {ocupado ? "Generando..." : metodo === "deuna" ? "Generar link de Deuna" : "Generar link de pago"}
                                </Button>
                            </Box>
                        ) : (
                            <Box>
                                <TextField fullWidth size="small" value={link} InputProps={{
                                    readOnly: true,
                                    endAdornment: (<InputAdornment position="end">
                                        <Tooltip title="Copiar"><IconButton onClick={() => { navigator.clipboard?.writeText(link); notificar("Link copiado", "success"); }}><ContentCopyIcon fontSize="small" /></IconButton></Tooltip>
                                    </InputAdornment>),
                                }} sx={{ mb: 1 }} />
                                <Box display="flex" gap={1} flexWrap="wrap">
                                    <Button variant="outlined" color="success" startIcon={<WhatsAppIcon />} href={`https://wa.me/${numeroWa}?text=${textoWhatsApp}`} target="_blank" rel="noreferrer">Enviar por WhatsApp</Button>
                                    <Button variant="outlined" href={link} target="_blank" rel="noreferrer">Abrir link</Button>
                                    <Button variant="contained" disabled={ocupado} onClick={verificar}>Ya pagó: verificar pago</Button>
                                </Box>
                                <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                                    Cuando {metodo === "deuna" ? "Deuna" : "PagoPlux"} confirma el pago los votos se acreditan solos; "verificar" solo lo adelanta.
                                </Typography>
                            </Box>
                        )}
                    </CardContent>
                </Card>
            ) : null}
        </Box>
    );
}

// ---------- Dar votos comprados a un participante ----------
function Dar({ telefono, estado, onCambio, notificar }) {
    const [votacion, setVotacion] = useState(null);
    const [participante, setParticipante] = useState(null);
    const [cantidad, setCantidad] = useState("");
    const [ocupado, setOcupado] = useState(false);
    useEffect(() => { Votacion().then(setVotacion).catch(() => setVotacion({ success: false })); }, []);
    const saldo = Number(estado?.saldoVotos || 0);
    const maximo = Math.min(saldo, 100);
    const n = parseInt(cantidad, 10) || 0;

    const dar = async () => {
        if (!window.confirm(`¿Dar ${n} ${n === 1 ? "voto" : "votos"} a ${participante.nombre}?`)) return;
        setOcupado(true);
        try {
            const r = await DarVotos({ telefono, jornadaId: votacion.jornadaId, participanteId: participante.id, cantidad: n });
            if (r?.success) { notificar(`¡Listo! ${r.cantidad} votos para ${r.participante || participante.nombre}. Saldo: ${r.saldoVotos}`, "success"); setCantidad(""); onCambio(); }
            else notificar(mensajeDe(r), "warning");
        } catch (_e) { notificar("No se pudieron dar los votos", "error"); } finally { setOcupado(false); }
    };

    if (!votacion) return <Typography color="text.secondary">Cargando votación...</Typography>;
    if (!votacion.success || !votacion.abierta) return <Alert severity="info">No hay una votación abierta en este momento.</Alert>;
    if (saldo <= 0) return <Alert severity="info">El cliente no tiene votos sin usar. Cómprale un paquete primero.</Alert>;
    return (
        <Box>
            <Typography variant="body2" mb={1.5}>{votacion.titulo} · el cliente tiene <b>{saldo}</b> votos sin usar</Typography>
            <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                <Autocomplete sx={{ minWidth: 300 }} size="small" options={votacion.participantes || []}
                    getOptionLabel={(p) => p.nombre + (p.estado ? ` · ${p.estado}` : "")} value={participante} onChange={(_e, v) => setParticipante(v)}
                    renderInput={(params) => <TextField {...params} label="Participante" />} />
                <TextField size="small" type="number" label={`Votos (1 a ${maximo})`} value={cantidad} sx={{ width: 150 }}
                    inputProps={{ min: 1, max: maximo }} onChange={(e) => setCantidad(e.target.value)} />
                <Button size="small" onClick={() => setCantidad(String(maximo))}>Todos</Button>
                <Button variant="contained" disabled={ocupado || !participante || n < 1 || n > maximo} onClick={dar}>Dar votos</Button>
            </Box>
        </Box>
    );
}

export default function VenderVotos({ notificar }) {
    const [telefonoTexto, setTelefonoTexto] = useState("");
    const [telefono, setTelefono] = useState("");
    const [estado, setEstado] = useState(null);
    const [cargando, setCargando] = useState(false);

    const consultar = async (tel = telefono) => {
        if (!tel) return;
        setCargando(true);
        try {
            const r = await EstadoCliente(tel);
            if (r?.success) setEstado(r);
            else { setEstado(null); notificar(mensajeDe(r), "warning"); }
        } catch (_e) { notificar("No se pudo consultar el cliente", "error"); } finally { setCargando(false); }
    };
    const buscar = () => {
        const tel = telefonoTexto.replace(/\D/g, "");
        if (tel.length < 9) return notificar("Escribe el número de WhatsApp del cliente (ej. 0991234567)", "warning");
        setTelefono(tel); setEstado(null); consultar(tel);
    };

    return (
        <Box>
            <Paso numero="1" titulo="Cliente">
                <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
                    <TextField size="small" label="WhatsApp del cliente" placeholder="0991234567" value={telefonoTexto}
                        onChange={(e) => setTelefonoTexto(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscar()} />
                    <Button variant="contained" startIcon={<SearchIcon />} disabled={cargando} onClick={buscar}>Buscar</Button>
                    {estado?.vinculado ? (
                        <Box display="flex" gap={1} flexWrap="wrap">
                            <Chip color="success" label={`${estado.nombre || "Cliente"} · ${estado.correo || ""}`} />
                            <Chip color="primary" label={`${estado.saldoVotos} votos sin usar`} />
                            {estado.ordenesPendientes ? <Chip label={`${estado.ordenesPendientes} compras sin pagar`} /> : null}
                        </Box>
                    ) : null}
                </Box>
                {telefono && estado && !estado.vinculado ? (
                    <Box mt={2}><Vincular telefono={telefono} notificar={notificar} onListo={() => consultar()} /></Box>
                ) : null}
            </Paso>

            {estado?.vinculado ? (
                <>
                    <Paso numero="2" titulo="Comprar votos">
                        <Comprar telefono={telefono} estado={estado} notificar={notificar} onCambio={() => consultar()} />
                    </Paso>
                    <Paso numero="3" titulo="Dar votos a un participante">
                        <Dar telefono={telefono} estado={estado} notificar={notificar} onCambio={() => consultar()} />
                    </Paso>
                </>
            ) : null}
        </Box>
    );
}
