import React, { useEffect, useState } from "react";
import { AxioBoleteria } from "utils/index";

/* Aviso de espacio compartido (crear / editar evento).
   Los asientos son del ESPACIO, no del evento: si otro evento vigente ya usa este espacio, los dos comparten los
   asientos (lo vendido, liberado, impreso y el diseno del mapa). El aviso no bloquea nada; recomienda crear otro
   espacio con el mismo mapa para que cada evento tenga sus propios asientos. */

export const consultarEspacioEnUso = async (lugar, codigoEvento = "") => {
    const nombre = typeof lugar === "string" ? lugar.trim() : "";
    if (!nombre) return [];
    const params = { lugarConcierto: nombre };
    if (codigoEvento) params.codigoEvento = codigoEvento;
    const { data } = await AxioBoleteria.get("api/v1/espacio_en_uso", { params });
    return data && data.success && Array.isArray(data.data) ? data.data : [];
};

export const fechaCorta = (f) => {
    if (!f) return "";
    const s = String(f);
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
};

const AvisoEspacioEnUso = ({ lugar, codigoEvento = "" }) => {
    const [eventos, setEventos] = useState([]);

    useEffect(() => {
        let vigente = true;
        setEventos([]);
        consultarEspacioEnUso(lugar, codigoEvento)
            .then((lista) => { if (vigente) setEventos(lista); })
            .catch(() => { if (vigente) setEventos([]); });
        return () => { vigente = false; };
    }, [lugar, codigoEvento]);

    if (!eventos.length) return null;
    const uno = eventos.length === 1;
    return (
        <div className="alert alert-warning py-2 px-3 mb-3" role="alert" data-testid="aviso-espacio-en-uso">
            <div className="mb-1">
                <i className="fa fa-exclamation-triangle mr-1"></i>
                <b>Este espacio ya lo usa{uno ? "" : "n"} {eventos.length} evento{uno ? "" : "s"} vigente{uno ? "" : "s"}:</b>
            </div>
            <ul className="mb-1 pl-3">
                {eventos.map((ev) => (
                    <li key={ev.codigoEvento}>
                        {ev.nombreConcierto || ev.codigoEvento}
                        {ev.fechaConcierto ? ` · ${fechaCorta(ev.fechaConcierto)}` : ""}
                        {ev.estado ? ` · ${ev.estado}` : ""}
                        {` (${ev.codigoEvento})`}
                    </li>
                ))}
            </ul>
            <small className="d-block">
                Los eventos del mismo espacio comparten los asientos: lo vendido en uno sale ocupado en el otro, y liberar,
                imprimir o cambiar el mapa afecta a todos. Si son eventos distintos, crea otro espacio con el mismo mapa
                (cada espacio tiene sus propios asientos) y elige ese.
            </small>
        </div>
    );
};

export default AvisoEspacioEnUso;
