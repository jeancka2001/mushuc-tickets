import React from "react";
import { Stylesilla } from "./style";
import { displayMesaNombre } from "utils/constantes";
const MesacerView = ({ text }) => {
  return (
    <div style={{ padding: '0.7px' }}>
      <div className="d-flex">
        <div style={Stylesilla.asientos}>
        </div>

        <div style={Stylesilla.asientos}></div>

        <div style={Stylesilla.asientos}>
        </div>
        <div style={Stylesilla.asientos}>
        </div>
      </div>

      <div className=" d-flex  align-items-center">
        <div className="d-flex flex-column">
          <div style={Stylesilla.asientos}>
          </div>

          <div style={Stylesilla.asientos}>
          </div>
        </div>
        <div className="bg-success txt-white d-flex p-1" style={Stylesilla.mesas}>
          {displayMesaNombre(text)}
        </div>

        <div className="d-flex flex-column">
          <div style={Stylesilla.asientos}>
          </div>
          <div style={Stylesilla.asientos}>
          </div>
        </div>
      </div>

      <div className="d-flex ">
        <div style={Stylesilla.asientos}>
        </div>

        <div style={Stylesilla.asientos}></div>

        <div style={Stylesilla.asientos}></div>
        <div style={Stylesilla.asientos}>
        </div>
      </div>
    </div>


  )

}

export default MesacerView;