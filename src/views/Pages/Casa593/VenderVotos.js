import { useEffect, useState } from "react";
import {
    Alert, Autocomplete, Box, Button, Card, CardContent, Checkbox, Chip, Divider, FormControlLabel,
    Grid, IconButton, InputAdornment, Link, MenuItem, TextField, Tooltip, Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import {
    AnularOrden, AprobarTransferenciaConAviso, BuscarClienteCasa593, ConfirmarCodigo, CrearCuenta, CrearOrden, DarVotos, DatosTransferencia,
    EstadoCliente, GenerarLink, OrdenesPendientes, Paquetes, PedirCodigo, VerificarPago, Votacion,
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

// ---------- Cliente: buscar (como "Buscar cliente" de la venta de tickets), o registrar / volver a vincular ----------
const ESTADOS_CLIENTE = {
    VINCULADO: { texto: "Vinculado", color: "success" },
    DESVINCULADO: { texto: "Desvinculado", color: "warning" },
    ALTA_PENDIENTE: { texto: "Registro sin terminar", color: "info" },
    SIN_VINCULO: { texto: "Compró antes", color: "default" },
};
const AVISO_CLIENTE = {
    DESVINCULADO: (c) => `Este número estuvo vinculado${c.correo ? ` a ${c.correo}` : ""}` +
        (c.motivo === "NO_EXISTE" ? ", pero La Casa 593 ya no reconoce ese vínculo." : " y el cliente lo desvinculó.") +
        " Para venderle hay que vincularlo de nuevo con el código que llega a su correo.",
    ALTA_PENDIENTE: () => "Este número empezó a registrarse por WhatsApp y no terminó. Completa los datos y envía el código.",
    SIN_VINCULO: (c) => `Este número compró antes (${c.compras || 0} ${Number(c.compras) === 1 ? "compra" : "compras"}) pero ya no está vinculado. ` +
        "Escribe su correo para vincularlo de nuevo con el código.",
    NUEVO: () => "Cliente nuevo: completa los datos. Se envía un código de 6 dígitos a su correo para crear la cuenta en La Casa 593 y vincularla a este WhatsApp.",
};
const DATOS_VACIOS = { telefono: "", correo: "", nombre: "", apellido: "", ciudad: "", cedula: "" };
const soloDigitos = (t) => String(t || "").replace(/\D/g, "");
const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c || "").trim());

// Errores del registro del cliente (campo -> texto). crearCuenta: el correo no tiene cuenta y hay que crearla.
export const erroresCliente = (d, { crearCuenta = false, acepto = false } = {}) => {
    const e = {};
    if (soloDigitos(d.telefono).length < 9) e.telefono = "WhatsApp del cliente (ej. 0991234567)";
    if (!correoValido(d.correo)) e.correo = "Correo válido (ahí llega el código)";
    if (d.cedula && ![10, 13].includes(soloDigitos(d.cedula).length)) e.cedula = "Cédula (10) o RUC (13 dígitos)";
    if (crearCuenta) {
        for (const k of ["nombre", "apellido", "ciudad"]) if (String(d[k] || "").trim().length < 2) e[k] = "Obligatorio para crear la cuenta";
        if (!acepto) e.acepto = "El cliente tiene que aceptar los términos";
    }
    return e;
};

function BuscadorCliente({ onElegir, onNuevo, notificar }) {
    const [texto, setTexto] = useState("");
    const [opciones, setOpciones] = useState([]);
    const [buscando, setBuscando] = useState(false);
    useEffect(() => {
        const q = texto.trim();
        if (q.length < 3) { setOpciones([]); return undefined; }
        const t = setTimeout(async () => {
            setBuscando(true);
            try {
                const r = await BuscarClienteCasa593(q);
                setOpciones(r?.success ? r.data || [] : []);
            } catch (_e) { setOpciones([]); notificar("No se pudo buscar el cliente", "error"); } finally { setBuscando(false); }
        }, 350);
        return () => clearTimeout(t);
    }, [texto]);

    // "Buscar" con un numero escrito: si no salio en la lista igual se consulta (puede estar vinculado)
    const buscarEscrito = () => {
        const q = texto.trim();
        const exacto = opciones.find((o) => soloDigitos(o.telefono).endsWith(soloDigitos(q).replace(/^0/, "")));
        if (exacto && soloDigitos(q).length >= 9) return onElegir(exacto);
        if (soloDigitos(q).length >= 9 && /^[\d\s+().-]+$/.test(q)) return onElegir({ telefono: q, estado: "" });
        if (opciones.length === 1) return onElegir(opciones[0]);
        notificar(opciones.length ? "Elige el cliente de la lista" : "No se encontró: revisa el dato o registra un cliente nuevo", "info");
    };

    return (
        <Box display="flex" gap={1} flexWrap="wrap" alignItems="flex-start">
            <Autocomplete sx={{ flex: 1, minWidth: 300 }} size="small" freeSolo options={opciones} loading={buscando} filterOptions={(x) => x}
                inputValue={texto} onInputChange={(_e, v) => setTexto(v)}
                getOptionLabel={(o) => (typeof o === "string" ? o : o.telefono)}
                onChange={(_e, v) => { if (v && typeof v === "object") onElegir(v); }}
                renderOption={(props, o) => (
                    <li {...props} key={o.telefono}>
                        <Box display="flex" justifyContent="space-between" alignItems="center" width="100%" gap={1}>
                            <Box>
                                <Typography variant="body2"><b>{[o.nombre, o.apellido].filter(Boolean).join(" ") || "Sin nombre"}</b> · {o.telefono}</Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {[o.correo, o.cedula ? `CI ${o.cedula}` : "", o.compras ? `${o.compras} compras` : ""].filter(Boolean).join(" · ") || "—"}
                                </Typography>
                            </Box>
                            <Chip size="small" label={ESTADOS_CLIENTE[o.estado]?.texto || o.estado} color={ESTADOS_CLIENTE[o.estado]?.color || "default"} />
                        </Box>
                    </li>
                )}
                renderInput={(params) => <TextField {...params} label="Buscar cliente (WhatsApp, cédula, correo o nombre)"
                    onKeyDown={(e) => { if (e.key === "Enter" && !opciones.length) { e.preventDefault(); buscarEscrito(); } }} />} />
            <Button variant="contained" startIcon={<SearchIcon />} onClick={buscarEscrito}>Buscar</Button>
            <Button variant="outlined" color="success" startIcon={<PersonAddIcon />}
                onClick={() => onNuevo(/^[\d\s+().-]+$/.test(texto.trim()) ? texto.trim() : "")}>Cliente nuevo</Button>
        </Box>
    );
}

// Datos del cliente en un solo formulario: vincular (correo con cuenta) o crear la cuenta (correo sin cuenta), con el codigo
function RegistroCliente({ inicial, aviso, onListo, notificar }) {
    const [datos, setDatos] = useState({ ...DATOS_VACIOS, ...inicial });
    const [acepto, setAcepto] = useState(false);
    const [codigoEnviado, setCodigoEnviado] = useState(false);
    const [codigo, setCodigo] = useState("");
    const [faltaCuenta, setFaltaCuenta] = useState(false);
    const [intento, setIntento] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const telefono = soloDigitos(datos.telefono);
    const errores = erroresCliente(datos, { crearCuenta: faltaCuenta, acepto });
    const ver = (k) => (intento ? errores[k] : undefined);
    const cambiar = (k, limpiar = (v) => v) => (e) => setDatos((d) => ({ ...d, [k]: limpiar(e.target.value) }));

    const listo = async (nombre) => {
        notificar(`Cliente vinculado: ${nombre || datos.nombre || telefono}`, "success");
        onListo({ ...datos, telefono });
    };
    const crearCuenta = async () => {
        const r = await CrearCuenta({ telefono, nombre: datos.nombre.trim(), apellido: datos.apellido.trim(), ciudad: datos.ciudad.trim() });
        if (r?.success) return listo(r.nombre);
        notificar(mensajeDe(r), "warning");
        if (["REGISTRO_EXPIRADO", "REGISTRO_INVALIDO", "EMAIL_YA_REGISTRADO", "TELEFONO_CON_CUENTA"].includes(r?.codigo)) {
            setFaltaCuenta(false); setCodigoEnviado(false); setCodigo("");
        }
    };
    const enviar = async () => {
        setIntento(true);
        if (errores.telefono || errores.correo || errores.cedula) return notificar("Revisa los campos marcados", "warning");
        setOcupado(true);
        try {
            const r = await PedirCodigo(telefono, datos.correo.trim().toLowerCase());
            if (r?.success) { setCodigoEnviado(true); notificar("Código enviado al correo del cliente (vale 10 minutos)", "success"); }
            else notificar(r?.sugerencia ? `¿Quisiste decir ${r.sugerencia}?` : mensajeDe(r), "warning");
        } catch (_e) { notificar("No se pudo enviar el código", "error"); } finally { setOcupado(false); }
    };
    const confirmar = async () => {
        setIntento(true);
        setOcupado(true);
        try {
            if (faltaCuenta) {
                // El codigo ya se confirmo: solo falta crear la cuenta con los datos del formulario
                if (Object.keys(errores).length) return notificar("Completa los datos marcados para crear la cuenta", "warning");
                return await crearCuenta();
            }
            const r = await ConfirmarCodigo(telefono, codigo, datos.correo.trim().toLowerCase());
            if (r?.success && r.faltaCrearCuenta) {
                setFaltaCuenta(true);
                // Con los datos ya escritos y los terminos aceptados se crea la cuenta en el mismo clic
                if (!Object.keys(erroresCliente(datos, { crearCuenta: true, acepto })).length) return await crearCuenta();
                return notificar("El correo no tiene cuenta: completa nombre, apellido y ciudad, y marca los términos", "info");
            }
            if (r?.success) return await listo(r.nombre);
            notificar(mensajeDe(r) + (r?.intentosRestantes ? ` Quedan ${r.intentosRestantes} intentos.` : ""), "warning");
            if (["CODIGO_EXPIRADO", "CODIGO_AGOTADO", "TELEFONO_CON_CUENTA"].includes(r?.codigo)) { setCodigoEnviado(false); setCodigo(""); }
        } catch (_e) { notificar("No se pudo vincular al cliente", "error"); } finally { setOcupado(false); }
    };

    const campo = (k, label, props = {}) => (
        <Grid item xs={12} sm={6} md={4} key={k}>
            <TextField fullWidth size="small" label={label} value={datos[k]} onChange={cambiar(k, props.limpiar)}
                error={!!ver(k)} helperText={ver(k) || props.ayuda || " "} disabled={props.disabled}
                inputProps={{ maxLength: props.max || 120, ...(props.inputProps || {}) }} />
        </Grid>
    );
    return (
        <Box>
            <Alert severity={faltaCuenta ? "info" : "warning"} sx={{ mb: 2 }}>
                {faltaCuenta ? <>El correo <b>{datos.correo}</b> no tiene cuenta en La Casa 593: con estos datos se crea (sin contraseña).</> : aviso}
            </Alert>
            <Grid container spacing={1.5}>
                {campo("telefono", "WhatsApp del cliente *", { disabled: codigoEnviado, limpiar: (v) => v.replace(/[^\d+\s]/g, ""), max: 20, ayuda: "Ej. 0991234567" })}
                {campo("correo", "Correo *", { disabled: codigoEnviado, limpiar: (v) => v.trim(), max: 254, ayuda: "Ahí llega el código de 6 dígitos" })}
                {campo("cedula", "Cédula o RUC", { limpiar: (v) => soloDigitos(v).slice(0, 13), max: 13, ayuda: "Para pagar con tarjeta" })}
                {campo("nombre", "Nombre" + (faltaCuenta ? " *" : ""), { ayuda: "Si el correo no tiene cuenta" })}
                {campo("apellido", "Apellido" + (faltaCuenta ? " *" : ""))}
                {campo("ciudad", "Ciudad" + (faltaCuenta ? " *" : ""))}
            </Grid>
            <FormControlLabel control={<Checkbox checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />}
                label={<span>El cliente leyó y <b>aceptó</b> los <Link href="https://lacasa593.com/terminos" target="_blank" rel="noreferrer">términos de La Casa 593</Link> (para crear la cuenta)</span>} />
            {ver("acepto") ? <Typography variant="caption" color="error" display="block">{ver("acepto")}</Typography> : null}

            <Box display="flex" gap={1} flexWrap="wrap" alignItems="center" mt={1}>
                {!codigoEnviado ? (
                    <Button variant="contained" disabled={ocupado} onClick={enviar}>Enviar código al correo</Button>
                ) : (
                    <>
                        {!faltaCuenta ? (
                            <TextField size="small" label="Código (6 dígitos)" value={codigo} sx={{ width: 170 }}
                                onChange={(e) => setCodigo(soloDigitos(e.target.value).slice(0, 6))} />
                        ) : null}
                        <Button variant="contained" color="success" disabled={ocupado || (!faltaCuenta && codigo.length !== 6)} onClick={confirmar}>
                            {faltaCuenta ? "Crear cuenta y vincular" : "Confirmar código"}
                        </Button>
                        <Button size="small" disabled={ocupado} onClick={() => { setCodigoEnviado(false); setCodigo(""); setFaltaCuenta(false); }}>
                            Cambiar correo o reenviar
                        </Button>
                    </>
                )}
            </Box>
        </Box>
    );
}

// Ficha del cliente vinculado (como los datos del comprador en la venta de tickets)
function FichaCliente({ datos, estado, onCambiar }) {
    const fila = (titulo, valor) => (
        <Grid item xs={6} md={3}>
            <Typography variant="caption" color="text.secondary">{titulo}</Typography>
            <Typography variant="body2"><b>{valor || "—"}</b></Typography>
        </Grid>
    );
    return (
        <Box>
            <Grid container spacing={1.5} mb={1}>
                {fila("Nombre", estado.nombre || [datos.nombre, datos.apellido].filter(Boolean).join(" "))}
                {fila("WhatsApp", datos.telefono)}
                {fila("Correo", datos.correo || estado.correo)}
                {fila("Cédula / RUC", datos.cedula)}
            </Grid>
            <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
                <Chip color="success" label="Vinculado a La Casa 593" />
                <Chip color="primary" label={`${estado.saldoVotos} votos sin usar`} />
                {estado.ordenesPendientes ? <Chip label={`${estado.ordenesPendientes} compras sin pagar`} /> : null}
                <Button size="small" onClick={onCambiar}>Cambiar cliente</Button>
            </Box>
        </Box>
    );
}

// ---------- Formulario de venta: se escribe lo necesario y se elige lo demas -> orden de compra ----------
const METODOS = [
    { valor: "pagoplux", texto: "Tarjeta (link PagoPlux)", ayuda: "Se genera un link de pago con tarjeta (pide cédula o RUC)." },
    { valor: "deuna", texto: "Banco Pichincha", ayuda: "Se genera un link que abre la app Deuna (Banco Pichincha) del cliente." },
    { valor: "banco", texto: "Banco Guayaquil", ayuda: "Paga en Banco Guayaquil, Facilito o la app del banco a COMNET - SPEED con su cédula (+ recargo de recaudación)." },
    { valor: "transferencia", texto: "Transferencia bancaria", ayuda: "Sin cargo por servicio. Se acredita al ver el dinero en la cuenta." },
];
// Metodos que necesitan la cedula del cliente (PagoPlux la pide; en el banco se paga con la cedula)
const PIDE_CEDULA = ["pagoplux", "banco"];
const FORM_VACIO = { paqueteId: "", metodo: "", cedula: "", transferenciaLlego: "no", referencia: "", participanteId: "" };
const LIMITE_VOTO = 100; // La Casa 593 acepta hasta 100 votos por llamada

// Errores del formulario (campo -> texto). Sin errores se puede generar la orden.
export const erroresVenta = (form, { tieneCedula }) => {
    const e = {};
    if (!form.paqueteId) e.paqueteId = "Elige el paquete";
    if (!form.metodo) e.metodo = "Elige cómo paga el cliente";
    if (PIDE_CEDULA.includes(form.metodo) && !tieneCedula && ![10, 13].includes(form.cedula.length)) e.cedula = "Cédula (10 dígitos) o RUC (13 dígitos)";
    if (form.metodo === "transferencia" && form.transferenciaLlego === "si" && form.referencia.trim().length < 3) e.referencia = "Escribe el N° de comprobante del banco";
    return e;
};

const textoTransferencia = (nombre, orden, datos) =>
    `Hola ${nombre || ""} 👋 Para tus votos de La Casa 593 (${orden.paquete || ""}, ${orden.votos} votos) transfiere *${dinero(Number(orden.montoCentavos) / 100)}* ` +
    `a *${datos.titular}*${datos.ruc ? ` (RUC ${datos.ruc})` : ""}:\n` +
    (datos.cuentas || []).map((c) => `• ${c.banco} Cta. ${c.tipo} ${c.numero}`).join("\n") +
    "\n\nLuego envíanos la foto del comprobante. ¡Gracias!";

function FormularioVenta({ telefono, estado, cedulaInicial = "", onCambio, notificar }) {
    const formInicial = { ...FORM_VACIO, cedula: soloDigitos(cedulaInicial).slice(0, 13) };
    const [paquetes, setPaquetes] = useState([]);
    const [pendientes, setPendientes] = useState({ data: [], tieneCedula: false });
    const [votacion, setVotacion] = useState(null);
    const [form, setForm] = useState(formInicial);
    const [intento, setIntento] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [resultado, setResultado] = useState(null);

    const cargar = async () => {
        try {
            const [p, o] = await Promise.all([Paquetes(), OrdenesPendientes(telefono)]);
            setPaquetes(p?.success ? p.data || [] : []);
            setPendientes({ data: o?.data || [], tieneCedula: !!o?.tieneCedula });
        } catch (_e) { notificar("No se pudieron cargar los paquetes", "error"); }
    };
    useEffect(() => { cargar(); setForm(formInicial); setResultado(null); setIntento(false); }, [telefono]);
    useEffect(() => { Votacion().then(setVotacion).catch(() => setVotacion({ success: false })); }, []);

    const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));
    const paquete = paquetes.find((p) => String(p.id) === String(form.paqueteId));
    const participantes = votacion?.success && votacion.abierta ? votacion.participantes || [] : [];
    const participante = participantes.find((p) => String(p.id) === String(form.participanteId)) || null;
    const errores = erroresVenta(form, pendientes);
    const ver = (campo) => (intento ? errores[campo] : undefined);
    const transferencia = form.metodo === "transferencia";
    const precio = paquete ? Number(paquete.precioCentavos) / 100 : 0;
    const cargo = paquete && !transferencia ? cargoDe(Number(paquete.votos)) : 0;

    // Mismo paquete sin pagar: se retoma esa compra (no se crea otra igual, igual que el bot)
    const obtenerOrden = async () => {
        const previa = pendientes.data.find((o) => o.paqueteId && String(o.paqueteId) === String(form.paqueteId));
        if (previa) { notificar("El cliente ya tenía ese paquete sin pagar: se usa esa compra", "info"); return previa; }
        const r = await CrearOrden(telefono, form.paqueteId);
        if (!r?.success) { notificar(mensajeDe(r), "warning"); return null; }
        return r;
    };

    // Si eligio participante, al acreditarse los votos se le dan todos (de a 100, lo maximo por llamada)
    const darAlParticipante = async (cantidad) => {
        if (!participante || !votacion?.jornadaId || !(cantidad > 0)) return 0;
        let dados = 0;
        while (dados < cantidad) {
            const n = Math.min(LIMITE_VOTO, cantidad - dados);
            const r = await DarVotos({ telefono, jornadaId: votacion.jornadaId, participanteId: participante.id, cantidad: n }).catch(() => null);
            if (!r?.success) { notificar(`Se dieron ${dados} votos a ${participante.nombre}. ${mensajeDe(r)}`, "warning"); break; }
            dados += Number(r.cantidad || n);
        }
        return dados;
    };

    const acreditada = async (orden, r) => {
        const dados = await darAlParticipante(Number(r.votosAcreditados || 0));
        setResultado({ tipo: "acreditada", orden, votos: r.votosAcreditados, saldo: Number(r.saldoVotos || 0) - dados, dados,
            jornadaCerrada: r.jornadaAbierta === false });
        onCambio(); cargar();
    };

    const generar = async (e) => {
        e.preventDefault();
        setIntento(true);
        if (Object.keys(errores).length) return notificar("Revisa los campos marcados", "warning");
        const ref = form.referencia.trim();
        const acreditarYa = transferencia && form.transferenciaLlego === "si";
        if (acreditarYa && !window.confirm(`¿La transferencia de ${dinero(precio)} ya está en la cuenta (comprobante ${ref})?\nSe acreditan los votos al cliente.`)) return;
        setOcupado(true);
        try {
            const orden = await obtenerOrden();
            if (!orden) return;
            if (acreditarYa) {
                const r = await AprobarTransferenciaConAviso(orden.ordenId, ref);
                if (r?.success) return acreditada(orden, r);
                // No se acredito (p. ej. comprobante ya usado): la orden queda pendiente con los datos de la transferencia
                notificar(r?.cancelado ? "No se acreditó: el comprobante ya se había usado. La orden quedó pendiente." : mensajeDe(r), "warning");
            }
            if (transferencia) {
                const d = await DatosTransferencia(telefono, orden.ordenId);
                if (!d?.success) return notificar(mensajeDe(d), "warning");
                setResultado({ tipo: "transferencia", orden, datos: d });
            } else {
                const r = await GenerarLink({ telefono, ordenId: orden.ordenId, cedula: PIDE_CEDULA.includes(form.metodo) ? form.cedula || undefined : undefined,
                    comision: 0, comisionTicketera: cargoDe(Number(orden.votos)), metodo: form.metodo });
                if (!r?.success) return notificar(r?.codigo === "CEDULA_REQUERIDA" ? "Falta la cédula o RUC del cliente" : mensajeDe(r), "warning");
                if (form.metodo === "banco") setResultado({ tipo: "banco", orden, codigo: r.codigo, cedula: r.cedula, totalCentavos: r.totalCentavos });
                else setResultado({ tipo: "link", orden, link: r.link, metodo: form.metodo });
            }
            onCambio(); cargar();
        } catch (_e) {
            notificar("No se pudo generar la orden", "error");
        } finally { setOcupado(false); }
    };

    const anular = async (o) => {
        if (!window.confirm(`¿Anular la compra ${o.paquete || ""} sin pagar?`)) return;
        const r = await AnularOrden(telefono, o.ordenId).catch(() => null);
        notificar(r?.success ? "Compra anulada" : mensajeDe(r), r?.success ? "success" : "warning");
        if (resultado?.orden?.ordenId === o.ordenId) setResultado(null);
        onCambio(); cargar();
    };
    const nuevaVenta = () => { setResultado(null); setForm(formInicial); setIntento(false); };

    if (resultado) {
        return <ResultadoVenta resultado={resultado} telefono={telefono} estado={estado} participante={participante} ocupado={ocupado}
            setOcupado={setOcupado} notificar={notificar} onAcreditada={acreditada} onNueva={nuevaVenta} />;
    }

    return (
        <Box component="form" onSubmit={generar} noValidate>
            {pendientes.data.length ? (
                <Alert severity="info" sx={{ mb: 2 }} icon={false}>
                    <Typography variant="subtitle2" mb={0.5}>Compras sin pagar de este cliente</Typography>
                    {pendientes.data.map((o) => (
                        <Box key={o.ordenId} display="flex" alignItems="center" gap={1} mb={0.5} flexWrap="wrap">
                            <Chip size="small" label={`${o.paquete} · ${o.votos} votos · ${dinero(o.montoCentavos / 100)}`} />
                            <Button size="small" onClick={() => setForm((f) => ({ ...f, paqueteId: String(o.paqueteId || "") }))}>Retomar</Button>
                            <Button size="small" color="error" onClick={() => anular(o)}>Anular</Button>
                        </Box>
                    ))}
                </Alert>
            ) : null}

            <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                    <TextField select fullWidth size="small" label="Paquete de votos" value={form.paqueteId} onChange={cambiar("paqueteId")}
                        error={!!ver("paqueteId")} helperText={ver("paqueteId") || " "}>
                        {paquetes.map((p) => (
                            <MenuItem key={p.id} value={String(p.id)}>
                                {p.destacado ? "⭐ " : ""}{p.nombre} · {p.votos} votos{Number(p.votosBonificados) > 0 ? ` (+${p.votosBonificados} de regalo)` : ""} · {dinero(p.precioCentavos / 100)}
                            </MenuItem>
                        ))}
                    </TextField>
                </Grid>
                <Grid item xs={12} md={6}>
                    <TextField select fullWidth size="small" label="Método de pago" value={form.metodo} onChange={cambiar("metodo")}
                        error={!!ver("metodo")} helperText={ver("metodo") || METODOS.find((m) => m.valor === form.metodo)?.ayuda || " "}>
                        {METODOS.map((m) => <MenuItem key={m.valor} value={m.valor}>{m.texto}</MenuItem>)}
                    </TextField>
                </Grid>

                {PIDE_CEDULA.includes(form.metodo) ? (
                    <Grid item xs={12} md={6}>
                        <TextField fullWidth size="small" label={pendientes.tieneCedula ? "Cédula o RUC (ya registrada, opcional)" : "Cédula o RUC del cliente"}
                            value={form.cedula} inputProps={{ inputMode: "numeric", maxLength: 13 }}
                            onChange={(e) => setForm((f) => ({ ...f, cedula: e.target.value.replace(/\D/g, "").slice(0, 13) }))}
                            error={!!ver("cedula")} helperText={ver("cedula") || (form.metodo === "banco" ? "Con esta cédula paga en el banco" : "La pide PagoPlux para el link de tarjeta")} />
                    </Grid>
                ) : null}

                {transferencia ? (
                    <>
                        <Grid item xs={12} md={6}>
                            <TextField select fullWidth size="small" label="¿La transferencia ya llegó?" value={form.transferenciaLlego} onChange={cambiar("transferenciaLlego")}
                                helperText=" ">
                                <MenuItem value="no">No: enviarle los datos de las cuentas</MenuItem>
                                <MenuItem value="si">Sí: ya veo el dinero en la cuenta</MenuItem>
                            </TextField>
                        </Grid>
                        {form.transferenciaLlego === "si" ? (
                            <Grid item xs={12} md={6}>
                                <TextField fullWidth size="small" label="N° de comprobante del banco" value={form.referencia} inputProps={{ maxLength: 60 }}
                                    onChange={cambiar("referencia")} error={!!ver("referencia")}
                                    helperText={ver("referencia") || "Acredita solo cuando veas el dinero. Queda guardado quién lo aprobó."} />
                            </Grid>
                        ) : null}
                    </>
                ) : null}

                <Grid item xs={12} md={6}>
                    <Autocomplete size="small" options={participantes} value={participante} disabled={!participantes.length}
                        getOptionLabel={(p) => p.nombre + (p.estado ? ` · ${p.estado}` : "")}
                        isOptionEqualToValue={(a, b) => String(a.id) === String(b.id)}
                        onChange={(_e, v) => setForm((f) => ({ ...f, participanteId: v ? String(v.id) : "" }))}
                        renderInput={(params) => <TextField {...params} label="Dar los votos a (opcional)"
                            helperText={participantes.length ? "Al confirmarse el pago se le dan todos los votos del paquete" : "No hay una votación abierta"} />} />
                </Grid>
            </Grid>

            {paquete ? (
                <Card variant="outlined" sx={{ bgcolor: "action.hover", mt: 1, mb: 2 }}>
                    <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 } }}>
                        <Typography variant="body2">
                            {paquete.nombre} · {paquete.votos} votos para <b>{estado?.nombre || telefono}</b>
                            {participante ? <> → se los da a <b>{participante.nombre}</b></> : null}
                        </Typography>
                        <Typography variant="body2">
                            Precio {dinero(precio)}{cargo ? <> + cargo por servicio {dinero(cargo)}</> : transferencia ? " (sin cargo por servicio)" : ""} ={" "}
                            <b>Total {dinero(precio + cargo)}</b>
                        </Typography>
                    </CardContent>
                </Card>
            ) : <Box mb={2} />}

            <Button type="submit" variant="contained" disabled={ocupado}>
                {ocupado ? "Generando..." : transferencia && form.transferenciaLlego === "si" ? "Generar orden y acreditar votos"
                    : transferencia ? "Generar orden y datos de transferencia" : "Generar orden y link de pago"}
            </Button>
        </Box>
    );
}

// ---------- Lo que sigue despues de generar la orden ----------
function ResultadoVenta({ resultado, telefono, estado, participante, ocupado, setOcupado, notificar, onAcreditada, onNueva }) {
    const { tipo, orden } = resultado;
    const [referencia, setReferencia] = useState("");
    const numeroWa = String(telefono).replace(/\D/g, "").replace(/^0/, "593");
    const monto = Number(orden.montoCentavos) / 100;
    const wa = (texto) => `https://wa.me/${numeroWa}?text=${encodeURIComponent(texto)}`;

    const verificar = async () => {
        setOcupado(true);
        try {
            const r = await VerificarPago(telefono, orden.ordenId);
            if (r?.success) await onAcreditada(orden, r);
            else notificar(mensajeDe(r), r?.codigo === "PAGO_PENDIENTE" ? "info" : "warning");
        } catch (_e) { notificar("No se pudo verificar el pago", "error"); } finally { setOcupado(false); }
    };
    const aprobar = async () => {
        const ref = referencia.trim();
        if (!window.confirm(`¿La transferencia de ${dinero(monto)} ya está en la cuenta (comprobante ${ref})?\nSe acreditan los votos al cliente.`)) return;
        setOcupado(true);
        try {
            const r = await AprobarTransferenciaConAviso(orden.ordenId, ref);
            if (r?.success) await onAcreditada(orden, r);
            else notificar(r?.cancelado ? "No se acreditó: el comprobante ya se había usado." : mensajeDe(r), "warning");
        } catch (_e) { notificar("No se pudo aprobar la transferencia", "error"); } finally { setOcupado(false); }
    };

    return (
        <Card variant="outlined" sx={{ bgcolor: "action.hover" }}>
            <CardContent>
                <Typography variant="subtitle1">Orden {orden.ordenId}</Typography>
                <Typography variant="body2" color="text.secondary" mb={1.5}>
                    {orden.paquete} · {orden.votos} votos · {estado?.nombre || telefono}{participante ? ` → ${participante.nombre}` : ""}
                </Typography>

                {tipo === "acreditada" ? (
                    <Alert severity="success" sx={{ mb: 2 }}>
                        Pago confirmado: <b>+{resultado.votos} votos</b>.
                        {resultado.dados ? <> Se dieron <b>{resultado.dados}</b> a {participante?.nombre}.</> : null} Saldo del cliente: <b>{resultado.saldo}</b>.
                        {resultado.jornadaCerrada ? " La votación cerró: quedan para la próxima." : ""}
                    </Alert>
                ) : null}

                {tipo === "link" ? (
                    <Box mb={2}>
                        <TextField fullWidth size="small" value={resultado.link} label={resultado.metodo === "deuna" ? "Link de Banco Pichincha (Deuna)" : "Link de pago con tarjeta"} InputProps={{
                            readOnly: true,
                            endAdornment: (<InputAdornment position="end">
                                <Tooltip title="Copiar"><IconButton onClick={() => { navigator.clipboard?.writeText(resultado.link); notificar("Link copiado", "success"); }}><ContentCopyIcon fontSize="small" /></IconButton></Tooltip>
                            </InputAdornment>),
                        }} sx={{ mb: 1 }} />
                        <Box display="flex" gap={1} flexWrap="wrap">
                            <Button variant="outlined" color="success" startIcon={<WhatsAppIcon />} target="_blank" rel="noreferrer"
                                href={wa(resultado.metodo === "deuna"
                                    ? `Hola ${estado?.nombre || ""} 👋 Paga tus votos de La Casa 593 (${orden.paquete || ""}) con tu app Deuna de Banco Pichincha: ${resultado.link}`
                                    : `Hola ${estado?.nombre || ""} 👋 Este es tu link para pagar tus votos de La Casa 593 (${orden.paquete || ""}): ${resultado.link}`)}>
                                Enviar por WhatsApp
                            </Button>
                            <Button variant="outlined" href={resultado.link} target="_blank" rel="noreferrer">Abrir link</Button>
                            <Button variant="contained" disabled={ocupado} onClick={verificar}>Ya pagó: verificar pago</Button>
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                            Cuando {resultado.metodo === "deuna" ? "Banco Pichincha (Deuna)" : "PagoPlux"} confirma el pago los votos se acreditan solos; "verificar" solo lo adelanta
                            {participante ? " y además le da los votos al participante elegido" : ""}.
                        </Typography>
                    </Box>
                ) : null}

                {tipo === "banco" ? (
                    <Box mb={2}>
                        <Typography variant="body2" mb={1}>
                            El cliente paga <b>{dinero(Number(resultado.totalCentavos) / 100)}</b> en <b>Banco Guayaquil, Facilito o la app del banco</b>:
                        </Typography>
                        <Box component="ul" sx={{ mt: 0, mb: 1.5, pl: 3 }}>
                            <li>Dice que paga a <b>COMNET - SPEED</b></li>
                            <li>Da su cédula: <b>{resultado.cedula}</b></li>
                            <li>Código de pago: <b>{resultado.codigo}</b></li>
                        </Box>
                        <Box display="flex" gap={1} flexWrap="wrap">
                            <Button variant="outlined" color="success" startIcon={<WhatsAppIcon />} target="_blank" rel="noreferrer"
                                href={wa(`Hola ${estado?.nombre || ""} 👋 Para pagar tus votos de La Casa 593 (${orden.paquete || ""}) acércate a Banco Guayaquil, Facilito o usa la app del banco: di que pagas a COMNET - SPEED, da tu cédula ${resultado.cedula} y paga ${dinero(Number(resultado.totalCentavos) / 100)} (código ${resultado.codigo}).`)}>
                                Enviar por WhatsApp
                            </Button>
                            <Button variant="contained" disabled={ocupado} onClick={verificar}>Ya pagó: verificar pago</Button>
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                            El banco tarda unos minutos en reportar el pago; se revisa solo cada 5 minutos y los votos se acreditan solos. "verificar" solo lo adelanta
                            {participante ? " y además le da los votos al participante elegido" : ""}.
                        </Typography>
                    </Box>
                ) : null}

                {tipo === "transferencia" ? (
                    <Box mb={2}>
                        <Typography variant="body2" mb={1}>
                            El cliente transfiere <b>{dinero(monto)}</b> (sin cargo por servicio) a <b>{resultado.datos.titular}</b>
                            {resultado.datos.ruc ? ` (RUC ${resultado.datos.ruc})` : ""}:
                        </Typography>
                        <Box component="ul" sx={{ mt: 0, mb: 1.5, pl: 3 }}>
                            {(resultado.datos.cuentas || []).map((c) => (
                                <li key={c.numero}><Typography variant="body2">{c.banco} · Cta. {c.tipo} <b>{c.numero}</b></Typography></li>
                            ))}
                        </Box>
                        <Button variant="outlined" color="success" startIcon={<WhatsAppIcon />} sx={{ mb: 2 }} target="_blank" rel="noreferrer"
                            href={wa(textoTransferencia(estado?.nombre, orden, resultado.datos))}>
                            Enviar datos por WhatsApp
                        </Button>
                        <Divider sx={{ mb: 1.5 }} />
                        <Typography variant="body2" mb={1}>Cuando el dinero llegue a la cuenta:</Typography>
                        <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
                            <TextField size="small" label="N° de comprobante del banco" value={referencia} inputProps={{ maxLength: 60 }}
                                onChange={(e) => setReferencia(e.target.value)} />
                            <Button variant="contained" color="success" disabled={ocupado || referencia.trim().length < 3} onClick={aprobar}>
                                Ya llegó: acreditar votos
                            </Button>
                        </Box>
                        <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                            La orden queda pendiente en la pestaña Órdenes (método Transferencia) hasta que la acredites.
                        </Typography>
                    </Box>
                ) : null}

                <Button onClick={onNueva}>Nueva venta</Button>
            </CardContent>
        </Card>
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
    const [datos, setDatos] = useState(null);       // cliente elegido o registrado (telefono, correo, nombre, cedula...)
    const [estado, setEstado] = useState(null);     // estado en La Casa 593 (vinculado, saldo, compras sin pagar)
    const [registro, setRegistro] = useState(null); // { inicial, aviso }: formulario para vincular / crear la cuenta
    const [cargando, setCargando] = useState(false);
    const telefono = soloDigitos(datos?.telefono);

    // Un error consultando a La Casa 593 se muestra como error: nunca como "no vinculado"
    const consultar = async (tel = telefono) => {
        if (!tel) return null;
        setCargando(true);
        try {
            const r = await EstadoCliente(tel);
            if (r?.success) { setEstado(r); return r; }
            notificar(`No se pudo consultar el cliente en La Casa 593. ${mensajeDe(r)}`, "error");
        } catch (_e) { notificar("No se pudo consultar el cliente", "error"); } finally { setCargando(false); }
        return null;
    };

    const elegir = async (c) => {
        const d = { ...DATOS_VACIOS, ...Object.fromEntries(Object.keys(DATOS_VACIOS).map((k) => [k, c[k] || ""])) };
        setDatos(d); setEstado(null); setRegistro(null);
        const r = await consultar(soloDigitos(d.telefono));
        if (!r || r.vinculado) return;
        setEstado(null);
        // Estaba vinculado pero La Casa 593 ya no lo reconoce (o lo acaba de dar de baja): se vuelve a vincular con sus datos
        const tipo = r.desvinculado || c.estado === "VINCULADO" ? "DESVINCULADO" : AVISO_CLIENTE[c.estado] ? c.estado : "NUEVO";
        setRegistro({ inicial: d, aviso: AVISO_CLIENTE[tipo]({ ...c, motivo: r.desvinculado || c.estado === "VINCULADO" ? "NO_EXISTE" : c.motivo }) });
    };
    const nuevo = (tel) => {
        setDatos(null); setEstado(null);
        setRegistro({ inicial: { ...DATOS_VACIOS, telefono: tel }, aviso: AVISO_CLIENTE.NUEVO() });
    };
    const registrado = async (d) => {
        setDatos(d);
        const r = await consultar(soloDigitos(d.telefono));
        if (r?.vinculado) setRegistro(null);
    };
    const cambiarCliente = () => { setDatos(null); setEstado(null); setRegistro(null); };

    return (
        <Box>
            <Paso numero="1" titulo="Cliente">
                {estado?.vinculado && datos ? (
                    <FichaCliente datos={datos} estado={estado} onCambiar={cambiarCliente} />
                ) : (
                    <>
                        <BuscadorCliente onElegir={elegir} onNuevo={nuevo} notificar={notificar} />
                        {cargando ? <Typography variant="body2" color="text.secondary" mt={1}>Consultando a La Casa 593...</Typography> : null}
                        {registro ? (
                            <Box mt={2}>
                                <RegistroCliente key={`${registro.inicial.telefono}|${registro.aviso}`} inicial={registro.inicial} aviso={registro.aviso}
                                    onListo={registrado} notificar={notificar} />
                            </Box>
                        ) : null}
                    </>
                )}
            </Paso>

            {estado?.vinculado && datos ? (
                <>
                    <Paso numero="2" titulo="Nueva venta (orden de compra)">
                        <FormularioVenta telefono={telefono} estado={estado} cedulaInicial={datos.cedula} notificar={notificar} onCambio={() => consultar()} />
                    </Paso>
                    <Paso numero="3" titulo="Dar votos a un participante">
                        <Dar telefono={telefono} estado={estado} notificar={notificar} onCambio={() => consultar()} />
                    </Paso>
                </>
            ) : null}
        </Box>
    );
}
