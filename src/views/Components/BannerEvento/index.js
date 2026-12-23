import React, { useEffect, useMemo } from "react";
import { Form } from "react-bootstrap";
import { Obtenerlinkimagen } from "utils/Querypanel";

// Banner automatico del evento: al crear o editar un evento se suben las dos imagenes del carrusel de la
// pagina (PC y celular) y el evento queda en el carrusel sin pasar por Noticias. Se guarda en
// carrusel_informativo con codigo_evento (ver MS-LOGIN-BOLETERIA/src/function/bannerEvento.js).

export const BANNER_VACIO = { activo: false, pc: null, movil: null, encabezado: "", descripcion: "" };

const esUrl = (v) => typeof v === "string" && /^https?:\/\/\S+$/i.test(v);
const MAX_MB = 15;

// Devuelve el valor para el estado a partir de la fila que guarda el servidor (o el banner vacio).
export function bannerDesdeServidor(fila) {
  if (!fila) return { ...BANNER_VACIO };
  return { activo: true, pc: fila.link_img || null, movil: fila.redirect || null, encabezado: fila.encabezado || "", descripcion: fila.descripcion || "" };
}

// Dice que falta para poder guardar el banner ("" = todo bien o desactivado).
export function faltaBanner(valor) {
  if (!valor || !valor.activo) return "";
  if (!valor.pc || !valor.movil) return "Falta la imagen de " + (!valor.pc && !valor.movil ? "PC y de celular" : !valor.pc ? "PC" : "celular");
  return "";
}

// Sube las imagenes nuevas (las que ya son enlaces no se vuelven a subir) y arma lo que recibe el servidor.
// Devuelve null si el banner esta apagado o incompleto; lanza Error si una subida falla.
export async function prepararBanner(valor, evento = {}) {
  if (!valor || !valor.activo || faltaBanner(valor)) return null;
  const subir = async (img, ancho) => {
    if (esUrl(img)) return img;
    const url = await Obtenerlinkimagen(img, { comprimir: true, maxAncho: ancho });
    if (!url) throw new Error("No se pudo subir una de las imagenes del banner");
    return url;
  };
  const link_img = await subir(valor.pc, 1920);
  const redirect = await subir(valor.movil, 1280);
  return {
    link_img,
    redirect,
    encabezado: (valor.encabezado || evento.nombreConcierto || "").trim(),
    descripcion: (valor.descripcion || evento.descripcionConcierto || "").trim(),
    fecha_presentacion: evento.fechaConcierto || undefined,
  };
}

// Miniatura: archivo recien elegido (se libera la URL temporal al cambiar) o enlace ya guardado.
function useMiniatura(img) {
  const url = useMemo(() => (!img ? "" : typeof img === "string" ? img : URL.createObjectURL(img)), [img]);
  useEffect(() => () => { if (url && typeof img !== "string") URL.revokeObjectURL(url); }, [url, img]);
  return url;
}

function Imagen({ id, titulo, ayuda, valor, onElegir, onQuitar, alto, ancho }) {
  const url = useMiniatura(valor);
  return (
    <div className="col-12 col-md-7 mb-3" style={ancho ? { maxWidth: ancho } : undefined}>
      <label className="form-label mb-1"><b>{titulo}</b></label>
      <div className="small text-muted mb-2">{ayuda}</div>
      <div style={{ position: "relative", height: alto, background: "#f1f3f5", border: "1px dashed #adb5bd", borderRadius: 6, overflow: "hidden" }}>
        {url
          ? <img src={url} alt={titulo} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <div className="d-flex align-items-center justify-content-center h-100 text-muted small">Sin imagen</div>}
      </div>
      <div className="d-flex align-items-center mt-2">
        <input type="file" accept="image/*" id={id} className="form-control form-control-sm"
          onChange={(e) => {
            const f = e.target.files && e.target.files[0];
            e.target.value = "";
            if (!f) return;
            onElegir(f);
          }} />
        {valor && <button type="button" className="btn btn-sm btn-outline-danger ml-2" onClick={onQuitar}>Quitar</button>}
      </div>
    </div>
  );
}

// valor = { activo, pc, movil, encabezado, descripcion }. evento = datos del formulario del evento (para los textos por defecto).
export default function BannerEvento({ valor, onChange, evento = {}, idBase = "bannerEvento", aviso, deshabilitado = false }) {
  const v = valor || BANNER_VACIO;
  const set = (parte) => onChange({ ...v, ...parte });
  const elegir = (campo) => (f) => {
    if (f.size > MAX_MB * 1024 * 1024) { if (aviso) aviso("La imagen pesa mas de " + MAX_MB + " MB, elige una mas liviana"); return; }
    set({ [campo]: f });
  };
  const falta = faltaBanner(v);
  return (
    <div className="border rounded p-3 mb-3">
      <div className="d-flex align-items-center justify-content-between flex-wrap">
        <div className="mr-3">
          <h6 className="mb-1"><b>Banner en la página principal</b></h6>
          <p className="text-muted small mb-2">Sube las dos imágenes y el evento aparece solo en el carrusel de arriba de la página, con su botón de comprar. No hace falta crearlo en Noticias.</p>
        </div>
        <Form.Check type="switch" id={idBase + "Activo"} label={v.activo ? "Con banner" : "Sin banner"}
          checked={!!v.activo} disabled={deshabilitado} onChange={(e) => set({ activo: e.target.checked })} />
      </div>
      {v.activo && (
        <>
          <div className="row">
            <Imagen id={idBase + "Pc"} titulo="Imagen para computador" ayuda="Horizontal, recomendado 1920 × 600 px (JPG o PNG)."
              valor={v.pc} onElegir={elegir("pc")} onQuitar={() => set({ pc: null })} alto={110} />
            <Imagen id={idBase + "Movil"} titulo="Imagen para celular" ayuda="Recomendado 1080 × 1080 px, el texto importante al centro."
              valor={v.movil} onElegir={elegir("movil")} onQuitar={() => set({ movil: null })} alto={150} ancho={300} />
          </div>
          <div className="row">
            <div className="col-12 col-md-6 mb-3">
              <label className="form-label">Título del banner</label>
              <input type="text" className="form-control" maxLength={200} value={v.encabezado}
                onChange={(e) => set({ encabezado: e.target.value })} placeholder={evento.nombreConcierto || "Nombre del evento"} />
              <small className="text-muted">Si lo dejas vacío usa el nombre del evento.</small>
            </div>
            <div className="col-12 col-md-6 mb-3">
              <label className="form-label">Texto corto</label>
              <input type="text" className="form-control" maxLength={1000} value={v.descripcion}
                onChange={(e) => set({ descripcion: e.target.value })} placeholder="Descripción del evento" />
              <small className="text-muted">Si lo dejas vacío usa la descripción del evento.</small>
            </div>
          </div>
          {falta && <div className="text-danger small">{falta} para poder guardar el banner.</div>}
        </>
      )}
    </div>
  );
}
