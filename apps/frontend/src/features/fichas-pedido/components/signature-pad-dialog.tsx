import { Clear, Check, Edit } from '@mui/icons-material';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';

type SignatureValue = { dataUrl: string; x: number; y: number };

function firmaRecortada(canvas: HTMLCanvasElement): string {
  const context = canvas.getContext('2d');
  if (!context) return canvas.toDataURL('image/png');
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  let left = canvas.width;
  let top = canvas.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      if ((pixels[(y * canvas.width + x) * 4 + 3] ?? 0) > 0) {
        left = Math.min(left, x); top = Math.min(top, y);
        right = Math.max(right, x); bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < 0) return canvas.toDataURL('image/png');
  const padding = 18;
  const sourceX = Math.max(0, left - padding);
  const sourceY = Math.max(0, top - padding);
  const sourceWidth = Math.min(canvas.width - sourceX, right - left + 1 + padding * 2);
  const sourceHeight = Math.min(canvas.height - sourceY, bottom - top + 1 + padding * 2);
  const cropped = document.createElement('canvas');
  cropped.width = sourceWidth;
  cropped.height = sourceHeight;
  cropped.getContext('2d')?.drawImage(canvas, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, sourceWidth, sourceHeight);
  return cropped.toDataURL('image/png');
}

export function SignaturePadDialog({ open, onClose, onConfirm, pending = false, previewUrl, error, initialPosition }: { open: boolean; onClose: () => void; onConfirm: (value: SignatureValue) => void; pending?: boolean; previewUrl?: string | null; error?: string | null; initialPosition?: { x: number; y: number } }): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const drawing = useRef(false);
  const draggingBox = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [position, setPosition] = useState({ x: 50, y: 86 });
  const previewSrc = previewUrl ? `${previewUrl}#page=1&zoom=page-fit` : null;
  useEffect(() => { if (!open || !canvasRef.current) return; const ctx = canvasRef.current.getContext('2d'); if (!ctx) return; ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height); ctx.strokeStyle = '#123b55'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; setHasInk(false); setPosition(initialPosition ?? { x: 50, y: 86 }); }, [open, initialPosition]);
  const point = (event: React.PointerEvent<HTMLCanvasElement>) => { const canvas = canvasRef.current!; const rect = canvas.getBoundingClientRect(); return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height }; };
  const start = (event: React.PointerEvent<HTMLCanvasElement>) => { event.currentTarget.setPointerCapture(event.pointerId); const p = point(event); const ctx = canvasRef.current!.getContext('2d')!; ctx.beginPath(); ctx.moveTo(p.x, p.y); drawing.current = true; setHasInk(true); };
  const move = (event: React.PointerEvent<HTMLCanvasElement>) => { if (!drawing.current) return; const p = point(event); const ctx = canvasRef.current!.getContext('2d')!; ctx.lineTo(p.x, p.y); ctx.stroke(); };
  const clear = () => { const canvas = canvasRef.current!; canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height); setHasInk(false); };
  const moveBox = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingBox.current || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    setPosition({
      x: Math.max(10, Math.min(90, ((event.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(8, Math.min(92, ((event.clientY - rect.top) / rect.height) * 100)),
    });
  };
  return <Dialog open={open} onClose={pending ? undefined : onClose} fullWidth maxWidth="md">
    <DialogTitle><Stack direction="row" spacing={1}><Edit color="primary" /> Firma simulada</Stack></DialogTitle>
    <DialogContent>
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      <Typography color="text.secondary" variant="body2" sx={{ mb: 1.5 }}>Revisa el documento, dibuja tu firma y arrastra la caja verde hasta el lugar donde deseas colocarla.</Typography>
      <Stack
        ref={previewRef}
        sx={{ position: 'relative', width: '100%', maxWidth: { sm: 'min(100%, 620px)' }, height: { xs: 'min(42dvh, 430px)', sm: 'min(58vh, 620px)' }, aspectRatio: '210 / 297', mx: 'auto', bgcolor: '#e9eef2', border: '1px solid #c7d3da', borderRadius: 1, overflow: 'hidden' }}
        onPointerMove={moveBox}
        onPointerUp={() => { draggingBox.current = false; }}
      >
        <Typography sx={{ position: 'absolute', zIndex: 2, p: 1, color: 'text.secondary', fontSize: 11, bgcolor: 'rgba(255,255,255,.85)' }}>Vista previa completa · página 1</Typography>
        {previewSrc ? <iframe title="Vista previa del documento a firmar" src={previewSrc} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, pointerEvents: 'none' }} /> : <Typography sx={{ p: 2, color: 'text.secondary' }}>Generando vista previa...</Typography>}
        <div onPointerDown={(event) => { event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); draggingBox.current = true; }} onPointerUp={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); draggingBox.current = false; }} style={{ position: 'absolute', left: `${position.x}%`, top: `${position.y}%`, transform: 'translate(-50%, -50%)', width: 126, height: 46, border: '2px dashed #087f5b', background: 'rgba(220,252,231,.85)', color: '#087f5b', display: 'grid', placeItems: 'center', cursor: 'grab', userSelect: 'none', fontSize: 10, fontWeight: 700 }}>FIRMA AQUÍ</div>
      </Stack>
      <Typography variant="caption" color="text.secondary">Posición: {Math.round(position.x)}% horizontal · {Math.round(position.y)}% vertical</Typography>
      <canvas ref={canvasRef} width={900} height={300} onPointerDown={start} onPointerMove={move} onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} style={{ width: '100%', height: 120, border: '1px dashed #8aa6b8', borderRadius: 8, background: '#fff', touchAction: 'none', cursor: 'crosshair', marginTop: 10 }} />
      <Button startIcon={<Clear />} onClick={clear} disabled={!hasInk || pending} sx={{ mt: 1 }}>Limpiar firma</Button>
    </DialogContent>
    <DialogActions><Button onClick={onClose} disabled={pending}>Cancelar</Button><Button variant="contained" startIcon={<Check />} disabled={!hasInk || pending} onClick={() => onConfirm({ dataUrl: firmaRecortada(canvasRef.current!), ...position })}>{pending ? 'Firmando…' : 'Firmar simulación'}</Button></DialogActions>
  </Dialog>;
}
