import * as XLSX from "xlsx";
import { Box, Button, Chip, TextField } from "@mui/material";

// WhatsApp del bot de La Casa 593 (SendFlow): el aviso al cliente lo invita a volver a ese chat para dar sus votos
export const BOT_WHATSAPP_CASA593 = "593980009000";
export const linkAvisoAprobada = (telefono, votos) => {
    const texto = `✅ ¡Hola! Tu transferencia para La Casa 593 fue aprobada: *+${votos || 0} votos* ya están en tu cuenta. 🎟️\n\n` +
        `Para darlos, escribe *Hola* al bot y toca *Comprar votos → Dar mis votos*: https://wa.me/${BOT_WHATSAPP_CASA593}`;
    return `https://wa.me/${String(telefono || "").replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
};

export const dinero = (v) => (v === null || v === undefined || v === "" ? "—" : `$ ${Number(v).toFixed(2)}`);

// ---------- Contacto con el cliente (WhatsApp / correo) ----------
const soloDigitos = (t) => String(t || "").replace(/\D/g, "");
export const tieneTelefono = (t) => soloDigitos(t).length >= 8;
export const linkWhatsApp = (telefono, texto = "") =>
    `https://wa.me/${soloDigitos(telefono)}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
const centavosATexto = (c) => `$${(Number(c || 0) / 100).toFixed(2)}`;
// Mensaje para pedir lo que falta de una transferencia incompleta (p. ej. llegaron $1.00 de $1.60)
export const textoPedirDiferencia = ({ nombre, ordenId, recibidoCentavos, esperadoCentavos }) => {
    const falta = Math.max(0, Number(esperadoCentavos || 0) - Number(recibidoCentavos || 0));
    return `Hola${nombre ? ` ${String(nombre).trim().split(/\s+/)[0]}` : ""} 👋 Recibimos tu transferencia para La Casa 593 (orden ${ordenId}) por ${centavosATexto(recibidoCentavos)}, ` +
        `pero el total era ${centavosATexto(esperadoCentavos)}: faltan ${centavosATexto(falta)}. ¿Puedes transferir la diferencia y enviarnos el comprobante por este medio? ¡Gracias!`;
};
export const textoPedirComprobanteRepetido = ({ nombre, ordenId, numero, paquete, monto }) =>
    `Hola${nombre ? ` ${String(nombre).trim().split(/\s+/)[0]}` : ""} 👋 Revisamos tu pago de La Casa 593 (orden ${ordenId}${paquete ? `, ${paquete}` : ""}${monto ? `, ${centavosATexto(monto * 100)}` : ""}).

` +
    `El número de comprobante${numero ? ` ${numero}` : ""} ya fue usado en otra compra, por eso todavía no podemos acreditar tus votos.

` +
    `Por favor respóndenos a este correo con la foto del comprobante de TU transferencia (debe verse tu nombre, la fecha, el monto y el número de comprobante). ` +
    `Tu orden sigue reservada con el mismo paquete, no hace falta comprar otra. ¡Gracias!`;
export const linkPedirDiferenciaWhatsApp = (datos, telefono) => linkWhatsApp(telefono, textoPedirDiferencia(datos));
export const linkPedirDiferenciaCorreo = (datos, correo) =>
    `mailto:${String(correo || "").trim()}?subject=${encodeURIComponent(`Orden ${datos.ordenId} de La Casa 593: falta parte del pago`)}&body=${encodeURIComponent(textoPedirDiferencia(datos))}`;

// ---------- Estilo compartido de las tablas del panel (mismos colores del tema, mas aire y jerarquia) ----------
export const estiloTabla = {
    muiTablePaperProps: { elevation: 0, sx: { border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden" } },
    muiTableHeadCellProps: { sx: { fontWeight: 700, fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em", color: "text.secondary", bgcolor: "action.hover" } },
    muiTableBodyCellProps: { sx: { fontVariantNumeric: "tabular-nums", py: 1.25 } },
    muiTableBodyRowProps: { hover: true },
};

// Bloque con titulo para agrupar contenido (sin tarjetas anidadas: solo una linea y espacio)
export const bloque = { mb: 3 };
export const tituloBloque = { fontWeight: 700, fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.04em", color: "text.secondary", mb: 1 };

// fecha_creacion llega como fecha ISO; pagado_ec / expira_ec ya vienen en hora de Ecuador como texto
export const formatearFecha = (valor) => {
    if (!valor) return "—";
    const fecha = new Date(valor);
    if (isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleString("es-EC", {
        timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit", hour12: false,
    });
};

export const ESTADOS_ORDEN = {
    PENDIENTE: { texto: "Pendiente", color: "default" },
    EN_REVISION: { texto: "Transferencia por revisar", color: "info" },
    // Estado de pantalla (en la base sigue EN_REVISION): el comprobante muestra menos de lo que se pidio
    REVISAR_INCOMPLETO: { texto: "Por revisar: pago incompleto", color: "warning" },
    PAGADO: { texto: "Pagado (sin acreditar)", color: "warning" },
    ACREDITADO: { texto: "Acreditado", color: "success" },
    ERROR_ACREDITAR: { texto: "Error al acreditar", color: "error" },
    MONTO_NO_COINCIDE: { texto: "Monto no coincide", color: "error" },
    ANULADA: { texto: "Anulada", color: "default" },
};
// Estado del PAGO frente a lo que se le pidio al cliente (se calcula en el servidor: cobrado contra total a cobrar)
export const ESTADOS_PAGO = {
    COMPLETO: { texto: "Pago completo", color: "success" },
    INCOMPLETO: { texto: "Pago incompleto", color: "warning" },
    EXCEDIDO: { texto: "Pago excedido", color: "info" },
};
// Lo que el admin puede dejar anotado en un pago incompleto / excedido (cada cambio deja un comentario)
export const RESOLUCIONES_PAGO = {
    ACEPTADO: "Aceptado (se asume la diferencia)",
    COBRAR_DIFERENCIA: "Por cobrar la diferencia",
    DIFERENCIA_COBRADA: "Diferencia cobrada",
    DEVOLVER: "Por devolver el sobrante",
    DEVUELTO: "Sobrante devuelto",
};
export const RESOLUCIONES_POR_PAGO = {
    INCOMPLETO: ["ACEPTADO", "COBRAR_DIFERENCIA", "DIFERENCIA_COBRADA"],
    EXCEDIDO: ["ACEPTADO", "DEVOLVER", "DEVUELTO"],
};
export const textoEstadoPago = (o) => (o && o.pago_estado ? (ESTADOS_PAGO[o.pago_estado] || {}).texto || o.pago_estado : "");

// Con que buscar todos los registros de un cliente: su WhatsApp; si no tiene, el correo, la cedula o el nombre
export const claveCliente = (o) => {
    if (!o) return "";
    if (tieneTelefono(o.telefono)) return String(o.telefono).trim();
    return String(o.correo || o.cedula || o.nombre || "").trim();
};

export const chipEstado = (estado) => {
    const e = ESTADOS_ORDEN[estado] || { texto: estado || "—", color: "default" };
    return <Chip size="small" label={e.texto} color={e.color} variant={estado === "ANULADA" ? "outlined" : "filled"} />;
};

// Ordenes de antes de los metodos de pago no tienen metodo: fueron todas por link de tarjeta
export const METODOS_PAGO = {
    PAGOPLUX: { texto: "Tarjeta (PagoPlux)", corto: "Tarjeta" },
    DEUNA: { texto: "Banco Pichincha (Deuna)", corto: "Banco Pichincha" },
    RECAUDACION: { texto: "Banco Guayaquil (recaudación)", corto: "Banco Guayaquil" },
    TRANSFERENCIA: { texto: "Transferencia", corto: "Transferencia" },
};
export const textoMetodo = (metodo, corto = false) => {
    const m = METODOS_PAGO[metodo || "PAGOPLUX"];
    return m ? (corto ? m.corto : m.texto) : metodo;
};

export const ESTADOS_ALTA = {
    FALTA_CREAR: { texto: "Falta crear (esperando datos)", color: "warning" },
    VINCULADO: { texto: "Cuenta creada", color: "success" },
    ERROR: { texto: "Error", color: "error" },
    PENDIENTE_CASA: { texto: "Pendiente (versión anterior)", color: "default" },
};
export const chipAlta = (estado) => {
    const e = ESTADOS_ALTA[estado] || { texto: estado || "—", color: "default" };
    return <Chip size="small" label={e.texto} color={e.color} />;
};

export const exportarExcel = (filas, nombre) => {
    const ws = XLSX.utils.json_to_sheet(filas);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Datos");
    XLSX.writeFile(wb, `${nombre}_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

// AAAA-MM-DD en hora de Ecuador
const hoyEc = (diasAtras = 0) => {
    const d = new Date(Date.now() - diasAtras * 86400000);
    return d.toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" });
};
export const RANGOS = [
    { texto: "Hoy", desde: () => hoyEc(0), hasta: () => hoyEc(0) },
    { texto: "7 días", desde: () => hoyEc(6), hasta: () => hoyEc(0) },
    { texto: "30 días", desde: () => hoyEc(29), hasta: () => hoyEc(0) },
    { texto: "Todo", desde: () => "", hasta: () => "" },
];

export function FiltroFechas({ rango, setRango }) {
    return (
        <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
            <TextField size="small" type="date" label="Desde" InputLabelProps={{ shrink: true }}
                value={rango.desde} onChange={(e) => setRango({ ...rango, desde: e.target.value })} />
            <TextField size="small" type="date" label="Hasta" InputLabelProps={{ shrink: true }}
                value={rango.hasta} onChange={(e) => setRango({ ...rango, hasta: e.target.value })} />
            {RANGOS.map((r) => (
                <Button key={r.texto} size="small" variant="outlined" onClick={() => setRango({ desde: r.desde(), hasta: r.hasta() })}>
                    {r.texto}
                </Button>
            ))}
        </Box>
    );
}

// ---------- Cargos por metodo de pago (Casa 593 -> Comisiones; mismo calculo que cargosDeOrden en el backend) ----------
// Clave del formulario de venta -> metodo del backend
export const METODO_DE_FORMULARIO = { pagoplux: "PAGOPLUX", deuna: "DEUNA", banco: "RECAUDACION", transferencia: "TRANSFERENCIA" };
export const COMISIONES_DEFECTO = {
    PAGOPLUX: { cargoPlan: true, porcentaje: 0, fijoCentavos: 0 },
    DEUNA: { cargoPlan: true, porcentaje: 0, fijoCentavos: 0 },
    RECAUDACION: { cargoPlan: true, porcentaje: 0, fijoCentavos: 0 },
    TRANSFERENCIA: { cargoPlan: false, porcentaje: 0, fijoCentavos: 0 },
};
// Cargos en centavos: cargo del plan (si el metodo lo cobra) + % del precio + fijo
export const cargosDeMetodo = (comisiones, metodo, precioCentavos, cargoPlanDolares) => {
    const c = (comisiones && comisiones[metodo]) || COMISIONES_DEFECTO[metodo] || COMISIONES_DEFECTO.PAGOPLUX;
    const plan = c.cargoPlan ? Math.round(Number(cargoPlanDolares || 0) * 100) : 0;
    const porcentaje = Math.round(Number(precioCentavos || 0) * Number(c.porcentaje || 0) / 100);
    const fijo = Math.max(0, Math.round(Number(c.fijoCentavos || 0)));
    return { plan, porcentaje, fijo, total: plan + porcentaje + fijo };
};
