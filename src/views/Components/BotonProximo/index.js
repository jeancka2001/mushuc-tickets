import React from "react";

// Boton de un evento PROXIMO en la pagina publica. Se configura al crear el evento (columnas boton_link,
// boton_texto y boton_color de la tabla eventos). Lo que no se configure toma el valor de siempre: texto
// "Próximamente", gris (bg-secondary) y sin enlace.

export const TEXTO_PROXIMO_DEFECTO = "Próximamente";

const esColorHex = (c) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "").trim());
const esLink = (l) => /^https?:\/\/\S+$/i.test(String(l || "").trim());

// Letra blanca o negra segun lo claro que sea el fondo, para que el texto siempre se lea.
export function colorTextoPara(fondo) {
  let hex = String(fondo).trim().slice(1);
  if (hex.length === 3) hex = hex.split("").map((x) => x + x).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#000" : "#fff";
}

export function datosBotonProximo(evento = {}) {
  const texto = String(evento.boton_texto || "").trim() || TEXTO_PROXIMO_DEFECTO;
  const color = esColorHex(evento.boton_color) ? evento.boton_color.trim() : null;
  const link = esLink(evento.boton_link) ? evento.boton_link.trim() : null;
  return { texto, color, link };
}

const BotonProximo = ({ evento }) => {
  const { texto, color, link } = datosBotonProximo(evento);
  const estilo = { fontSize: "1em", ...(color ? { backgroundColor: color, color: colorTextoPara(color) } : {}) };
  const clase = "badge px-4 py-2 rounded-6 " + (color ? "" : "bg-secondary");

  if (link) {
    return (
      <a href={link} target="_blank" rel="noopener noreferrer" className={clase + (color ? "" : " text-white")} style={estilo}>
        {texto}
      </a>
    );
  }
  return <span className={clase} style={estilo}>{texto}</span>;
};

export default BotonProximo;
