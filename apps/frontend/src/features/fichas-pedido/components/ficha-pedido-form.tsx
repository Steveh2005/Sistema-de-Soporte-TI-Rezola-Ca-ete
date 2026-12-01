import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { organizacionApi } from '../../organizacion/api/organizacion-api';
import { fichasPedidoApi, type FichaDetalle } from '../api/fichas-pedido-api';
import { inventarioApi } from '../../inventario/api/inventario-api';
type Props = {
  open: boolean;
  detail?: FichaDetalle | undefined;
  onClose: () => void;
  incidenciaId?: number | undefined;
};
const camposPedido = [
  ['registroDocumento', 'Registro de documento', 100, false],
  ['destinatario', 'A: destinatario', 200, true],
  ['cargoDestinatario', 'Cargo del destinatario', 250, true],
  ['remitente', 'De: remitente', 200, true],
  ['cargoRemitente', 'Cargo del remitente', 250, true],
  ['asunto', 'Asunto', 300, true],
  ['atencion', 'Atención', 250, false],
  ['cuerpo', 'Solicitud / cuerpo del pedido', 10000, true],
] as const;
const vacioPedido = {
  registroDocumento: '',
  destinatario: '',
  cargoDestinatario: '',
  remitente: '',
  cargoRemitente: '',
  asunto: '',
  atencion: '',
  lugar: 'San Luis de Cañete',
  cuerpo: '',
  equipos: '',
  lema: 'Año de la Esperanza y el Fortalecimiento de la Democracia',
};
const etiquetasCampoIa: Record<string, string> = {
  numeroDocumento: 'número de pedido',
  registroDocumento: 'registro de documento',
  numeroExpediente: 'registro de expediente',
  fechaEmision: 'fecha de emisión',
  destinatario: 'destinatario',
  cargoDestinatario: 'cargo del destinatario',
  remitente: 'remitente',
  cargoRemitente: 'cargo del remitente',
  asunto: 'asunto',
  atencion: 'atención',
  cuerpo: 'cuerpo del pedido',
};
export function FichaPedidoForm({ open, detail, onClose, incidenciaId }: Props) {
  const [contenido, setContenido] = useState(vacioPedido);
  const [codigos, setCodigos] = useState<string[]>([]);
  const [codigosInventario, setCodigosInventario] = useState<string[]>([]);
  const [datosBienes, setDatosBienes] = useState<Record<string, { numeroSerie: string; denominacion: string }>>({});
  const [plantillaId, setPlantillaId] = useState('');
  const [leyendoFoto, setLeyendoFoto] = useState(false);
  const [mensajeFoto, setMensajeFoto] = useState('');
  const [camposDudosos, setCamposDudosos] = useState<string[]>([]);
  const q = useQueryClient(),
    [v, setV] = useState({
      numeroDocumento: '',
      numeroExpediente: '',
      fechaEmision: '',
      unidadId: '',
    });
  useEffect(() => {
    let disposed = false;
    queueMicrotask(() => {
      if (disposed) return;
      const draft = !detail ? localStorage.getItem('ficha-pedido-borrador') : null;
      let saved: { contenido?: typeof vacioPedido; v?: typeof v } | undefined;
      try {
        saved = draft ? JSON.parse(draft) as { contenido?: typeof vacioPedido; v?: typeof v } : undefined;
      } catch {
        localStorage.removeItem('ficha-pedido-borrador');
      }
      const nextContenido = detail?.contenidoPedido ? { ...vacioPedido, ...detail.contenidoPedido } : saved?.contenido ?? vacioPedido;
      setContenido(nextContenido);
      setCodigos(nextContenido.equipos ? nextContenido.equipos.split(/\r?\n/).filter(Boolean) : []);
      setCodigosInventario([]);
      setV({
        numeroDocumento: detail?.numeroDocumento ?? saved?.v?.numeroDocumento ?? '',
        numeroExpediente: detail?.numeroExpediente ?? saved?.v?.numeroExpediente ?? '',
        fechaEmision: detail?.fechaEmision?.slice(0, 10) ?? saved?.v?.fechaEmision ?? '',
        unidadId: String(detail?.unidadSolicitante.unidadId ?? saved?.v?.unidadId ?? ''),
      });
    });
    return () => {
      disposed = true;
    };
  }, [detail, open]);
  useEffect(() => {
    if (open && !detail) localStorage.setItem('ficha-pedido-borrador', JSON.stringify({ v, contenido: { ...contenido, equipos: codigos.map((codigo, i) => codigo.trim() || codigosInventario[i]?.trim() || '').join('\n') } }));
  }, [codigos, codigosInventario, contenido, detail, open, v]);
  const inventario = useQuery({
    queryKey: ['fichas-pedido', 'codigos-patrimoniales'],
    queryFn: ({ signal }) => inventarioApi.bienes(1, 100, undefined, signal),
    enabled: open,
  });
  useEffect(() => {
    if (!inventario.data || !codigos.length) return;
    const cargar = async () => {
      const encontrados = await Promise.all(codigos.map(async (codigo, index) => {
        const codigoInventario = codigosInventario[index]?.trim();
        const resumen = inventario.data.items.find((item) => item.codigoPatrimonial === codigo) ??
          (codigoInventario ? await (async () => {
            for (const item of inventario.data!.items) {
              const ids = await inventarioApi.identificadores(item.bienId);
              if (ids.some((id) => id.tipoCodigo === 'INVENTARIO' && id.valor === codigoInventario)) return item;
            }
            return undefined;
          })() : undefined);
        if (!resumen) return null;
        const detalle = await inventarioApi.bien(resumen.bienId);
        const identificadores = await inventarioApi.identificadores(resumen.bienId);
        const serie = identificadores.find((item) => item.tipoCodigo === 'SERIE')?.valor;
        return [`${index}`, { numeroSerie: serie ? String(serie) : '', denominacion: detalle.tipoNombre }] as const;
      }));
      setDatosBienes((actual) => ({ ...actual, ...Object.fromEntries(encontrados.filter(Boolean) as Array<readonly [string, { numeroSerie: string; denominacion: string }]>) }));
    };
    void cargar();
  }, [codigos, codigosInventario, inventario.data]);
  const units = useQuery({
    queryKey: ['fichas-pedido', 'unidades'],
    queryFn: ({ signal }) => organizacionApi.unidades(1, 100, undefined, signal),
  });
  const fichasAnteriores = useQuery({
    queryKey: ['fichas-pedido', 'plantillas'],
    queryFn: ({ signal }) => fichasPedidoApi.listar(1, 25, {}, signal),
    enabled: open && !detail,
  });
  const save = useMutation({
    mutationFn: () => {
      const f = new FormData();
      const unidadId =
        v.unidadId || String(units.data?.items.find((x) => x.estado === 'ACTIVA')?.unidadId ?? '');
      Object.entries({ ...v, unidadId, version: detail?.version }).forEach(([k, x]) => {
        if (x) f.append(k, x);
      });
      const incidencia = detail?.incidenciaId ?? incidenciaId;
      if (incidencia) f.append('incidenciaId', String(incidencia));
      if (detail?.personaSolicitante)
        f.append('personaId', String(detail.personaSolicitante.personaId));
      const contenidoConEquipos = { ...contenido, equipos: codigos.map((codigo, i) => codigo.trim() || codigosInventario[i]?.trim() || '').join('\n') };
      const contenidoParaGuardar = contenidoConEquipos.atencion.trim()
        ? contenidoConEquipos
        : Object.fromEntries(Object.entries(contenidoConEquipos).filter(([key]) => key !== 'atencion'));
      f.append('contenidoPedido', JSON.stringify(contenidoParaGuardar));
      return detail
        ? fichasPedidoApi.actualizar(detail.fichaPedidoId, f)
        : fichasPedidoApi.crear(f);
    },
    onSuccess: () => {
      void q.invalidateQueries({ queryKey: ['fichas-pedido'] });
      localStorage.removeItem('ficha-pedido-borrador');
      onClose();
    },
  });
  const leerFoto = async (file: File) => {
    setLeyendoFoto(true);
    setMensajeFoto('Leyendo documento…');
    try {
      const imagenDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      try {
        const datos = await fichasPedidoApi.leerDocumentoIA(imagenDataUrl);
        const aplicar = (campo: string, valor: string) => valor.trim() && (datos.confianza[campo] ?? 0) >= 0.6;
        const dudosos = Object.entries(datos.confianza)
          .filter(([, confianza]) => confianza > 0 && confianza < 0.6)
          .map(([campo]) => campo);
        setCamposDudosos(dudosos);
        setV((actual) => ({
          ...actual,
          numeroDocumento: aplicar('numeroDocumento', datos.numeroDocumento) ? datos.numeroDocumento : actual.numeroDocumento,
          numeroExpediente: aplicar('numeroExpediente', datos.numeroExpediente) ? datos.numeroExpediente : actual.numeroExpediente,
          fechaEmision: aplicar('fechaEmision', datos.fechaEmision) ? datos.fechaEmision : actual.fechaEmision,
        }));
        setContenido((actual) => ({
          ...actual,
          registroDocumento: aplicar('registroDocumento', datos.registroDocumento) ? datos.registroDocumento : actual.registroDocumento,
          destinatario: aplicar('destinatario', datos.destinatario) ? datos.destinatario : actual.destinatario,
          cargoDestinatario: aplicar('cargoDestinatario', datos.cargoDestinatario) ? datos.cargoDestinatario : actual.cargoDestinatario,
          remitente: aplicar('remitente', datos.remitente) ? datos.remitente : actual.remitente,
          cargoRemitente: aplicar('cargoRemitente', datos.cargoRemitente) ? datos.cargoRemitente : actual.cargoRemitente,
          asunto: aplicar('asunto', datos.asunto) ? datos.asunto : actual.asunto,
          atencion: aplicar('atencion', datos.atencion) ? datos.atencion : actual.atencion,
          cuerpo: aplicar('cuerpo', datos.cuerpo) ? datos.cuerpo : actual.cuerpo,
        }));
        const equiposConCodigo = datos.equipos.filter((equipo) => equipo.codigo);
        if (equiposConCodigo.length) {
          setCodigos(equiposConCodigo.map((equipo) => equipo.codigo));
          setCodigosInventario(equiposConCodigo.map(() => ''));
        }
        setMensajeFoto(dudosos.length
          ? `Gemini completó los campos seguros. Revisa los ${dudosos.length} campos con lectura dudosa.`
          : 'Gemini detectó los datos. Revísalos antes de guardar.');
        return;
      } catch {
        setMensajeFoto('No se pudo usar Gemini. Completa los datos manualmente y vuelve a intentar con una foto más nítida.');
        return;
      }
    } catch {
      setMensajeFoto('No se pudo leer la foto. Puedes completar los datos manualmente.');
    } finally {
      setLeyendoFoto(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="ficha-pedido-title"
    >
      <DialogTitle id="ficha-pedido-title">
        {detail ? 'Editar' : 'Nueva'} Ficha de Pedido
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {save.isError && <Alert severity="error">{save.error.message}</Alert>}
          <Typography variant="body2" color="text.secondary">
            Completa únicamente los datos del formato institucional del pedido. El sistema generará
            el PDF con los logotipos y el espacio para firma.
          </Typography>
          {!detail && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Button component="label" variant="outlined" disabled={leyendoFoto}>
                {leyendoFoto ? 'Leyendo foto…' : 'Cargar foto del documento'}
                <input
                  hidden
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void leerFoto(file);
                  }}
                />
              </Button>
              {mensajeFoto && <Typography variant="caption" color="text.secondary">{mensajeFoto}</Typography>}
            </Box>
          )}
          {camposDudosos.length > 0 && (
            <Alert severity="warning" sx={{ py: 0.25 }}>
              Verifica estos campos antes de guardar: {camposDudosos.map((campo) => etiquetasCampoIa[campo] ?? campo).join(', ')}.
            </Alert>
          )}
          {!detail && (
            <TextField
              select
              label="Usar datos de una ficha anterior (opcional)"
              value={plantillaId}
              disabled={fichasAnteriores.isLoading}
              helperText="Copia destinatario, remitente, cargos, asunto, solicitud y equipos. No copia número ni expediente."
              onChange={(e) => {
                const id = e.target.value;
                setPlantillaId(id);
                if (!id) return;
                void fichasPedidoApi.detalle(Number(id)).then((anterior) => {
                  if (anterior.contenidoPedido) {
                    const next = { ...vacioPedido, ...anterior.contenidoPedido };
                    setContenido(next);
                    setCodigos(next.equipos ? next.equipos.split(/\r?\n/).filter(Boolean) : []);
                    setCodigosInventario([]);
                  }
                });
              }}
            >
              <MenuItem value="">No usar ficha anterior</MenuItem>
              {(fichasAnteriores.data?.items ?? []).map((ficha) => (
                <MenuItem key={ficha.fichaPedidoId} value={ficha.fichaPedidoId}>
                  {ficha.numeroDocumento} · Exp. {ficha.numeroExpediente} · {ficha.unidadSolicitante.nombre}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            required
            label="Número de pedido"
            helperText="Número completo del pedido, incluida la sigla de la dependencia."
            slotProps={{ htmlInput: { maxLength: 100 } }}
            value={v.numeroDocumento}
            onChange={(e) => setV({ ...v, numeroDocumento: e.target.value })}
          />
          <TextField
            required
            label="Registro de expediente"
            slotProps={{ htmlInput: { maxLength: 100 } }}
            value={v.numeroExpediente}
            onChange={(e) => setV({ ...v, numeroExpediente: e.target.value })}
          />
          <TextField
            required
            type="date"
            label="Fecha de emisión"
            slotProps={{ inputLabel: { shrink: true } }}
            value={v.fechaEmision}
            onChange={(e) => setV({ ...v, fechaEmision: e.target.value })}
          />
          {camposPedido.map(([campo, etiqueta, limite, requerido]) => (
            <TextField
              key={campo}
              label={etiqueta}
              required={requerido}
              value={contenido[campo]}
              multiline={campo === 'cuerpo'}
              minRows={campo === 'cuerpo' ? 5 : 2}
              slotProps={{ htmlInput: { maxLength: limite } }}
              onChange={(e) => setContenido({ ...contenido, [campo]: e.target.value })}
            />
          ))}
          <Box sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2.5, bgcolor: 'rgba(7,89,133,.025)' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>Equipos e identificadores *</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Puedes ingresar el código patrimonial o, si aún no existe, el código de inventario. El sistema completará los datos disponibles.</Typography>
            <TextField label="Cantidad de bienes" type="number" value={codigos.length || ''} slotProps={{ htmlInput: { min: 1, max: 100 } }} onChange={(e) => { const count = Math.max(0, Math.min(100, Number(e.target.value) || 0)); setCodigos((current) => Array.from({ length: count }, (_, i) => current[i] ?? '')); setCodigosInventario((current) => Array.from({ length: count }, (_, i) => current[i] ?? '')); }} sx={{ mb: 1.5 }} />
            <datalist id="codigos-patrimoniales-ficha">{(inventario.data?.items ?? []).filter((item) => item.codigoPatrimonial).map((item) => <option key={item.bienId} value={item.codigoPatrimonial ?? ''}>{item.descripcionInstitucional}</option>)}</datalist>
            <Stack spacing={1.25}>{codigos.map((codigo, index) => {
              const datos = datosBienes[String(index)];
              return <Stack key={index} direction={{ xs: 'column', md: 'row' }} spacing={1}>
                <TextField fullWidth label={`Código patrimonial ${index + 1}`} value={codigo} slotProps={{ htmlInput: { list: 'codigos-patrimoniales-ficha' } }} helperText="Opcional si registras código de inventario" onChange={(e) => { const value = e.target.value; setCodigos((current) => current.map((item, i) => i === index ? value : item)); }} />
                <TextField fullWidth label={`Código de inventario ${index + 1}`} value={codigosInventario[index] ?? ''} helperText="Opcional si ya tienes código patrimonial" onChange={(e) => { const value = e.target.value; setCodigosInventario((current) => current.map((item, i) => i === index ? value : item)); }} />
                <TextField fullWidth label="Número de serie" value={datos?.numeroSerie ?? ''} placeholder="Se completa automáticamente" slotProps={{ htmlInput: { readOnly: true } }} />
                <TextField fullWidth label="Denominación / tipo" value={datos?.denominacion ?? ''} placeholder="Se completa automáticamente" slotProps={{ htmlInput: { readOnly: true } }} />
              </Stack>;
            })}</Stack>
          </Box>
          {
            <Alert severity="info">
              Al guardar se genera el PDF provisional. Escribe cada equipo o código patrimonial en
              una línea. Firma y recepción quedan en blanco; abre el PDF desde el detalle de la
              ficha.
            </Alert>
          }
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button
          variant="contained"
          disabled={
            save.isPending ||
            !v.numeroDocumento.trim() ||
            !v.numeroExpediente.trim() ||
            !v.fechaEmision ||
            (!v.unidadId && !units.data?.items.some((x) => x.estado === 'ACTIVA')) ||
            camposPedido.some(([campo, , , requerido]) => requerido && !contenido[campo].trim()) || !codigos.length || codigos.some((codigo, i) => !codigo.trim() && !codigosInventario[i]?.trim())
          }
          onClick={() => save.mutate()}
        >
          Guardar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
