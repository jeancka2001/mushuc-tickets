import React, { useMemo, useState, useEffect } from 'react';
import MaterialReactTable from 'material-react-table';
import { MRT_Localization_ES } from 'material-react-table/locales/es';
import { Box, Button, Typography } from '@mui/material';
import IconButton from '@mui/material/IconButton';
import { Edit, Delete } from '@mui/icons-material';
import { Listarlocalidadid, localidaandespacio } from '../../../../../utils/Querypanel';
import { ListarLocalidad, ListarLocalidadPorEspacio } from 'utils/LocalidadesQuery';
import { columnespacio } from 'utils/ColumnTabla';
import { EliminarLocalidad } from '../../../../../utils/Querypanel';
import { useSelector, useDispatch } from 'react-redux';
import SweetAlert from 'react-bootstrap-sweetalert';
import { logWithCallback } from 'utilsstile.js/style';
import { setToastes } from 'StoreRedux/Slice/ToastSlice';

const LocalidadesagreViews = (props) => {
  let usedispatch = useDispatch()
  const { localidaname, show, SetDataloca, datalocalidad } = props
  const [alert, setAlert] = React.useState(null)
  const [datas, setData] = useState([])
  async function ObtenLocalidad() {
    try {
      // BUG FIX (rendimiento): antes se llamaba ListarLocalidad("") -> trae TODA
      // la tabla localidades (de todos los espacios/eventos de la plataforma) y
      // filtraba id_espacio en el navegador. Con el sistema creciendo, abrir
      // CUALQUIER espacio se ponia cada vez mas lento. Ahora el filtro por
      // espacio lo hace el servidor (listar_localidades_por_espacio/:id_espacio).
      const datos = await ListarLocalidadPorEspacio(localidaname.id)
      const { success, data } = datos
      if (success) {
        const obten = (data || []).map((e, i) => {
          let dato = JSON.parse(e.mesas_array)
          return { ...e, tipo: dato.Typo }
        })
        setData(obten)
        if (obten.length > 0) $('[href*="seleclocalidad"]').removeClass("d-none"), $('[href*="listas"]').removeClass("d-none")
        else $('[href*="seleclocalidad"').addClass("d-none"), $('[href*="listas"').addClass("d-none"), $("#listas").removeClass("active")
      }
    } catch (error) {
      logWithCallback(error)
    }
  }
  async function Eliminar(parms) {
    try {
      const accion = await EliminarLocalidad(parms)
      const { success } = accion
      if (success) {
        await ObtenLocalidad()
        successDelete()
      }
    } catch (error) {
      logWithCallback(error)
    }
  }
  function Editar(parms) {
    localidaandespacio(localidaname.id, parms.id).then(ouput => {
      // BUG FIX: si el backend respondia success:false, `ouput.data` venia undefined
      // y `ouput.data.find(...)` tiraba un TypeError que el .catch de mas abajo
      // tragaba en silencio (solo logWithCallback) -- clic en "Editar" y no pasaba
      // nada visible. Idem si la localidad no tiene ningun asiento guardado en
      // localidades_items (ej. una localidad de mesa que quedo sin items por el bug
      // de ER_DATA_TOO_LONG): no hay fila/mesa/correlativo que matchee y tampoco
      // se avisaba nada.
      if (!ouput || ouput.success === false) {
        usedispatch(setToastes({ show: true, message: ouput?.message || 'No se pudo cargar la localidad para editar', color: 'bg-danger', estado: 'Error' }))
        return
      }
      const items = Array.isArray(ouput.data) ? ouput.data : []
      if (items.length === 0) {
        usedispatch(setToastes({ show: true, message: 'Esta localidad no tiene asientos/mesas registrados (posiblemente quedo incompleta al crearla). No se puede editar asi.', color: 'bg-danger', estado: 'Sin datos' }))
        return
      }
      let nuevoObjeto = []
      if (ouput.data.find(e => e.typo == "fila")) {
        ouput.data.forEach(x => {
          if (!nuevoObjeto.some(e => e.fila == x.fila)) {
            nuevoObjeto.push({ fila: x.fila, asientos: [{ silla: x.silla, estado: x.estado, idsilla: x.id }] })
          }
          else {
            let indixe = nuevoObjeto.findIndex(e => e.fila == x.fila)
            nuevoObjeto[indixe].asientos.push({
              silla: x.silla, estado: x.estado, idsilla: x.id
            })
          }
        })
        SetDataloca({ typo: 'fila', nombre: parms.nombre, description: parms.descripcion, id: parms.id, array: nuevoObjeto })
        $("#listas").removeClass("active")
        $("#filas").addClass("active")
        $('[href*="filas"]').addClass('active');
        $('[href*="listas"]').removeClass('active');
      }
      else if (ouput.data.find(e => e.typo == "mesa")) {
        ouput.data.forEach(x => {
          if (!nuevoObjeto.some(e => e.fila == x.fila)) {
            nuevoObjeto.push({ fila: x.fila, Mesas: [] })
          }
        })
        nuevoObjeto.length > 0 ? ouput.data.forEach(x => {
          let index = nuevoObjeto.findIndex(z => z.fila == x.fila)
          if (nuevoObjeto[index].Mesas.findIndex(z => z.mesa == x.mesa) == -1) {
            nuevoObjeto[index].Mesas.push({ mesa: x.mesa, asientos: [] })
          }
        }) : ''
        nuevoObjeto.length > 0 ? ouput.data.forEach(x => {
          let index = nuevoObjeto.findIndex(z => z.fila == x.fila)
          let sillas = nuevoObjeto[index].Mesas.findIndex(y => y.mesa == x.mesa)
          nuevoObjeto[index].Mesas[sillas].asientos.push({
            silla: x.silla, estado: x.estado, idsilla: x.id
          })
        }) : ''
        SetDataloca({ typo: 'mesa', nombre: parms.nombre, description: parms.descripcion, id: parms.id, array: nuevoObjeto })
        $("#listas").removeClass("active")
        $("#mesas").addClass("active")
        $('[href*="mesas"]').addClass('active');
        $('[href*="listas"]').removeClass('active');
      }
      else if (ouput.data.find(e => e.typo == "correlativo")) {

        SetDataloca({ typo: 'correlativo', nombre: parms.nombre, description: parms.descripcion, id: parms.id, array: { cantidad: ouput.data.length, inicio: 1 } })
        $("#listas").removeClass("active")
        $("#correlativos").addClass("active")
        $('[href*="correlativos"]').addClass('active');
        $('[href*="listas"]').removeClass('active');
      }
      else {
        // Tiene items pero ninguno con un `typo` reconocido -- dato corrupto/legado.
        usedispatch(setToastes({ show: true, message: 'No se pudo determinar el tipo de esta localidad (dato inconsistente)', color: 'bg-danger', estado: 'Error' }))
      }
    }
    ).catch(err => {
      logWithCallback(err)
      usedispatch(setToastes({ show: true, message: 'Hubo un error al cargar la localidad para editar', color: 'bg-danger', estado: 'Error' }))
    })
  }

  useEffect(() => {
    (async () => {
      await ObtenLocalidad()
    })()

  }, [datalocalidad])
  const successAlert = (e) => {
    setAlert(
      <SweetAlert
        warning
        style={{ display: "block", marginTop: "-100px" }}
        title="Estas Seguro?"
        onConfirm={() => Eliminar(e)}
        onCancel={() => cancelDetele()}
        confirmBtnBsStyle="success"
        cancelBtnBsStyle="danger"
        confirmBtnText="Confirmar"
        cancelBtnText="Cancelar"
        showCancel
      >
        Esta seguro de eliminar esta localidad
      </SweetAlert>
    );
  };
  const successDelete = () => {
    setAlert(
      <SweetAlert
        success
        style={{ display: "block", marginTop: "-100px" }}
        title="Eliminado!"
        onConfirm={() => hideAlert()}
        onCancel={() => hideAlert()}
        confirmBtnBsStyle="success"
      >
        La Localidad se elimino correctamenta
      </SweetAlert>
    );
  };
  const cancelDetele = () => {
    setAlert(
      <SweetAlert
        danger
        style={{ display: "block", marginTop: "-100px" }}
        title="Cancelado"
        onConfirm={() => hideAlert()}
        onCancel={() => hideAlert()}
        confirmBtnBsStyle="success"
      >
        Se a cancelado la acción
      </SweetAlert>
    );
  };
  const hideAlert = () => {
    setAlert(null);
  };

  return (


    <div className="container-fluid">
      {alert}
      <MaterialReactTable
        columns={columnespacio}
        data={datas}


        initialState={
          {
            columnVisibility: { mesas_array: false }
          }
        }
        muiTableBodyProps={{
          sx: { columnVisibility: { nombre: false } }
        }}

        enableRowActions
        renderRowActions={({ row }) => (
          <Box >
            <div className={row.original.id ? 'd-flex flex-row' : ''}>
              <IconButton
                color="primary"
                onClick={() => Editar(row.original)}
              >
                <Edit />
              </IconButton>
              <IconButton
                color="error"
                onClick={() => successAlert(row.original.id)}
              >
                <Delete />
              </IconButton>
            </div>


          </Box>
        )}
        positionToolbarAlertBanner="bottom"
        displayColumnDefOptions={{
          'mrt-row-numbers': {
            enableHiding: true,
          },
        }}
        localization={MRT_Localization_ES}

      />
    </div>)

}

export default LocalidadesagreViews