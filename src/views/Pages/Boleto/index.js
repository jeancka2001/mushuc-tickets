import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import QRCode from "react-qr-code";
import { MARCA, COLORES } from "marca";
import { leerDatosBoleto, consultarBoleto, esCanjeado, esCortesia, esGratis, filasDelBoleto } from "utils/BoletoDigital";
import { descargarBoletoPdf } from "utils/BoletoDigital/pdf";
import "./boleto.css";

/* Pagina publica del boleto digital de Mushuc: /boleto/<datos> (enlace "Ver Entrada" del correo de compra).
   Mismos datos y mismo QR que el boleto de Tickets Ecuador, con los colores y el logo de Mushuc. */

const PROHIBIDO = [
    "Ingreso de bebidas alcohólicas",
    "Ingreso de armas u objetos cortopunzantes",
    "Ingreso de alimentos perecibles",
    "Ingreso de mascotas",
    "Ingreso de sustancias ilegales",
];

export default function BoletoMushuc() {
    // Se depende del texto de la ruta (no del objeto params) para no recargar el boleto en cada render
    const crudo = useParams()["*"] || "";
    const datos = useMemo(() => leerDatosBoleto(crudo), [crudo]);
    const [respuesta, setRespuesta] = useState(null); // { estado, boleto }
    const [cargando, setCargando] = useState(!!datos);
    const [falla, setFalla] = useState(false);
    const pagina = useRef(null);
    const [generando, setGenerando] = useState(false);
    const [errorPdf, setErrorPdf] = useState("");

    const cargar = useCallback(() => {
        if (!datos) return undefined;
        let vivo = true;
        setCargando(true); setFalla(false);
        consultarBoleto(datos.id)
            .then((r) => { if (vivo) setRespuesta(r) })
            .catch(() => { if (vivo) setFalla(true) })
            .finally(() => { if (vivo) setCargando(false) });
        return () => { vivo = false };
    }, [datos]);

    useEffect(() => cargar(), [cargar]);

    useEffect(() => {
        document.title = datos ? `Boleto #${datos.id} · ${MARCA.nombre}` : `Boleto · ${MARCA.nombre}`;
    }, [datos]);

    const estilo = {
        "--bol-tinta-profunda": COLORES.negro,
        "--bol-tinta": COLORES.gris,
        "--bol-morado": COLORES.gris,
        "--bol-coral": COLORES.naranja,
        "--bol-turquesa": COLORES.turquesa,
        "--bol-sol": COLORES.turquesa,
        "--bol-papel": COLORES.claro,
    };

    if (!datos) {
        return (
            <div className="bol-fondo" style={estilo}>
                <main className="bol-pagina">
                    <Cabecera />
                    <section className="bol-cuerpo bol-centro">
                        <h1 className="bol-titulo">Enlace no válido</h1>
                        <p className="bol-suave">No pudimos leer este boleto. Abre otra vez el botón «Ver Entrada» del correo de tu compra.</p>
                    </section>
                    <Pie />
                </main>
            </div>
        );
    }

    const boleto = respuesta?.boleto;
    const valorQr = boleto?.pdfunico ? String(boleto.pdfunico) : "";
    const filas = filasDelBoleto(datos, boleto);

    // PDF del boleto (una hoja A4 con el QR) para guardarlo o imprimirlo
    const descargarPdf = async () => {
        setGenerando(true); setErrorPdf("");
        try {
            await descargarBoletoPdf(pagina.current, datos.id);
        } catch (_e) {
            setErrorPdf("No se pudo generar el PDF. Usa el botón Imprimir y elige «Guardar como PDF».");
        } finally {
            setGenerando(false);
        }
    };

    return (
        <div className="bol-fondo" style={estilo}>
            <main className="bol-pagina" ref={pagina}>
                <Cabecera id={datos.id} />

                {datos.imagenConcierto ? (
                    <img className="bol-portada" src={datos.imagenConcierto} alt={datos.concierto || "Evento"} />
                ) : null}

                <section className="bol-cuerpo">
                    <p className="bol-etiqueta">Evento</p>
                    <h1 className="bol-titulo">{datos.concierto || "—"}</h1>
                    <p className="bol-etiqueta">Cliente</p>
                    <p className="bol-cliente">{datos.nombreCompleto || "—"}</p>
                    {boleto?.cedula_boleto ? <p className="bol-suave">C.I. {boleto.cedula_boleto}</p> : null}

                    <div className="bol-qr-caja">
                        {cargando ? (
                            <p className="bol-suave">Cargando código QR…</p>
                        ) : valorQr ? (
                            <>
                                <div className="bol-qr"><QRCode value={valorQr} size={220} level="M" /></div>
                                <p className="bol-numero">Boleto #{datos.id}</p>
                            </>
                        ) : (
                            <div role="alert">
                                <p className="bol-aviso">{falla ? "No pudimos cargar el código QR. Revisa tu conexión." : "No encontramos el código QR de este boleto."}</p>
                                <button type="button" className="bol-boton bol-no-imprimir" onClick={cargar}>Reintentar</button>
                            </div>
                        )}
                    </div>

                    {esCanjeado(boleto) ? (
                        <p className="bol-aviso" role="status">Este boleto ya fue canjeado: no se puede volver a usar.</p>
                    ) : null}
                    {esCortesia(boleto) ? (
                        <p className="bol-cortesia" role="status">Boleto de cortesía: no tiene valor comercial y no se puede vender.</p>
                    ) : null}
                    {esGratis(boleto) ? (
                        <p className="bol-gratis" role="status"><span className="bol-gratis__sello">GRATIS</span> Boleto sin costo: no se puede vender.</p>
                    ) : null}

                    <dl className="bol-datos">
                        {filas.map(([etiqueta, valor]) => (
                            <div key={etiqueta} className="bol-dato">
                                <dt>{etiqueta}</dt>
                                <dd>{valor}</dd>
                            </div>
                        ))}
                    </dl>

                    <div className="bol-info">
                        <h2>Información importante</h2>
                        <ul>
                            <li>Presenta este boleto (impreso o en tu celular) en la entrada.</li>
                            <li>Presenta tu cédula original.</li>
                            <li>El código QR es único: no lo compartas ni publiques.</li>
                        </ul>
                    </div>

                    <div className="bol-prohibido">
                        <h2>Prohibido · Normas de seguridad</h2>
                        <ul>{PROHIBIDO.map((p) => <li key={p}>{p}</li>)}</ul>
                    </div>

                    <div className="bol-acciones bol-no-imprimir">
                        <button type="button" className="bol-boton" onClick={descargarPdf} disabled={generando || !valorQr}>
                            {generando ? "Generando PDF…" : "Descargar PDF"}
                        </button>
                        <button type="button" className="bol-boton bol-boton--secundario" onClick={() => window.print()}>
                            Imprimir
                        </button>
                    </div>
                    {errorPdf ? <p className="bol-aviso bol-no-imprimir" role="alert">{errorPdf}</p> : null}
                </section>

                <Pie />
            </main>
        </div>
    );
}

function Cabecera({ id }) {
    return (
        <header className="bol-cabecera">
            <img src={MARCA.logoFondoOscuro} alt={MARCA.nombre} className="bol-logo" />
            <span className="bol-cabecera-texto">BOLETO DIGITAL{id != null ? ` #${id}` : ""}</span>
        </header>
    );
}

function Pie() {
    return (
        <footer className="bol-pie">
            <img src={MARCA.logoColor} alt={MARCA.nombre} className="bol-logo-pie" />
            <a href={MARCA.url}>{MARCA.web}</a>
        </footer>
    );
}
