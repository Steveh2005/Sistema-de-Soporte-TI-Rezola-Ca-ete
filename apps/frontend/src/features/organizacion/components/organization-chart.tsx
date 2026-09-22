import { Add, Remove, RestartAlt, Search, UnfoldLess, UnfoldMore } from '@mui/icons-material';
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
  Typography,
} from '@mui/material';
import { useMemo, useRef, useState } from 'react';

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
}: {
  nodes: OrganizationChartNode[];
}): React.JSX.Element {
  const [zoom, setZoom] = useState(100);
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const nodeRefs = useRef(new Map<number, HTMLDivElement>());
  const highlightTimer = useRef<number | undefined>(undefined);
  const forest = useMemo(() => buildForest(nodes), [nodes]);
  const nodesById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const match = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return term ? nodes.find((node) => node.nombre.toLocaleLowerCase().includes(term)) : undefined;
  }, [nodes, search]);

  const resetView = () => {
    setZoom(100);
    setCollapsed(new Set());
    setSearch('');
    setHighlightedId(null);
  };
  const toggle = (id: number) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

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
              mt: 3,
              pt: 3,
              px: 0,
              mb: 0,
              position: 'relative',
              '&::before': {
                content: '""',
                position: 'absolute',
                top: 0,
                left: '50%',
                height: 24,
                borderLeft: 1,
                borderColor: 'divider',
              },
              '& > li::before': {
                content: '""',
                position: 'absolute',
                top: -24,
                height: 24,
                borderLeft: 1,
                borderColor: 'divider',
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
        </Stack>
      </Stack>
      {search.trim() && !match ? (
        <Typography color="text.secondary">No se encontró una unidad con ese nombre.</Typography>
      ) : null}
      <Box
        aria-label="Lienzo del organigrama"
        sx={{
          overflow: 'auto',
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          backgroundColor: 'background.default',
          p: 3,
          minHeight: 420,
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
            {forest.map((root) => branch(root, 0))}
          </Box>
        </Box>
      </Box>
    </Stack>
  );
}
