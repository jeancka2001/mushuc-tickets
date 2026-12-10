/* =====================================================================================================================
   Datos de marca de MUSHUC TICKET (solo front). Todo texto visible con nombre, contacto, redes o datos legales
   de la empresa sale de aqui: para poner los datos reales basta con cambiar este archivo.

   OJO: los telefonos, correos, RUC y redes son DE EJEMPLO (09999999...). Reemplazar por los reales antes de publicar.
   Las URLs del backend (api.t-ickets.com, etc.) NO estan aqui a proposito: el back sigue siendo el mismo.
   ===================================================================================================================== */

import logoColor from "assets/marca/mushuc-logo.png";
import logoBlanco from "assets/marca/mushuc-logo-blanco.png";
import logoCirculo from "assets/marca/mushuc-circulo.png";

export const MARCA = {
    nombre: "Mushuc Ticket",
    nombreMayus: "MUSHUC TICKET",
    evento: "Expoferia Nacional Mushuc Runa",
    lema: "La vitrina donde Ecuador emprende, conecta y crece.",

    // Datos legales (de ejemplo)
    razonSocial: "MUSHUC TICKET",
    ruc: "0999999999001",

    // Web
    web: "www.mushucticket.com",
    url: "https://www.mushucticket.com",
    // PENDIENTE: publicar la politica de privacidad de Mushuc en esta URL (la de Tickets ya no aplica)
    politicaPrivacidad: "https://www.mushucticket.com/politica-privacidad.html",

    // Google Analytics 4 (el mismo ID que usa hoy www.mushucticket.com)
    googleAnalytics: "G-E7C9NCK4HW",

    // Contacto (de ejemplo)
    correoVentas: "ventas@mushucticket.com",
    correoInfo: "info@mushucticket.com",
    whatsapp: "593999999999",              // formato para api.whatsapp.com (sin + ni espacios)
    whatsappVisible: "+593 99 999 9999",
    telefono: "0999999999",
    telefonoFijo: "022999999",

    // Ubicacion (tomada de mushucticket.com)
    direccion: ["Complejo Mushuc Runa", "Panamericana Sur km 12", "Vía Ambato–Riobamba"],
    mapa: "https://maps.google.com/?q=J8JX%2B28C%2C%20Yanahurco%20el%20Centro",

    // Redes (de ejemplo: "#" = sin enlace todavia)
    redes: {
        usuario: "@mushucticket",
        facebook: "#",
        instagram: "#",
        tiktok: "#",
        youtube: "#",
    },

    // Datos para transferencias/depositos que se MUESTRAN al cliente (de ejemplo).
    // OJO: la conciliacion del admin (ModalConsilia) sigue con las cuentas que valida el backend.
    pagos: {
        // Por ahora se usan las MISMAS cuentas de Tickets Ecuador (mismo back y misma validacion de depositos),
        // por eso el titular y el RUC son los de la empresa duena de esas cuentas.
        titular: "TICKETSECUADOR S.A.",
        ruc: "0993377293001",
        cuentas: {
            guayaquil: "18057352",
            pichincha: "2100298093",
            pacifico: "8069530",
            produbanco: "1058194005",
        },
        // La ventana de deposito de VenderTicket mostraba otra cuenta Pichincha; se respeta tal cual estaba
        pichinchaDeposito: "20100106995",
        enlaceReporte: "https://api.whatsapp.com/send?phone=593999999999&text=Quiero%20reportar%20mi%20pago",
    },

    // Logos
    logoColor,
    logoBlanco,
    logoCirculo,
    iconoPublico: "/mushuc-icono-192.png",   // servido desde /public (favicon, notificaciones, PDFs)
    selloPublico: "/img/mushuc-circulo.png",

    // Reporte de Looker Studio de la pagina Inicio del panel (URL "embed"). Vacio = no se muestra: el de TicketsWeb
    // trae los datos de Tickets Ecuador, asi que Mushuc necesita uno propio (filtrado a sus eventos).
    reporteInicio: "",
};

/* Paleta (igual a mushucticket.com) */
export const COLORES = {
    tintaProfunda: "#241146",
    tinta: "#391f6f",
    morado: "#6e2ce0",
    coral: "#ff2e8a",
    turquesa: "#00d2d6",
    sol: "#ffc42e",
    papel: "#f4eada",
};

/* Enlace de WhatsApp con texto opcional */
export const linkWhatsapp = (texto = "") =>
    `https://api.whatsapp.com/send?phone=${MARCA.whatsapp}${texto ? `&text=${encodeURIComponent(texto)}` : ""}`;
