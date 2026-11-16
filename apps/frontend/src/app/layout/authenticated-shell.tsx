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
  ButtonBase,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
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
import { formatPersonFullName } from '../../shared/text/person-name';

const sections = [
  { label: 'Panel General', icon: <DashboardOutlined />, active: true },
  {
    label: 'Soporte Técnico',
    icon: <BuildOutlined />,
    children: [
      'Solicitudes',
      'Incidencias',
      'Atenciones técnicas',
      'Políticas de prioridad',
      'Mantenimientos',
      'Evaluaciones técnicas para baja',
    ],
  },
  {
    label: 'Inventario',
    icon: <Inventory2Outlined />,
    children: [
      'Bienes tecnológicos',
      'Componentes y accesorios',
      'Movimientos',
      'Software y licencias',
      'Red/IP',
    ],
  },
  {
    label: 'Documentos y Firma',
    icon: <DescriptionOutlined />,
    children: ['Fichas de Pedido', 'Fichas de Soporte', 'Fichas de Baja', 'Actas de entrega'],
  },
  { label: 'Reportes', icon: <AssessmentOutlined />, path: '/reportes/dashboard' },
  { label: 'Datos Maestros', icon: <SettingsSuggestOutlined /> },
  {
    label: 'Administración',
    icon: <AdminPanelSettingsOutlined />,
    children: ['Gestión de usuarios'],
  },
] as const;

const organizationItems = [
  ['Organización', '/datos-maestros/organizacion'],
  ['Unidades organizacionales', '/datos-maestros/organizacion/unidades'],
  ['Ubicaciones físicas', '/datos-maestros/organizacion/ubicaciones'],
  ['Gestión de Personas', '/datos-maestros/organizacion/personas'],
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
  '/datos-maestros/organizacion/personas': {
    title: 'Gestión de Personas',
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

function supportHeader(pathname: string): { title: string; context: string } | undefined {
  if (pathname === '/reportes/dashboard') {
    return { title: 'Dashboard operativo', context: 'Reportes' };
  }
  if (pathname === '/soporte/solicitudes') {
    return { title: 'Solicitudes', context: 'Soporte Técnico' };
  }
  if (pathname.startsWith('/soporte/solicitudes/')) {
    return { title: 'Detalle de Solicitud', context: 'Soporte Técnico · Solicitudes' };
  }
  return undefined;
}

function expandedSectionForPath(pathname: string): string | null {
  if (pathname.startsWith('/soporte/')) return 'Soporte Técnico';
  if (pathname.startsWith('/inventario/')) return 'Inventario';
  if (pathname.startsWith('/datos-maestros/')) return 'Datos Maestros';
  if (pathname.startsWith('/documentos-y-firma/')) return 'Documentos y Firma';
  if (pathname.startsWith('/administracion/')) return 'Administración';
  return null;
}

function Navigation({
  canReadOrganization,
  canReadInventory,
  canReadComponents,
  canReadSupportRequests,
  canReadPriorityPolicies,
  canReadReports,
  canReadFichasPedido,
  canReadFichasSoporte,
  canReadFichasBaja,
  canReadActas,
  canAdminUsers,
  onNavigate,
}: {
  canReadOrganization: boolean;
  canReadInventory: boolean;
  canReadComponents: boolean;
  canReadSupportRequests: boolean;
  canReadPriorityPolicies: boolean;
  canReadReports: boolean;
  canReadFichasPedido: boolean;
  canReadFichasSoporte: boolean;
  canReadFichasBaja: boolean;
  canReadActas: boolean;
  canAdminUsers: boolean;
  onNavigate?: () => void;
}): React.JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const [expandedSection, setExpandedSection] = useState<string | null>(() =>
    expandedSectionForPath(location.pathname),
  );

  const toggleSection = (label: string) => {
    setExpandedSection((current) => (current === label ? null : label));
  };

  return (
    <List aria-label="Navegación principal" sx={{ px: 1.5, py: 2 }}>
      {sections.map((section) => {
        const isOrganization = section.label === 'Datos Maestros' && canReadOrganization;
        const isReports = section.label === 'Reportes';
        const isDirectRoute = 'path' in section;
        const isDirectRouteEnabled = isReports && canReadReports;
        const isExpandable = 'children' in section || isOrganization;
        const isExpanded = expandedSection === section.label;
        return (
          <Box key={section.label}>
            <ListItemButton
              selected={
                ('active' in section && section.active && location.pathname === '/panel') ||
                (isDirectRoute && location.pathname === section.path)
              }
              aria-disabled={
                !isOrganization &&
                !isDirectRouteEnabled &&
                !('active' in section) &&
                !('children' in section)
              }
              tabIndex={
                !isOrganization &&
                !isDirectRouteEnabled &&
                !('active' in section) &&
                !('children' in section)
                  ? -1
                  : 0
              }
              aria-expanded={isExpandable ? isExpanded : undefined}
              onClick={() =>
                isOrganization
                  ? toggleSection(section.label)
                  : 'active' in section
                    ? (navigate('/panel'), onNavigate?.())
                    : isDirectRoute && isDirectRouteEnabled
                      ? (navigate(section.path), onNavigate?.())
                      : 'children' in section && toggleSection(section.label)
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
                  boxShadow: 'inset 3px 0 0 #E51B3E',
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
                (isExpanded ? <ExpandLess /> : <ExpandMore />)}
            </ListItemButton>
            {'children' in section && (
              <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                <List disablePadding>
                  {section.children.map((item) => {
                    const isRequests =
                      section.label === 'Soporte Técnico' && item === 'Solicitudes';
                    const isPriorityPolicies = item === 'Políticas de prioridad';
                    const isTechnicalAttentions =
                      section.label === 'Soporte Técnico' && item === 'Atenciones técnicas';
                    const isRedIp = section.label === 'Inventario' && item === 'Red/IP';
                    const isBienes =
                      section.label === 'Inventario' && item === 'Bienes tecnológicos';
                    const isComponentes =
                      section.label === 'Inventario' && item === 'Componentes y accesorios';
                    const isSoftware =
                      section.label === 'Inventario' && item === 'Software y licencias';
                    const isPerAssetInventory =
                      section.label === 'Inventario' && item === 'Movimientos';
                    const isFichasPedido =
                      section.label === 'Documentos y Firma' && item === 'Fichas de Pedido';
                    const isFichasSoporte =
                      section.label === 'Documentos y Firma' && item === 'Fichas de Soporte';
                    const isFichasBaja =
                      section.label === 'Documentos y Firma' && item === 'Fichas de Baja';
                    const isActas =
                      section.label === 'Documentos y Firma' && item === 'Actas de entrega';
                    const enabled =
                      (isRequests && canReadSupportRequests) ||
                      isTechnicalAttentions ||
                      (isPriorityPolicies && canReadPriorityPolicies) ||
                      (isBienes && canReadInventory) ||
                      (isComponentes && canReadComponents) ||
                      (isSoftware && canReadComponents) ||
                      (isRedIp && canReadInventory) ||
                      (isFichasPedido && canReadFichasPedido) ||
                      (isFichasSoporte && canReadFichasSoporte) ||
                      (isFichasBaja && canReadFichasBaja) ||
                      (isActas && canReadActas) ||
                      (section.label === 'Administración' && canAdminUsers);
                    const selected =
                      enabled &&
                      (isRequests
                        ? location.pathname.startsWith('/soporte/solicitudes')
                        : isPriorityPolicies
                          ? location.pathname.startsWith('/soporte/politicas-prioridad')
                          : isBienes
                            ? location.pathname.startsWith('/inventario/bienes')
                            : isComponentes
                              ? location.pathname.startsWith('/inventario/componentes-accesorios')
                              : isSoftware
                                ? location.pathname.startsWith('/inventario/software-licencias')
                              : isRedIp
                                ? location.pathname.startsWith('/inventario/red-ip')
                                : isFichasPedido
                                  ? location.pathname.startsWith(
                                      '/documentos-y-firma/fichas-pedido',
                                    )
                                  : isFichasSoporte
                                    ? location.pathname.startsWith(
                                        '/documentos-y-firma/fichas-soporte',
                                      )
                                    : isFichasBaja
                                      ? location.pathname.startsWith(
                                          '/documentos-y-firma/fichas-baja',
                                        )
                                      : isActas
                                        ? location.pathname.startsWith(
                                            '/documentos-y-firma/actas-entrega',
                                          )
                                        : location.pathname.startsWith('/administracion/usuarios'));
                    return (
                      <Tooltip
                        key={item}
                        title={
                          enabled
                            ? ''
                            : isPerAssetInventory
                              ? 'Disponible desde el detalle de cada Bien'
                              : 'Módulo próximamente'
                        }
                        placement="right"
                      >
                        <span>
                          <ListItemButton
                            component="div"
                            aria-disabled={!enabled}
                            tabIndex={enabled ? 0 : -1}
                            selected={selected}
                            onClick={() => {
                              if (!enabled) return;
                              navigate(
                                isRequests
                                  ? '/soporte/solicitudes'
                                  : isTechnicalAttentions
                                    ? '/soporte/atenciones-tecnicas'
                                  : isPriorityPolicies
                                    ? '/soporte/politicas-prioridad'
                                    : isBienes
                                      ? '/inventario/bienes'
                                      : isComponentes
                                        ? '/inventario/componentes-accesorios'
                                        : isSoftware
                                          ? '/inventario/software-licencias'
                                        : isRedIp
                                          ? '/inventario/red-ip'
                                          : isFichasPedido
                                            ? '/documentos-y-firma/fichas-pedido'
                                            : isFichasSoporte
                                              ? '/documentos-y-firma/fichas-soporte'
                                              : isFichasBaja
                                                ? '/documentos-y-firma/fichas-baja'
                                                : isActas
                                                  ? '/documentos-y-firma/actas-entrega'
                                                  : '/administracion/usuarios',
                              );
                              onNavigate?.();
                            }}
                            sx={{
                              ml: 2.4,
                              pl: 3.25,
                              pr: 1.5,
                              py: 0.75,
                              minHeight: 38,
                              borderRadius: 1.5,
                              borderLeft: '1px solid rgba(255,255,255,.22)',
                              color: 'rgba(255,255,255,.76)',
                              cursor: enabled ? 'pointer' : 'default',
                              '&.Mui-selected': {
                                bgcolor: 'rgba(255,255,255,.19)',
                                boxShadow: 'inset 3px 0 0 rgba(255,255,255,.92)',
                                color: 'common.white',
                              },
                              '&:hover': {
                                bgcolor: enabled
                                  ? 'rgba(255,255,255,.12)'
                                  : 'rgba(255,255,255,.07)',
                                color: 'rgba(255,255,255,.92)',
                              },
                              '&:focus-visible': enabled
                                ? {
                                    outline: '3px solid rgba(255,255,255,.82)',
                                    outlineOffset: -2,
                                  }
                                : undefined,
                            }}
                          >
                            <ListItemText
                              primary={item}
                              slotProps={{ primary: { sx: { fontSize: 13 } } }}
                            />
                          </ListItemButton>
                        </span>
                      </Tooltip>
                    );
                  })}
                </List>
              </Collapse>
            )}
            {isOrganization && (
              <Collapse in={isExpanded} timeout="auto" unmountOnExit>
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
  const [userMenuAnchor, setUserMenuAnchor] = useState<HTMLElement | null>(null);
  const session = useCurrentSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const header =
    supportHeader(location.pathname) ??
    (location.pathname === '/inventario/bienes'
      ? { title: 'Bienes tecnológicos', context: 'Inventario' }
      : location.pathname.startsWith('/inventario/bienes/')
        ? { title: 'Bien tecnológico', context: 'Inventario · Bienes tecnológicos' }
        : (organizationHeaderContext[location.pathname] ?? {
            title: 'Panel General',
            context: 'Sistema de gestión tecnológica',
          }));
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: authQueryKeys.current });
      await navigate('/login', { replace: true });
    },
  });
  const fullName = formatPersonFullName(
    session.data?.persona.nombres,
    session.data?.persona.apellidos,
  );
  const initials = fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  const userMenuOpen = Boolean(userMenuAnchor);
  // /auth/me no expone todavía la unidad organizacional vigente. Hasta que exista un
  // contrato aprobado, el rol principal es el respaldo documentalmente permitido por la UI.
  const organizationalContext = session.data?.roles[0]?.nombre ?? session.data?.nombreUsuario;

  const closeUserMenu = () => setUserMenuAnchor(null);
  const handleLogout = () => {
    closeUserMenu();
    logoutMutation.mutate();
  };

  const sidebar = (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        color: 'common.white',
        background: 'linear-gradient(145deg, #032B4B 0%, #064C73 54%, #02243E 100%)',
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
          key={location.pathname}
          canReadOrganization={session.data?.permisos.includes('organizacion.consultar') ?? false}
          canReadInventory={session.data?.permisos.includes('inventario.bienes.consultar') ?? false}
          canReadComponents={
            session.data?.permisos.includes('stock.componentes.consultar') ?? false
          }
          canReadSupportRequests={
            session.data?.permisos.includes('soporte.solicitudes.consultar') ?? false
          }
          canReadPriorityPolicies={
            session.data?.permisos.includes('prioridad.politicas.consultar') ?? false
          }
          canReadReports={session.data?.permisos.includes('reportes.dashboard.consultar') ?? false}
          canReadFichasPedido={
            session.data?.permisos.includes('soporte.fichas.pedido.consultar') ?? false
          }
          canReadFichasSoporte={
            session.data?.permisos.includes('soporte.fichas.soporte.consultar') ?? false
          }
          canReadFichasBaja={
            session.data?.permisos.includes('soporte.fichas.baja.consultar') ?? false
          }
          canReadActas={session.data?.permisos.includes('actas.entrega.consultar') ?? false}
          canAdminUsers={session.data?.permisos.includes('seguridad.usuarios.administrar') ?? false}
          onNavigate={() => setDrawerOpen(false)}
        />
      </Box>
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
      <Box data-testid="authenticated-shell-content" sx={{ flex: 1, minWidth: 0 }}>
        <AppBar
          position="sticky"
          color="inherit"
          elevation={0}
          sx={{
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: 'rgba(255,255,255,.96)',
            backdropFilter: 'blur(14px)',
            color: '#04184B',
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
            <ButtonBase
              id="user-menu-button"
              aria-label={`Abrir menú de usuario de ${fullName}`}
              aria-controls={userMenuOpen ? 'user-menu' : undefined}
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              disabled={logoutMutation.isPending}
              onClick={(event) => setUserMenuAnchor(event.currentTarget)}
              sx={{
                minWidth: 0,
                borderRadius: 2,
                px: { xs: 0.5, sm: 1 },
                py: 0.5,
                gap: { xs: 0.5, sm: 1.25 },
                textAlign: 'left',
                '&:hover': { bgcolor: 'action.hover' },
                '&.Mui-focusVisible': {
                  outline: `3px solid ${theme.palette.primary.light}`,
                  outlineOffset: 2,
                },
              }}
            >
              <Avatar sx={{ bgcolor: 'primary.main', width: 38, height: 38, fontSize: 14 }}>
                {initials}
              </Avatar>
              <Box sx={{ display: { xs: 'none', sm: 'block' }, minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }} noWrap>
                  {fullName}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', lineHeight: 1.25 }}
                  noWrap
                >
                  {organizationalContext}
                </Typography>
              </Box>
              <ExpandMore
                aria-hidden="true"
                sx={{
                  color: 'text.secondary',
                  transform: userMenuOpen ? 'rotate(180deg)' : 'none',
                  transition: theme.transitions.create('transform'),
                }}
              />
            </ButtonBase>
            <Menu
              id="user-menu"
              anchorEl={userMenuAnchor}
              open={userMenuOpen}
              onClose={closeUserMenu}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{
                list: { 'aria-labelledby': 'user-menu-button' },
                paper: { sx: { mt: 1, minWidth: 190 } },
              }}
            >
              <MenuItem onClick={handleLogout} disabled={logoutMutation.isPending}>
                <ListItemIcon>
                  <Logout fontSize="small" />
                </ListItemIcon>
                Cerrar sesión
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>
        <Box
          component="main"
          sx={{
            p: location.pathname === '/panel' ? 0 : { xs: 2, sm: 3, lg: 4 },
            maxWidth: location.pathname === '/panel' ? 'none' : theme.custom.layout.contentMaxWidth,
            mx: 'auto',
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
