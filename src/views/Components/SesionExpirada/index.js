import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { Button, Card } from "react-bootstrap";
import { removeDatosUsuario, extenderSesion } from "utils/DatosUsuarioLocalStorag";
import { setSesionExpirada } from "StoreRedux/Slice/SuscritorSlice";
import { logWithCallback } from "utilsstile.js/style";

/* Pantalla de "sesion expirada" -- se renderiza como OVERLAY encima de la
   pagina actual (ver layouts/Admin.js: la ruta de abajo sigue montada, no
   se reemplaza), justamente para que "Extender sesion" pueda devolver al
   usuario a lo que estaba haciendo sin perder nada. Se dispara por dos
   caminos:
   1. Chequeo proactivo del JWT (estaSesionExpirada en
      DatosUsuarioLocalStorag.js), al entrar o cada cierto tiempo.
   2. El interceptor de axios (utils/index.js) cuando el backend responde
      401 o {sesion_expirada:true}.

   "Extender sesion" pide un token nuevo (ExtenderSesion en
   LoginAdmin.controller.js) sin recargar nada ni pedir credenciales de
   nuevo -- funciona incluso si el token ya vencio, dentro de una ventana de
   gracia de 24h. Si el usuario prefiere no extender, "Iniciar sesion de
   nuevo" limpia todo y manda al login (ahi si se pierde lo que no se haya
   guardado, como cualquier logout). */
export default function SesionExpirada() {
  const history = useNavigate();
  const dispatch = useDispatch();
  const [extendiendo, setExtendiendo] = useState(null); // 30 | 60 | null
  const [error, setError] = useState("");

  const irALogin = () => {
    removeDatosUsuario();
    history("/auth/login", { replace: true });
  };

  const handleExtender = async (minutos) => {
    setExtendiendo(minutos);
    setError("");
    try {
      const resp = await extenderSesion(minutos);
      if (resp?.success) {
        dispatch(setSesionExpirada(false));
      } else {
        setError(resp?.message || "No se pudo extender la sesión");
      }
    } catch (e) {
      logWithCallback(e);
      setError("Error de conexión al extender la sesión");
    } finally {
      setExtendiendo(null);
    }
  };

  return (
    <div
      className="d-flex align-items-center justify-content-center"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 2000,
        background: "rgba(20, 20, 30, 0.75)",
      }}
    >
      <Card style={{ maxWidth: 440, width: "90%" }} className="shadow text-center">
        <Card.Body className="p-4">
          <i className="fa fa-clock-o text-warning mb-3" style={{ fontSize: 48 }}></i>
          <Card.Title as="h4">Tu sesión expiró</Card.Title>
          <Card.Text className="text-muted">
            Podés extenderla y seguir exactamente donde estabas, sin perder lo que estabas haciendo.
          </Card.Text>

          {error && <div className="alert alert-danger py-2">{error}</div>}

          <div className="d-flex flex-wrap justify-content-center gap-2 mb-3">
            <Button variant="outline-success" disabled={extendiendo !== null} onClick={() => handleExtender(30)}>
              {extendiendo === 30 ? "Extendiendo..." : "Extender 30 min"}
            </Button>
            <Button variant="outline-success" disabled={extendiendo !== null} onClick={() => handleExtender(60)}>
              {extendiendo === 60 ? "Extendiendo..." : "Extender 1 hora"}
            </Button>
          </div>

          <Button variant="outline-secondary" size="sm" disabled={extendiendo !== null} onClick={irALogin}>
            Iniciar sesión de nuevo
          </Button>
        </Card.Body>
      </Card>
    </div>
  );
}
