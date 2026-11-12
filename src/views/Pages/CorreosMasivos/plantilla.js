/* Arma el HTML del correo a partir de las partes del editor (imagen, titulo, cuerpo, boton, pie).
   Estilos en linea y tablas: es lo que soportan Gmail, Outlook y los celulares. */

export const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))

// Solo http(s) (y mailto en el boton): nada de javascript:
export const urlSegura = (u) => {
    const t = String(u ?? "").trim()
    return /^(https?:\/\/|mailto:)/i.test(t) ? t : ""
}
export const colorSeguro = (c, porDefecto) => (/^#[0-9a-f]{3,8}$/i.test(String(c ?? "").trim()) ? String(c).trim() : porDefecto)

export const PARTES_INICIALES = {
    imagen: "",
    imagenLink: "",
    titulo: "",
    colorTitulo: "#1f2d4d",
    cuerpo: "<p>Hola {{nombre}} 👋</p><p>Escribe aquí tu mensaje…</p>",
    botonActivo: false,
    botonTexto: "Comprar entradas",
    botonLink: "",
    botonColor: "#1f2d4d",
    botonTextoColor: "#ffffff",
    pie: "Recibiste este correo por ser parte de la comunidad de Tickets.com.ec.",
    fondo: "#f2f4f7",
}

// Quita lo peligroso del cuerpo escrito en el editor (scripts, eventos, estilos pegados de otros sitios se dejan: son parte del formato)
export function limpiarCuerpo(html) {
    return String(html ?? "")
        .replace(/<\s*(script|iframe|object|embed|style|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
        .replace(/<\s*(script|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, "")
        .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"')
}

export function construirCorreo(p) {
    const a = { ...PARTES_INICIALES, ...p }
    const imagen = urlSegura(a.imagen)
    const imagenLink = urlSegura(a.imagenLink)
    const img = imagen
        ? `<img src="${escapar(imagen)}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;">`
        : ""
    const imgBloque = img ? `<tr><td style="padding:0;">${imagenLink ? `<a href="${escapar(imagenLink)}" target="_blank">${img}</a>` : img}</td></tr>` : ""
    const titulo = String(a.titulo || "").trim()
        ? `<h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:1.3;color:${colorSeguro(a.colorTitulo, "#1f2d4d")};text-align:center;">${escapar(a.titulo)}</h1>`
        : ""
    const boton = a.botonActivo && urlSegura(a.botonLink) && String(a.botonTexto || "").trim()
        ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 8px;"><tr><td align="center" bgcolor="${colorSeguro(a.botonColor, "#1f2d4d")}" style="border-radius:8px;">` +
          `<a href="${escapar(urlSegura(a.botonLink))}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:17px;font-weight:bold;color:${colorSeguro(a.botonTextoColor, "#ffffff")};text-decoration:none;border-radius:8px;background:${colorSeguro(a.botonColor, "#1f2d4d")};">${escapar(a.botonTexto)}</a>` +
          `</td></tr></table>`
        : ""
    const pie = String(a.pie || "").trim()
        ? `<p style="margin:28px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#888888;text-align:center;">${escapar(a.pie)}</p>`
        : ""
    return `<div style="margin:0;padding:24px 12px;background:${colorSeguro(a.fondo, "#f2f4f7")};">` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:10px;overflow:hidden;">` +
        imgBloque +
        `<tr><td style="padding:28px 28px 24px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#333333;">` +
        titulo + `<div>${limpiarCuerpo(a.cuerpo)}</div>` + boton + pie +
        `</td></tr></table></div>`
}

// Texto de una lista de correos (pegado o de un archivo): una linea por correo
export function correosDeTexto(texto) {
    return String(texto ?? "").split(/[\r\n;,\t ]+/).map((c) => c.replace(/["']/g, "").trim()).filter((c) => c.includes("@"))
}
