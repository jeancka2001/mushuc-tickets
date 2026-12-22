import axios from "axios";
import { decode } from "js-base64";

/* Boleto digital de Mushuc: /boleto/<datos>
   El enlace llega en el correo de "Compra Aprobada" (lo arma el cron, util/marcaCorreo.js) con los MISMOS <datos> que el
   boleto de Tickets Ecuador (api.t-ickets.com/ticket_pdf/<datos>): un JSON en base64 con los datos de la compra.
   El codigo QR sale del backend (Boletopdf/<id> -> boleto.pdfunico), igual que en el boleto de Tickets, asi que el
   lector de la puerta lo valida igual. */

export const URL_BOLETO_API = "https://api.t-ickets.com/mikroti/Boleteria/Boletopdf/";

const intentar = (fn) => { try { return fn() } catch (e) { return undefined } }

/* Devuelve el objeto con los datos del boleto o null si el enlace esta incompleto o mal copiado */
export function leerDatosBoleto(crudo) {
    const texto = String(crudo || "").trim().replace(/^\/+|\/+$/g, "");
    if (!texto) return null;
    const candidatos = [texto];
    const sinPorcentajes = intentar(() => decodeURIComponent(texto));
    if (sinPorcentajes && sinPorcentajes !== texto) candidatos.push(sinPorcentajes);
    for (const c of candidatos) {
        const json = intentar(() => decode(c));
        for (const t of [json, intentar(() => decodeURIComponent(json))]) {
            const obj = t ? intentar(() => JSON.parse(t)) : undefined;
            if (obj && typeof obj === "object" && obj.id != null && String(obj.id).trim() !== "") return obj;
        }
    }
    return null;
}

/* { estado, boleto } del backend; lanza si no responde */
export async function consultarBoleto(id) {
    const { data } = await axios.get(URL_BOLETO_API + encodeURIComponent(String(id)));
    return data || {};
}

export const esCanjeado = (boleto) => String(boleto?.canjeBoleto || "").toUpperCase() === "CANJEADO";
export const esCortesia = (boleto) => String(boleto?.forma_pago || "").toUpperCase() === "CORTESIA";
// Boleto de una localidad gratis (metodo "Gratis", ver utils/localidadGratis.js)
export const esGratis = (boleto) => String(boleto?.forma_pago || "").toUpperCase() === "GRATIS";

export const dinero = (v) => {
    const n = Number(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : String(v ?? "");
};

/* Datos que se muestran, juntando lo del enlace con lo del backend (el backend manda sobre la silla y la forma de pago) */
export function filasDelBoleto(datos, boleto) {
    const d = datos || {};
    const b = boleto || {};
    const fechaHora = [d.fechaConcierto, d.horaConcierto].filter(Boolean).join(" · ");
    const filas = [
        ["Fecha del evento", fechaHora],
        ["Lugar", d.lugarConcierto],
        ["Ciudad", d.cuidadConcert || d.ciudadConcierto],
        ["Localidad", d.localidad],
        ["Asiento", b.silla || d.sillas],
        ["Valor pagado", esGratis(b) ? "GRATIS" : d.valor != null && d.valor !== "" ? dinero(d.valor) : ""],
        ["Fecha de compra", d.fechaCompra],
        ["Estado", d.estado],
        ["Forma de pago", b.forma_pago],
    ];
    return filas.filter(([, v]) => v != null && String(v).trim() !== "");
}
