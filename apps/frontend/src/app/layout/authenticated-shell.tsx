import {
  AdminPanelSettingsOutlined,
  AssessmentOutlined,
  BuildOutlined,
  ChevronLeft,
  DashboardOutlined,
  DescriptionOutlined,
  ExpandLess,
  ExpandMore,
  Inventory2Outlined,
  Logout,
  Menu as MenuIcon,
  SettingsSuggestOutlined,
} from '@mui/icons-material';
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { logout } from '../../features/auth/api/auth-api';
import { authQueryKeys } from '../../features/auth/api/auth-query-keys';
import { useCurrentSession } from '../../features/auth/hooks/use-current-session';

const sections = [
  { label: 'Panel General', icon: <DashboardOutlined />, active: true },
  {
    label: 'Soporte Técnico',
    icon: <BuildOutlined />,
    children: ['Incidencias', 'Mantenimientos', 'Evaluaciones técnicas para baja'],
  },
  {
    label: 'Inventario',
    icon: <Inventory2Outlined />,
    children: [
      'Bienes tecnológicos',
      'Componentes y accesorios',
      'Actas de entrega',
      'Movimientos',
      'Software y licencias',
      'Red/IP',
    ],
  },
  { label: 'Documentos y Firma', icon: <DescriptionOutlined /> },
  { label: 'Reportes', icon: <AssessmentOutlined /> },
  { label: 'Datos Maestros', icon: <SettingsSuggestOutlined /> },
  { label: 'Administración', icon: <AdminPanelSettingsOutlined /> },
] as const;

const organizationItems = [
  ['Organización', '/datos-maestros/organizacion'],
  ['Unidades organizacionales', '/datos-maestros/organizacion/unidades'],
  ['Ubicaciones físicas', '/datos-maestros/organizacion/ubicaciones'],
  ['Asignaciones de personas', '/datos-maestros/organizacion/asignaciones'],
  ['Funciones institucionales', '/datos-maestros/organizacion/funciones'],
] as const;

const organizationHeaderContext: Record<string, { title: string; context: string }> = {
  '/datos-maestros/organizacion': { title: 'Organización', context: 'Datos Maestros' },
  '/datos-maestros/organizacion/unidades': {
    title: 'Unidades organizacionales',
    context: 'Datos Maestros · Organización',
  },
  '/datos-maestros/organizacion/ubicaciones': {
    title: 'Ubicaciones físicas',
    context: 'Datos Maestros · Organización',
  },
  '/datos-maestros/organizacion/asignaciones': {
    title: 'Asignaciones de personas',
    context: 'Datos Maestros · Organización',
  },
  '/datos-maestros/organizacion/funciones': {
    title: 'Funciones institucionales',
    context: 'Datos Maestros · Organización',
  },
};

function Navigation({
  canReadOrganization,
  onNavigate,
}: {
  canReadOrganization: boolean;
  onNavigate?: () => void;
}): React.JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'Soporte Técnico': true,
    Inventario: true,
    'Datos Maestros': true,
  });
  return (
    <List aria-label="Navegación principal" sx={{ px: 1.5, py: 2 }}>
      {sections.map((section) => {
        const isOrganization = section.label === 'Datos Maestros' && canReadOrganization;
        return (
          <Box key={section.label}>
            <ListItemButton
              selected={'active' in section && section.active}
              aria-disabled={!isOrganization && !('active' in section) && !('children' in section)}
              tabIndex={
                !isOrganization && !('active' in section) && !('children' in section) ? -1 : 0
              }
              onClick={() =>
                isOrganization
                  ? setExpanded((current) => ({
                      ...current,
                      [section.label]: !current[section.label],
                    }))
                  : 'active' in section
                    ? (navigate('/panel'), onNavigate?.())
                    : 'children' in section &&
                      setExpanded((current) => ({
                        ...current,
                        [section.label]: !current[section.label],
                      }))
              }
              sx={{
                borderRadius: 2,
                minHeight: 46,
                mb: 0.75,
                gap: 1,
                alignItems: 'center',
                color: 'rgba(255,255,255,.94)',
                transition: 'background-color 160ms ease, color 160ms ease',
                '&:hover': { bgcolor: 'rgba(255,255,255,.10)' },
                '&:focus-visible': {
                  outline: '3px solid rgba(255,255,255,.82)',
                  outlineOffset: -2,
                },
                '&.Mui-selected': {
                  bgcolor: 'rgba(255,255,255,.16)',
                  '&:hover': { bgcolor: 'rgba(255,255,255,.20)' },
                },
                '&[aria-disabled="true"]': {
                  color: 'rgba(255,255,255,.72)',
                  cursor: 'default',
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>{section.icon}</ListItemIcon>
              <ListItemText
                primary={section.label}
                sx={{ minWidth: 0, flex: '1 1 auto', m: 0 }}
                slotProps={{
                  primary: {
                    sx: {
                      fontSize: 14,
                      fontWeight: 600,
                      lineHeight: 1.35,
                      whiteSpace: 'normal',
                      overflowWrap: 'normal',
                      wordBreak: 'normal',
                    },
                  },
                }}
              />
              {('children' in section || isOrganization) &&
                (expanded[section.label] ? <ExpandLess /> : <ExpandMore />)}
              {!isOrganization && !('active' in section) && !('children' in section) && (
                <Chip
                  label="Próximamente"
                  size="small"
                  sx={{
                    flex: '0 0 auto',
                    height: 22,
                    color: 'rgba(255,255,255,.82)',
                    bgcolor: 'rgba(255,255,255,.10)',
                    border: '1px solid rgba(255,255,255,.14)',
                    '& .MuiChip-label': { px: 0.75, fontSize: 10, fontWeight: 600 },
                  }}
                />
              )}
            </ListItemButton>
            {'children' in section && (
              <Collapse in={expanded[section.label]} timeout="auto" unmountOnExit>
                <List disablePadding>
                  {section.children.map((item) => (
                    <Tooltip key={item} title="Módulo próximamente" placement="right">
                      <span>
                        <ListItemButton
                          component="div"
                          aria-disabled="true"
                          tabIndex={-1}
                          sx={{
                            ml: 2.4,
                            pl: 3.25,
                            pr: 1.5,
                            py: 0.75,
                            minHeight: 38,
                            borderRadius: 1.5,
                            borderLeft: '1px solid rgba(255,255,255,.22)',
                            color: 'rgba(255,255,255,.76)',
                            cursor: 'default',
                            '&:hover': {
                              bgcolor: 'rgba(255,255,255,.07)',
                              color: 'rgba(255,255,255,.92)',
                            },
                          }}
                        >
                          <ListItemText
                            primary={item}
                            slotProps={{ primary: { sx: { fontSize: 13 } } }}
                          />
                        </ListItemButton>
                      </span>
                    </Tooltip>
                  ))}
                </List>
              </Collapse>
            )}
            {isOrganization && (
              <Collapse in={expanded[section.label]} timeout="auto">
                <List disablePadding>
                  {organizationItems.map(([label, path]) => (
                    <ListItemButton
                      key={path}
                      selected={location.pathname === path}
                      onClick={() => {
                        navigate(path);
                        onNavigate?.();
                      }}
                      sx={{
                        ml: 2.4,
                        pl: 3.25,
                        minHeight: 42,
                        borderLeft: '1px solid rgba(255,255,255,.28)',
                        color: 'rgba(255,255,255,.88)',
                        '&.Mui-selected': {
                          bgcolor: 'rgba(255,255,255,.19)',
                          boxShadow: 'inset 3px 0 0 rgba(255,255,255,.92)',
                          color: 'common.white',
                        },
                        '&:hover': { bgcolor: 'rgba(255,255,255,.12)' },
                        '&:focus-visible': {
                          outline: '3px solid rgba(255,255,255,.82)',
                          outlineOffset: -2,
                        },
                      }}
                    >
                      <ListItemText
                        primary={label}
                        slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }}
                      />
                    </ListItemButton>
                  ))}
                </List>
              </Collapse>
            )}
          </Box>
        );
      })}
    </List>
  );
}

export function AuthenticatedShell(): React.JSX.Element {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const session = useCurrentSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const header = organizationHeaderContext[location.pathname] ?? {
    title: 'Panel General',
    context: 'Sistema de gestión tecnológica',
  };
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: authQueryKeys.current });
      await navigate('/login', { replace: true });
    },
  });
  const fullName =
    `${session.data?.persona.nombres ?? ''} ${session.data?.persona.apellidos ?? ''}`.trim();
  const initials = fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const sidebar = (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        color: 'common.white',
        background: 'linear-gradient(180deg, #064663 0%, #075985 62%, #064663 100%)',
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ minHeight: 88, px: 2.5, alignItems: 'center' }}>
        <Box
          component="img"
          src="/branding/hospital-rezola-circular-transparent.png"
          alt="Hospital Rezola"
          sx={{
            width: 50,
            height: 50,
            objectFit: 'contain',
            filter: 'drop-shadow(0 2px 5px rgba(0,0,0,.14))',
          }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.15 }}>
            Soporte e Inventario TI
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.7)' }}>
            Hospital Rezola
          </Typography>
        </Box>
        {!desktop && (
          <IconButton
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
            sx={{ ml: 'auto', color: 'inherit' }}
          >
            <ChevronLeft />
          </IconButton>
        )}
      </Stack>
      <Divider sx={{ borderColor: 'rgba(255,255,255,.12)' }} />
      <Box
        sx={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}
      >
        <Navigation
          canReadOrganization={session.data?.permisos.includes('organizacion.consultar') ?? false}
          onNavigate={() => setDrawerOpen(false)}
        />
      </Box>
      <Typography
        variant="caption"
        sx={{
          flex: '0 0 auto',
          px: 3,
          py: 1.5,
          color: 'rgba(255,255,255,.68)',
          borderTop: '1px solid rgba(255,255,255,.10)',
          bgcolor: 'rgba(6,70,99,.96)',
        }}
      >
        Hospital Regional de Cañete – Rezola
      </Typography>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Drawer
        variant={desktop ? 'permanent' : 'temporary'}
        open={desktop || drawerOpen}
        onClose={() => setDrawerOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: { md: theme.custom.layout.sidebarWidth },
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: theme.custom.layout.sidebarWidth,
            border: 0,
            boxShadow: theme.custom.shadows.sidebar,
          },
        }}
      >
        {sidebar}
      </Drawer>
      <Box sx={{ flex: 1, minWidth: 0, ml: { md: `${theme.custom.layout.sidebarWidth}px` } }}>
        <AppBar
          position="sticky"
          color="inherit"
          elevation={0}
          sx={{
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: 'rgba(255,255,255,.88)',
            backdropFilter: 'blur(14px)',
          }}
        >
          <Toolbar sx={{ minHeight: `${theme.custom.layout.headerHeight}px !important`, gap: 2 }}>
            {!desktop && (
              <IconButton aria-label="Abrir menú" onClick={() => setDrawerOpen(true)}>
                <MenuIcon />
              </IconButton>
            )}
            <Box sx={{ flex: 1 }}>
              <Typography variant="subtitle1">{header.title}</Typography>
              <Typography variant="caption" color="text.secondary">
                {header.context}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Avatar sx={{ bgcolor: 'primary.main', width: 38, height: 38, fontSize: 14 }}>
                {initials}
              </Avatar>
              <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {fullName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {session.data?.nombreUsuario}
                </Typography>
              </Box>
              <Button
                color="inherit"
                startIcon={<Logout />}
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                aria-label="Cerrar sesión"
                sx={{
                  minWidth: { xs: 44, sm: 'auto' },
                  px: { xs: 1, sm: 2 },
                  '& .MuiButton-startIcon': { m: { xs: 0, sm: '0 8px 0 -4px' } },
                }}
              >
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                  Cerrar sesión
                </Box>
              </Button>
            </Stack>
          </Toolbar>
        </AppBar>
        <Box
          component="main"
          sx={{
            p: { xs: 2, sm: 3, lg: 4 },
            maxWidth: theme.custom.layout.contentMaxWidth,
            mx: 'auto',
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
