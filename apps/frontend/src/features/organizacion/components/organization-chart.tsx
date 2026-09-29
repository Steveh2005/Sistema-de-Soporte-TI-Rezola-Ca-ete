import {
  Add,
  AccountTreeOutlined,
  EditOutlined,
  Fullscreen,
  FullscreenExit,
  PanToolOutlined,
  PowerSettingsNewOutlined,
  Remove,
  RestartAlt,
  Search,
  UnfoldLess,
  UnfoldMore,
  Visibility,
  VisibilityOff,
} from '@mui/icons-material';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';

export type OrganizationChartNode = {
  id: number;
  parentId: number | null;
  nombre: string;
  estado: 'ACTIVA' | 'INACTIVA';
  tipo?: string | null;
  criticidad?: string | null;
};

type Branch = OrganizationChartNode & { children: Branch[] };
const MIN_ZOOM = 60;
const MAX_ZOOM = 140;
const ZOOM_STEP = 10;

function buildForest(nodes: OrganizationChartNode[]): Branch[] {
  const byId = new Map<number, Branch>(nodes.map((node) => [node.id, { ...node, children: [] }]));
  const roots: Branch[] = [];

  for (const branch of byId.values()) {
    const parent = branch.parentId === null ? undefined : byId.get(branch.parentId);
    if (parent && parent.id !== branch.id) parent.children.push(branch);
    else roots.push(branch);
  }

  return roots;
}

function ancestorIds(
  node: OrganizationChartNode,
  nodes: Map<number, OrganizationChartNode>,
): number[] {
  const ancestors: number[] = [];
  let parentId = node.parentId;
  while (parentId !== null) {
    ancestors.push(parentId);
    parentId = nodes.get(parentId)?.parentId ?? null;
  }
  return ancestors;
}

export function OrganizationChart({
  nodes,
  canManage = false,
  onEdit,
  onChangeParent,
  onChangeStatus,
}: {
  nodes: OrganizationChartNode[];
  canManage?: boolean;
  onEdit?: (node: OrganizationChartNode) => void;
  onChangeParent?: (node: OrganizationChartNode) => void;
  onChangeStatus?: (node: OrganizationChartNode) => void;
}): React.JSX.Element {
  const [zoom, setZoom] = useState(100);
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [hideInactive, setHideInactive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const panStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const nodeRefs = useRef(new Map<number, HTMLDivElement>());
  const highlightTimer = useRef<number | undefined>(undefined);
  const visibleNodes = useMemo(
    () => (hideInactive ? nodes.filter((node) => node.estado !== 'INACTIVA') : nodes),
    [hideInactive, nodes],
  );
  const forest = useMemo(() => buildForest(visibleNodes), [visibleNodes]);
  const nodesById = useMemo(
    () => new Map(visibleNodes.map((node) => [node.id, node])),
    [visibleNodes],
  );
  const match = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return term
      ? visibleNodes.find((node) => node.nombre.toLocaleLowerCase().includes(term))
      : undefined;
  }, [search, visibleNodes]);

  useEffect(() => {
    const updateFullscreen = () =>
      setIsFullscreen(document.fullscreenElement === canvasRef.current);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, []);

  const resetView = () => {
    setZoom(100);
    setCollapsed(new Set());
    setSearch('');
    setHighlightedId(null);
    setHideInactive(false);
  };
  const toggleFullscreen = async () => {
    if (!canvasRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.();
        setIsFullscreen(false);
        return;
      }
      await canvasRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } catch {
      setIsFullscreen(false);
    }
  };
  const toggle = (id: number) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const startPanning = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, input, [role="treeitem"]')) return;
    const canvas = event.currentTarget;
    panStart.current = {
      x: event.clientX,
      y: event.clientY,
      left: canvas.scrollLeft,
      top: canvas.scrollTop,
    };
    canvas.setPointerCapture(event.pointerId);
  };

  const pan = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!panStart.current) return;
    const canvas = event.currentTarget;
    canvas.scrollLeft = panStart.current.left - (event.clientX - panStart.current.x);
    canvas.scrollTop = panStart.current.top - (event.clientY - panStart.current.y);
  };

  const stopPanning = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!panStart.current) return;
    panStart.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    const term = value.trim().toLocaleLowerCase();
    const found = term
      ? nodes.find((node) => node.nombre.toLocaleLowerCase().includes(term))
      : undefined;
    if (!found) {
      setHighlightedId(null);
      return;
    }
    setCollapsed((current) => {
      const next = new Set(current);
      ancestorIds(found, nodesById).forEach((id) => next.delete(id));
      return next;
    });
    setHighlightedId(found.id);
    window.clearTimeout(highlightTimer.current);
    requestAnimationFrame(() => {
      nodeRefs.current.get(found.id)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    });
    highlightTimer.current = window.setTimeout(() => setHighlightedId(null), 1800);
  };

  const branch = (node: Branch, depth: number): React.JSX.Element => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsed.has(node.id);
    const isRoot = depth === 0;
    const parentName = node.parentId === null ? undefined : nodesById.get(node.parentId)?.nombre;
    return (
      <Box
        component="li"
        key={node.id}
        sx={{
          listStyle: 'none',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'relative',
          px: 1,
          ...(depth > 0
            ? {
                '&::before': {
                  content: '""',
                  position: 'absolute',
                  top: -32,
                  height: 24,
                  borderLeft: 3,
                  borderColor: 'primary.main',
                },
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  top: -10,
                  width: 0,
                  height: 0,
                  borderLeft: '7px solid transparent',
                  borderRight: '7px solid transparent',
                  borderTop: '9px solid',
                  borderTopColor: 'primary.main',
                },
              }
            : {}),
        }}
      >
        <Card
          ref={(element: HTMLDivElement | null) => {
            if (element) nodeRefs.current.set(node.id, element);
            else nodeRefs.current.delete(node.id);
          }}
          role="treeitem"
          aria-level={depth + 1}
          aria-expanded={hasChildren ? !isCollapsed : undefined}
          aria-label={`Unidad: ${node.nombre}`}
          variant="outlined"
          sx={{
            width: isRoot ? 280 : 240,
            minHeight: isRoot ? 112 : 100,
            borderColor: highlightedId === node.id ? 'primary.main' : 'divider',
            borderWidth: highlightedId === node.id ? 2 : 1,
            backgroundColor: isRoot ? 'primary.main' : 'background.paper',
            color: isRoot ? 'primary.contrastText' : 'text.primary',
            boxShadow: highlightedId === node.id ? '0 0 0 4px rgba(10, 111, 174, 0.20)' : 'none',
            transition: 'border-color 160ms ease, box-shadow 160ms ease',
          }}
        >
          <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: isRoot ? 800 : 700, lineHeight: 1.25 }}>
                  {node.nombre}
                </Typography>
                {parentName ? (
                  <Typography variant="caption" sx={{ display: 'block', mt: 0.5, opacity: 0.82 }}>
                    Depende de: {parentName}
                  </Typography>
                ) : (
                  <Typography variant="caption" sx={{ display: 'block', mt: 0.5, opacity: 0.82 }}>
                    Unidad principal
                  </Typography>
                )}
                <Stack direction="row" sx={{ mt: 1, gap: 0.75, flexWrap: 'wrap' }}>
                  <Chip
                    size="small"
                    label={node.estado}
                    color={node.estado === 'ACTIVA' ? 'success' : 'default'}
                    sx={
                      isRoot
                        ? { backgroundColor: 'rgba(255,255,255,0.18)', color: 'inherit' }
                        : undefined
                    }
                  />
                  {node.tipo ? (
                    <Chip
                      size="small"
                      label={node.tipo}
                      variant="outlined"
                      sx={
                        isRoot
                          ? { borderColor: 'rgba(255,255,255,0.55)', color: 'inherit' }
                          : undefined
                      }
                    />
                  ) : null}
                  {node.criticidad ? (
                    <Chip
                      size="small"
                      label={node.criticidad}
                      variant="outlined"
                      sx={
                        isRoot
                          ? { borderColor: 'rgba(255,255,255,0.55)', color: 'inherit' }
                          : undefined
                      }
                    />
                  ) : null}
                </Stack>
              </Box>
              {hasChildren ? (
                <IconButton
                  aria-label={`${isCollapsed ? 'Expandir' : 'Contraer'} ${node.nombre}`}
                  size="small"
                  onClick={() => toggle(node.id)}
                  sx={isRoot ? { color: 'inherit' } : undefined}
                >
                  {isCollapsed ? <UnfoldMore fontSize="small" /> : <UnfoldLess fontSize="small" />}
                </IconButton>
              ) : null}
              {canManage ? (
                <Stack direction="row" spacing={0.25}>
                  <Tooltip title="Editar unidad">
                    <IconButton
                      aria-label={`Editar ${node.nombre}`}
                      size="small"
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit?.(node);
                      }}
                      sx={isRoot ? { color: 'inherit' } : undefined}
                    >
                      <EditOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Cambiar unidad padre">
                    <IconButton
                      aria-label={`Cambiar padre de ${node.nombre}`}
                      size="small"
                      onClick={(event) => {
                        event.stopPropagation();
                        onChangeParent?.(node);
                      }}
                      sx={isRoot ? { color: 'inherit' } : undefined}
                    >
                      <AccountTreeOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={node.estado === 'ACTIVA' ? 'Inactivar unidad' : 'Activar unidad'}>
                    <IconButton
                      aria-label={`${node.estado === 'ACTIVA' ? 'Inactivar' : 'Activar'} ${node.nombre}`}
                      size="small"
                      onClick={(event) => {
                        event.stopPropagation();
                        onChangeStatus?.(node);
                      }}
                      sx={isRoot ? { color: 'inherit' } : undefined}
                    >
                      <PowerSettingsNewOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              ) : null}
            </Stack>
          </CardContent>
        </Card>
        {hasChildren && !isCollapsed ? (
          <Box
            component="ul"
            role="group"
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-start',
              gap: 1,
              mt: 4,
              pt: 4,
              px: 0,
              mb: 0,
              position: 'relative',
              '&::before': {
                content: '""',
                position: 'absolute',
                top: -32,
                left: '50%',
                height: 32,
                borderLeft: 3,
                borderColor: 'primary.main',
              },
              '&::after': {
                content: '""',
                position: 'absolute',
                top: 0,
                left: '12%',
                right: '12%',
                borderTop: 3,
                borderColor: 'primary.main',
              },
            }}
          >
            {node.children.map((child) => branch(child, depth + 1))}
          </Box>
        ) : null}
      </Box>
    );
  };

  if (!nodes.length) {
    return (
      <Box sx={{ py: 6, textAlign: 'center' }}>
        <Typography color="text.secondary">
          No hay unidades organizacionales para representar.
        </Typography>
      </Box>
    );
  }

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 1, alignItems: { md: 'center' } }}>
        <TextField
          label="Buscar unidad en el organigrama"
          value={search}
          onChange={(event) => handleSearchChange(event.target.value)}
          sx={{ maxWidth: 420 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            },
          }}
        />
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <IconButton
            aria-label="Reducir zoom"
            onClick={() => setZoom((value) => Math.max(MIN_ZOOM, value - ZOOM_STEP))}
          >
            <Remove />
          </IconButton>
          <Typography
            aria-live="polite"
            sx={{ minWidth: 52, textAlign: 'center', fontWeight: 700 }}
          >
            {zoom}%
          </Typography>
          <IconButton
            aria-label="Aumentar zoom"
            onClick={() => setZoom((value) => Math.min(MAX_ZOOM, value + ZOOM_STEP))}
          >
            <Add />
          </IconButton>
          <Button startIcon={<RestartAlt />} variant="outlined" onClick={resetView}>
            Ajustar vista
          </Button>
          <Button
            startIcon={hideInactive ? <Visibility /> : <VisibilityOff />}
            variant="outlined"
            onClick={() => setHideInactive((current) => !current)}
          >
            {hideInactive ? 'Mostrar inactivas' : 'Ocultar inactivas'}
          </Button>
          <Button
            startIcon={isFullscreen ? <FullscreenExit /> : <Fullscreen />}
            variant="outlined"
            onClick={() => void toggleFullscreen()}
          >
            {isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          </Button>
        </Stack>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <PanToolOutlined fontSize="small" color="action" />
          <Typography variant="caption" color="text.secondary">
            Arrastra el espacio vacío para mover la vista.
          </Typography>
        </Stack>
      </Stack>
      {search.trim() && !match ? (
        <Typography color="text.secondary">No se encontró una unidad con ese nombre.</Typography>
      ) : null}
      <Box
        ref={canvasRef}
        aria-label="Lienzo del organigrama"
        onPointerDown={startPanning}
        onPointerMove={pan}
        onPointerUp={stopPanning}
        onPointerCancel={stopPanning}
        sx={{
          overflow: 'auto',
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          backgroundColor: 'background.default',
          p: 3,
          minHeight: 420,
          cursor: 'grab',
          '&:active': { cursor: 'grabbing' },
          '& [role="treeitem"], & button, & input': { cursor: 'auto' },
          ...(isFullscreen
            ? {
                backgroundColor: 'background.default',
                p: 4,
              }
            : {}),
        }}
      >
        <Box
          sx={{
            width: 'max-content',
            minWidth: '100%',
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center',
            pb: `${Math.max(0, zoom - 100)}px`,
          }}
        >
          <Box
            component="ul"
            role="tree"
            aria-label="Organigrama institucional"
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-start',
              gap: 2,
              m: 0,
              p: 0,
            }}
          >
            {visibleNodes.length ? (
              forest.map((root) => branch(root, 0))
            ) : (
              <Box component="li" sx={{ listStyle: 'none', py: 4 }}>
                <Typography color="text.secondary">
                  No hay unidades activas para representar.
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      </Box>
    </Stack>
  );
}
