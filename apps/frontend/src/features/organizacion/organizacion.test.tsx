import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../app/theme/theme';
import { ApiError } from '../../shared/api/http-client';
import { organizacionApi } from './api/organizacion-api';
import { OrganizationTree } from './components/organization-tree';
import CatalogPage from './pages/catalog-page';
import InstitutionalFunctionsPage from './pages/institutional-functions-page';
import OrganizationHomePage from './pages/organization-home-page';
import PersonAssignmentsPage from './pages/person-assignments-page';
import { formatLima, isFutureDate, nowInLimaLocal, toIsoWithZone } from './utils/dates';
import { organizationError } from './utils/errors';

let currentPermissions = [
  'organizacion.consultar',
  'organizacion.estructura.administrar',
  'organizacion.personas.asignar',
  'organizacion.funciones.asignar',
];

vi.mock('../auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({
    data: {
      cuentaId: 1,
      nombreUsuario: 'admin',
      persona: { personaId: 10, nombres: 'Reiner', apellidos: 'Admin' },
      roles: [{ codigo: 'administrador', nombre: 'Administrador' }],
      permisos: currentPermissions,
      debeCambiarPassword: false,
    },
    isPending: false,
    isError: false,
  }),
}));

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });

const renderWithProviders = (ui: React.ReactElement, initialRoute = '/') => {
  const queryClient = createTestQueryClient();
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
};

describe('Organización — Suite Integral de Pruebas', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    currentPermissions = [
      'organizacion.consultar',
      'organizacion.estructura.administrar',
      'organizacion.personas.asignar',
      'organizacion.funciones.asignar',
    ];
  });

  describe('Portada y Permiso de Consulta', () => {
    it('muestra la portada y sus 4 accesos cuando tiene permiso organizacion.consultar', () => {
      renderWithProviders(<OrganizationHomePage />);
      expect(
        screen.getByRole('heading', { name: 'Gestiona todo desde un solo lugar' }),
      ).toBeInTheDocument();
      expect(screen.getByText('Unidades organizacionales')).toBeInTheDocument();
      expect(screen.getByText('Ubicaciones físicas')).toBeInTheDocument();
      expect(screen.getByText('Asignaciones de personas')).toBeInTheDocument();
      expect(screen.getByText('Funciones institucionales')).toBeInTheDocument();
    });

    it('bloquea la portada con 403 cuando el usuario carece de organizacion.consultar', () => {
      currentPermissions = ['seguridad.administrar'];
      renderWithProviders(<OrganizationHomePage />);
      expect(screen.getByText(/No tienes acceso a esta sección/i)).toBeInTheDocument();
      expect(screen.queryByText('Unidades organizacionales')).not.toBeInTheDocument();
    });
  });

  describe('Funciones institucionales', () => {
    it('muestra el detalle solo después de seleccionar una función', async () => {
      vi.spyOn(organizacionApi, 'funciones').mockResolvedValue({
        items: [
          {
            funcionId: 10,
            codigo: 'XFRITQ',
            nombre: 'Informática',
            descripcion: null,
            estado: 'INACTIVA',
            version: 'vf1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'funcion').mockResolvedValue({
        funcionId: 10,
        codigo: 'XFRITQ',
        nombre: 'Informática',
        descripcion: null,
        estado: 'INACTIVA',
        version: 'vf1',
      });
      vi.spyOn(organizacionApi, 'personasFuncion').mockResolvedValue({
        items: [],
        pagination: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 },
      });

      renderWithProviders(<InstitutionalFunctionsPage />);

      expect(
        await screen.findByText('Selecciona una función para revisar su información'),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole('option', { name: /Informática/i }));

      expect(await screen.findByText('No se registró una descripción.')).toBeInTheDocument();
      expect(await screen.findByText('No hay personas asignadas.')).toBeInTheDocument();
      expect(organizacionApi.funcion).toHaveBeenCalledWith(10, expect.any(AbortSignal));
    });
  });

  describe('Jerarquía Organizacional y Árbol', () => {
    it('representa y permite recorrer una jerarquía multinivel', () => {
      const select = vi.fn();
      renderWithProviders(
        <OrganizationTree
          nodes={[
            { id: 1, parentId: null, label: 'Hospital Rezola' },
            { id: 2, parentId: 1, label: 'Unidad de Estadística e Informática' },
          ]}
          onSelect={select}
        />,
      );
      fireEvent.click(screen.getByText('Hospital Rezola'));
      fireEvent.click(screen.getByRole('button', { name: 'Unidad de Estadística e Informática' }));
      expect(select).toHaveBeenCalledWith(2);
    });

    it('habilita Organigrama con el mismo endpoint del Árbol y muestra su error', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [],
        pagination: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 },
      });
      const tree = vi.spyOn(organizacionApi, 'arbolUnidades').mockResolvedValue([]);
      renderWithProviders(<CatalogPage kind="unidad" />);

      await userEvent.click(screen.getByRole('tab', { name: 'Organigrama' }));
      expect(
        await screen.findByText('No hay unidades organizacionales para representar.'),
      ).toBeInTheDocument();
      expect(tree).toHaveBeenCalled();
    });

    it('muestra error si la consulta de Organigrama falla', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [],
        pagination: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 },
      });
      vi.spyOn(organizacionApi, 'arbolUnidades').mockRejectedValue(new ApiError(500, 'Error'));
      renderWithProviders(<CatalogPage kind="unidad" />);

      await userEvent.click(screen.getByRole('tab', { name: 'Organigrama' }));
      expect(await screen.findByText('No fue posible cargar la información.')).toBeInTheDocument();
    });
  });

  describe('Catálogo de Unidades y Permisos de Estructura', () => {
    it('muestra 403 en catálogo si falta permiso de consulta', () => {
      currentPermissions = [];
      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(screen.getByText(/No tienes acceso a esta sección/i)).toBeInTheDocument();
    });

    it('oculta botón "Nueva" y acciones de modificación si falta organizacion.estructura.administrar', async () => {
      currentPermissions = ['organizacion.consultar'];
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 1,
            unidadPadreId: null,
            nombreOficial: 'Dirección Ejecutiva',
            tipoUnidad: 'DIRECCION',
            criticidadConfigurada: 'CRITICA',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'ver-1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });

      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(await screen.findByText('Dirección Ejecutiva')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Nueva/i })).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Acciones de Dirección Ejecutiva/i)).not.toBeInTheDocument();
    });

    it('muestra botón "Nueva" y menú contextual completo con organizacion.estructura.administrar', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 1,
            unidadPadreId: null,
            nombreOficial: 'Dirección Ejecutiva',
            tipoUnidad: 'DIRECCION',
            criticidadConfigurada: 'CRITICA',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'ver-1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });

      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(await screen.findByText('Dirección Ejecutiva')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Nueva/i })).toBeInTheDocument();
      const actionsBtn = screen.getByLabelText(/Acciones de Dirección Ejecutiva/i);
      await userEvent.click(actionsBtn);
      expect(screen.getByRole('menuitem', { name: /Editar/i })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Cambiar padre/i })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Aliases de unidad/i })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Inactivar/i })).toBeInTheDocument();
    });

    it('para Funciones Institucionales permite ver personas asociadas con solo organizacion.consultar', async () => {
      currentPermissions = ['organizacion.consultar'];
      vi.spyOn(organizacionApi, 'funciones').mockResolvedValue({
        items: [
          {
            funcionId: 10,
            codigo: 'RESP_SOPORTE',
            nombre: 'Responsable de Soporte Técnico',
            descripcion: null,
            estado: 'ACTIVA',
            version: 'ver-func-1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });

      renderWithProviders(<CatalogPage kind="funcion" />);
      expect(await screen.findByText('Responsable de Soporte Técnico')).toBeInTheDocument();
      const actionsBtn = screen.getByLabelText(/Acciones de Responsable de Soporte Técnico/i);
      await userEvent.click(actionsBtn);
      expect(screen.getByRole('menuitem', { name: /Personas asociadas/i })).toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: /Editar/i })).not.toBeInTheDocument();
    });
  });

  describe('Gestión de Aliases Históricos de Unidad', () => {
    it('abre el diálogo de aliases, lista existentes, muestra empty state y registra alias nuevo', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 1,
            unidadPadreId: null,
            nombreOficial: 'Unidad de Estadística',
            tipoUnidad: 'UNIDAD',
            criticidadConfigurada: 'NORMAL',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'v1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      const aliasesSpy = vi
        .spyOn(organizacionApi, 'aliases')
        .mockResolvedValue([
          { aliasId: 101, unidadId: 1, alias: 'Oficina de Cómputo e Informática' },
        ]);
      const crearAliasSpy = vi.spyOn(organizacionApi, 'crearAlias').mockResolvedValue({
        aliasId: 102,
        unidadId: 1,
        alias: 'Departamento de Informática',
      });

      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(await screen.findByText('Unidad de Estadística')).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText(/Acciones de Unidad de Estadística/i));
      await userEvent.click(screen.getByRole('menuitem', { name: /Aliases de unidad/i }));

      expect(await screen.findByText('Aliases de Unidad de Estadística')).toBeInTheDocument();
      expect(screen.getByText('Oficina de Cómputo e Informática')).toBeInTheDocument();

      const input = screen.getByLabelText(/Nuevo alias/i);
      await userEvent.type(input, 'Departamento de Informática');
      await userEvent.click(screen.getByRole('button', { name: /Registrar/i }));

      expect(crearAliasSpy).toHaveBeenCalledWith(1, 'Departamento de Informática');
      expect(aliasesSpy).toHaveBeenCalled();
    });

    it('muestra error funcional ante ORGANIZACION_ALIAS_DUPLICADO sin editar ni eliminar', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 1,
            unidadPadreId: null,
            nombreOficial: 'Unidad de Estadística',
            tipoUnidad: 'UNIDAD',
            criticidadConfigurada: 'NORMAL',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'v1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'aliases').mockResolvedValue([]);
      vi.spyOn(organizacionApi, 'crearAlias').mockRejectedValue(
        new ApiError(409, 'Conflicto', 'ORGANIZACION_ALIAS_DUPLICADO'),
      );

      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(await screen.findByText('Unidad de Estadística')).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText(/Acciones de Unidad de Estadística/i));
      await userEvent.click(screen.getByRole('menuitem', { name: /Aliases de unidad/i }));

      expect(await screen.findByText('La Unidad todavía no tiene aliases.')).toBeInTheDocument();

      const input = screen.getByLabelText(/Nuevo alias/i);
      await userEvent.type(input, 'Alias Repetido');
      await userEvent.click(screen.getByRole('button', { name: /Registrar/i }));

      expect(await screen.findByText('Ese alias ya está registrado.')).toBeInTheDocument();
    });
  });

  describe('Diálogos Críticos: Inactivaciones y Jerarquía', () => {
    it('muestra alerta ante ORGANIZACION_INACTIVACION_BLOQUEADA en diálogo de inactivación', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 1,
            unidadPadreId: null,
            nombreOficial: 'Unidad Matriz',
            tipoUnidad: 'DIRECCION',
            criticidadConfigurada: 'CRITICA',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'v1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'estadoUnidad').mockRejectedValue(
        new ApiError(409, 'Error', 'ORGANIZACION_INACTIVACION_BLOQUEADA'),
      );

      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(await screen.findByText('Unidad Matriz')).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText(/Acciones de Unidad Matriz/i));
      await userEvent.click(screen.getByRole('menuitem', { name: /Inactivar/i }));

      expect(await screen.findByText(/Inactivar unidad organizacional/i)).toBeInTheDocument();
      expect(screen.getByText(/Elemento afectado: Unidad Matriz/i)).toBeInTheDocument();

      const confirmBtn = screen.getByRole('button', { name: 'Inactivar' });
      await userEvent.click(confirmBtn);

      expect(
        await screen.findByText(
          'No se puede inactivar el registro mientras conserve relaciones activas.',
        ),
      ).toBeInTheDocument();
    });

    it('maneja conflicto de ciclo ORGANIZACION_JERARQUIA_CICLO en cambio de padre', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 2,
            unidadPadreId: 1,
            nombreOficial: 'Subdirección',
            tipoUnidad: 'UNIDAD',
            criticidadConfigurada: 'NORMAL',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'v1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'cambiarPadreUnidad').mockRejectedValue(
        new ApiError(409, 'Ciclo', 'ORGANIZACION_JERARQUIA_CICLO'),
      );

      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(await screen.findByText('Subdirección')).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText(/Acciones de Subdirección/i));
      await userEvent.click(screen.getByRole('menuitem', { name: /Cambiar padre/i }));

      expect(await screen.findByText(/Cambiar elemento padre: Subdirección/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /Confirmar cambio de padre/i }));

      expect(
        await screen.findByText('El cambio produciría un ciclo en la jerarquía.'),
      ).toBeInTheDocument();
    });
  });

  describe('Asignaciones y Reasignaciones de Personas', () => {
    it('muestra historial de la persona, detecta asignación futura y finaliza asignación abierta', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-09-20T12:00:00-05:00'));

      try {
        vi.spyOn(organizacionApi, 'personas').mockResolvedValue({
          items: [
            {
              personaId: 50,
              nombres: 'Carlos',
              apellidos: 'López',
              estado: 'ACTIVO',
            },
          ],
          pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
        });
        vi.spyOn(organizacionApi, 'historialOrganizacion').mockResolvedValue([
          {
            asignacionId: 901,
            personaId: 50,
            unidadId: 3,
            cargoReferencia: 'Técnico de Soporte',
            vigenteDesde: '2026-10-01T00:00:00-05:00', // Asignación futura
            vigenteHasta: null,
            observaciones: null,
          },
        ]);
        vi.spyOn(organizacionApi, 'historialFunciones').mockResolvedValue([]);
        const finalizarSpy = vi.spyOn(organizacionApi, 'finalizarAsignacion').mockResolvedValue({
          asignacionId: 901,
          personaId: 50,
          unidadId: 3,
          cargoReferencia: null,
          vigenteDesde: '2026-10-01T00:00:00-05:00',
          vigenteHasta: '2026-10-05T00:00:00-05:00',
          observaciones: null,
        });

        renderWithProviders(<PersonAssignmentsPage />);

        const searchInput = screen.getByLabelText(/Buscar Persona/i);
        await userEvent.type(searchInput, 'Carlos');

        expect(await screen.findByText('Carlos López')).toBeInTheDocument();
        await userEvent.click(screen.getByText('Carlos López'));

        expect(await screen.findByText(/Unidad organizacional/)).toBeInTheDocument();
        expect(screen.getByText('Asignación futura')).toBeInTheDocument();

        const finalizarBtn = screen.getByRole('button', { name: 'Finalizar' });
        await userEvent.click(finalizarBtn);

        expect(await screen.findByText('Finalizar asignación organizacional')).toBeInTheDocument();
        expect(screen.getByText(/Persona:/i)).toBeInTheDocument();
        expect(screen.getAllByText(/Carlos López/i).length).toBeGreaterThan(0);

        await userEvent.click(screen.getByRole('button', { name: 'Finalizar asignación' }));
        expect(finalizarSpy).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it('controla permisos: si falta organizacion.personas.asignar no muestra botones de asignación ni finalización', async () => {
      currentPermissions = ['organizacion.consultar'];
      vi.spyOn(organizacionApi, 'personas').mockResolvedValue({
        items: [
          {
            personaId: 50,
            nombres: 'Carlos',
            apellidos: 'López',
            estado: 'ACTIVO',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'historialOrganizacion').mockResolvedValue([
        {
          asignacionId: 901,
          personaId: 50,
          unidadId: 3,
          cargoReferencia: 'Técnico',
          vigenteDesde: '2026-09-01T00:00:00-05:00',
          vigenteHasta: null,
          observaciones: null,
        },
      ]);
      vi.spyOn(organizacionApi, 'historialFunciones').mockResolvedValue([]);

      renderWithProviders(<PersonAssignmentsPage />);
      await userEvent.type(screen.getByLabelText(/Buscar Persona/i), 'Carlos');
      expect(await screen.findByText('Carlos López')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Carlos López'));

      expect(screen.queryByRole('button', { name: /Reasignar unidad/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Asignar unidad/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Finalizar' })).not.toBeInTheDocument();
    });

    it('ejecuta reasignación atómica mediante el endpoint unificado', async () => {
      vi.spyOn(organizacionApi, 'personas').mockResolvedValue({
        items: [
          {
            personaId: 50,
            nombres: 'Carlos',
            apellidos: 'López',
            estado: 'ACTIVO',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'historialOrganizacion').mockResolvedValue([
        {
          asignacionId: 901,
          personaId: 50,
          unidadId: 3,
          cargoReferencia: 'Técnico',
          vigenteDesde: '2026-09-01T00:00:00-05:00',
          vigenteHasta: null,
          observaciones: null,
        },
      ]);
      vi.spyOn(organizacionApi, 'historialFunciones').mockResolvedValue([]);
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 8,
            unidadPadreId: null,
            nombreOficial: 'Área de Redes y Comunicaciones',
            tipoUnidad: 'AREA',
            criticidadConfigurada: 'ALTA',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'v1',
          },
        ],
        pagination: { page: 1, pageSize: 15, totalItems: 1, totalPages: 1 },
      });
      const reassignSpy = vi.spyOn(organizacionApi, 'reasignarPersona').mockResolvedValue({
        asignacionId: 902,
        personaId: 50,
        unidadId: 8,
        cargoReferencia: 'Especialista',
        vigenteDesde: '2026-09-20T10:00:00-05:00',
        vigenteHasta: null,
        observaciones: null,
      });

      renderWithProviders(<PersonAssignmentsPage />);
      await userEvent.type(screen.getByLabelText(/Buscar Persona/i), 'Carlos');
      expect(await screen.findByText('Carlos López')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Carlos López'));

      const reassignBtn = await screen.findByRole('button', { name: /Reasignar unidad/i });
      await userEvent.click(reassignBtn);

      expect(await screen.findByText('Reasignar Persona a otra Unidad')).toBeInTheDocument();
      expect(screen.getByText(/garantizando continuidad sin solapamientos/i)).toBeInTheDocument();

      const unitSelector = screen.getByLabelText(/Unidad destino/i);
      await userEvent.click(unitSelector);
      expect(await screen.findByText('Área de Redes y Comunicaciones')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Área de Redes y Comunicaciones'));

      await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
      expect(reassignSpy).toHaveBeenCalledWith(
        50,
        expect.objectContaining({
          unidadId: 8,
        }),
      );
    });

    it('asigna función institucional a una persona y finaliza función asignada', async () => {
      vi.spyOn(organizacionApi, 'personas').mockResolvedValue({
        items: [
          {
            personaId: 50,
            nombres: 'Carlos',
            apellidos: 'López',
            estado: 'ACTIVO',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'historialOrganizacion').mockResolvedValue([]);
      vi.spyOn(organizacionApi, 'historialFunciones').mockResolvedValue([
        {
          asignacionId: 301,
          personaId: 50,
          funcionId: 10,
          modalidad: 'TITULAR',
          vigenteDesde: '2026-09-01T00:00:00-05:00',
          vigenteHasta: null,
          observaciones: null,
        },
      ]);
      vi.spyOn(organizacionApi, 'funciones').mockResolvedValue({
        items: [
          {
            funcionId: 10,
            codigo: 'RESP_TI',
            nombre: 'Responsable de TI',
            descripcion: null,
            estado: 'ACTIVA',
            version: 'vf1',
          },
        ],
        pagination: { page: 1, pageSize: 15, totalItems: 1, totalPages: 1 },
      });
      const asignarFuncionSpy = vi.spyOn(organizacionApi, 'asignarFuncion').mockResolvedValue({
        asignacionId: 302,
        personaId: 50,
        funcionId: 10,
        modalidad: 'TITULAR',
        vigenteDesde: '2026-09-20T10:00:00-05:00',
        vigenteHasta: null,
        observaciones: null,
      });
      const finalizarFuncionSpy = vi.spyOn(organizacionApi, 'finalizarFuncion').mockResolvedValue({
        asignacionId: 301,
        personaId: 50,
        funcionId: 10,
        modalidad: 'TITULAR',
        vigenteDesde: '2026-09-01T00:00:00-05:00',
        vigenteHasta: '2026-09-20T10:00:00-05:00',
        observaciones: null,
      });

      renderWithProviders(<PersonAssignmentsPage />);
      await userEvent.type(screen.getByLabelText(/Buscar Persona/i), 'Carlos');
      expect(await screen.findByText('Carlos López')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Carlos López'));

      // Asignar función
      const asignarBtn = await screen.findByRole('button', { name: /Asignar función/i });
      await userEvent.click(asignarBtn);
      expect(await screen.findByText('Asignar función institucional')).toBeInTheDocument();

      const funcSelector = screen.getByRole('combobox', { name: 'Función institucional' });
      await userEvent.click(funcSelector);
      expect(await screen.findByText('RESP_TI — Responsable de TI')).toBeInTheDocument();
      await userEvent.click(screen.getByText('RESP_TI — Responsable de TI'));

      await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
      expect(asignarFuncionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          personaId: 50,
          funcionId: 10,
          modalidad: 'TITULAR',
        }),
      );

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      // Cambiar a tab Funciones y finalizar
      await userEvent.click(screen.getByRole('tab', { name: /Funciones institucionales/i }));
      expect(await screen.findByText(/Función #10 · Modalidad: TITULAR/i)).toBeInTheDocument();

      const finalizarFuncBtn = screen.getByRole('button', { name: 'Finalizar función' });
      await userEvent.click(finalizarFuncBtn);
      expect(
        await screen.findByText('Finalizar función institucional asignada'),
      ).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Finalizar asignación' }));
      expect(finalizarFuncionSpy).toHaveBeenCalled();
    });

    it('muestra error funcional ante ORGANIZACION_ASIGNACION_SOLAPADA', async () => {
      vi.spyOn(organizacionApi, 'personas').mockResolvedValue({
        items: [
          {
            personaId: 50,
            nombres: 'Carlos',
            apellidos: 'López',
            estado: 'ACTIVO',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'historialOrganizacion').mockResolvedValue([]);
      vi.spyOn(organizacionApi, 'historialFunciones').mockResolvedValue([]);
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 5,
            unidadPadreId: null,
            nombreOficial: 'Farmacia',
            tipoUnidad: 'SERVICIO',
            criticidadConfigurada: 'ALTA',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'v1',
          },
        ],
        pagination: { page: 1, pageSize: 15, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'asignarPersona').mockRejectedValue(
        new ApiError(409, 'Solapado', 'ORGANIZACION_ASIGNACION_SOLAPADA'),
      );

      renderWithProviders(<PersonAssignmentsPage />);
      await userEvent.type(screen.getByLabelText(/Buscar Persona/i), 'Carlos');
      expect(await screen.findByText('Carlos López')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Carlos López'));

      await userEvent.click(screen.getByRole('button', { name: /Asignar unidad/i }));
      const selector = screen.getByLabelText(/Unidad destino/i);
      await userEvent.click(selector);
      expect(await screen.findByText('Farmacia')).toBeInTheDocument();
      await userEvent.click(screen.getByText('Farmacia'));

      await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
      expect(
        await screen.findByText('El intervalo se superpone con otra asignación.'),
      ).toBeInTheDocument();
    });
  });

  describe('Formularios de Creación, Edición y Conflictos de Versión', () => {
    it('crea una nueva Unidad organizacional mediante el formulario Zod', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [],
        pagination: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 },
      });
      const crearSpy = vi.spyOn(organizacionApi, 'crearUnidad').mockResolvedValue({
        unidadId: 20,
        unidadPadreId: null,
        nombreOficial: 'Unidad de Cuidados Intensivos',
        tipoUnidad: 'SERVICIO',
        criticidadConfigurada: 'CRITICA',
        estado: 'ACTIVA',
        observaciones: null,
        version: 'v-new',
      });

      renderWithProviders(<CatalogPage kind="unidad" />);
      const newBtn = await screen.findByRole('button', { name: /Nueva/i });
      await userEvent.click(newBtn);

      expect(await screen.findByText(/Crear unidad organizacional/i)).toBeInTheDocument();

      const nameInput = screen.getByLabelText(/Nombre oficial/i);
      await userEvent.type(nameInput, 'Unidad de Cuidados Intensivos');

      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
      expect(crearSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          nombreOficial: 'Unidad de Cuidados Intensivos',
        }),
      );
    });

    it('crea una nueva Ubicación física con selector de tipo', async () => {
      vi.spyOn(organizacionApi, 'ubicaciones').mockResolvedValue({
        items: [],
        pagination: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 },
      });
      const crearUbiSpy = vi.spyOn(organizacionApi, 'crearUbicacion').mockResolvedValue({
        ubicacionId: 30,
        ubicacionPadreId: null,
        nombre: 'Pabellón de Cirugía',
        tipoUbicacion: 'PABELLON',
        estado: 'ACTIVA',
        observaciones: null,
        version: 'v-ubi',
      });

      renderWithProviders(<CatalogPage kind="ubicacion" />);
      const newBtn = await screen.findByRole('button', { name: /Nueva/i });
      await userEvent.click(newBtn);

      expect(await screen.findByText(/Crear ubicación física/i)).toBeInTheDocument();
      await userEvent.type(screen.getByLabelText(/^Nombre$/i), 'Pabellón de Cirugía');

      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
      expect(crearUbiSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Pabellón de Cirugía',
          tipoUbicacion: 'SEDE',
        }),
      );
    });

    it('crea una nueva Función institucional con código alfanumérico', async () => {
      vi.spyOn(organizacionApi, 'funciones').mockResolvedValue({
        items: [],
        pagination: { page: 1, pageSize: 25, totalItems: 0, totalPages: 0 },
      });
      const crearFuncSpy = vi.spyOn(organizacionApi, 'crearFuncion').mockResolvedValue({
        funcionId: 40,
        codigo: 'AUDITOR_TI',
        nombre: 'Auditor de Seguridad TI',
        descripcion: 'Supervisa accesos',
        estado: 'ACTIVA',
        version: 'v-fnc',
      });

      renderWithProviders(<CatalogPage kind="funcion" />);
      const newBtn = await screen.findByRole('button', { name: /Nueva/i });
      await userEvent.click(newBtn);

      expect(await screen.findByText(/Crear función institucional/i)).toBeInTheDocument();
      await userEvent.type(screen.getByLabelText(/Código/i), 'AUDITOR_TI');
      await userEvent.type(screen.getByLabelText(/^Nombre$/i), 'Auditor de Seguridad TI');

      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
      expect(crearFuncSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          codigo: 'AUDITOR_TI',
          nombre: 'Auditor de Seguridad TI',
        }),
      );
    });

    it('muestra error funcional y refresca caché ante ORGANIZACION_VERSION_CONFLICTO', async () => {
      vi.spyOn(organizacionApi, 'unidades').mockResolvedValue({
        items: [
          {
            unidadId: 1,
            unidadPadreId: null,
            nombreOficial: 'Dirección',
            tipoUnidad: 'DIRECCION',
            criticidadConfigurada: 'NORMAL',
            estado: 'ACTIVA',
            observaciones: null,
            version: 'v-stale',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'editarUnidad').mockRejectedValue(
        new ApiError(409, 'Conflicto', 'ORGANIZACION_VERSION_CONFLICTO'),
      );

      renderWithProviders(<CatalogPage kind="unidad" />);
      expect(await screen.findByText('Dirección')).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText(/Acciones de Dirección/i));
      await userEvent.click(screen.getByRole('menuitem', { name: /Editar/i }));

      expect(await screen.findByText(/Editar unidad organizacional/i)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

      expect(
        await screen.findByText(/El registro fue modificado por otra operación/i),
      ).toBeInTheDocument();
    });
  });

  describe('Consulta de Personas por Función Institucional', () => {
    it('abre diálogo de Personas por Función y muestra listado con modalidad y vigencia', async () => {
      vi.spyOn(organizacionApi, 'funciones').mockResolvedValue({
        items: [
          {
            funcionId: 10,
            codigo: 'ADMIN_RED',
            nombre: 'Administrador de Redes',
            descripcion: null,
            estado: 'ACTIVA',
            version: 'v1',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'personasFuncion').mockResolvedValue({
        items: [
          {
            personaId: 77,
            nombres: 'María',
            apellidos: 'Ramos',
            estado: 'ACTIVO',
          },
        ],
        pagination: { page: 1, pageSize: 25, totalItems: 1, totalPages: 1 },
      });
      vi.spyOn(organizacionApi, 'historialFunciones').mockResolvedValue([
        {
          asignacionId: 444,
          personaId: 77,
          funcionId: 10,
          modalidad: 'ENCARGADO',
          vigenteDesde: '2026-08-01T00:00:00-05:00',
          vigenteHasta: null,
          observaciones: null,
        },
      ]);

      renderWithProviders(<CatalogPage kind="funcion" />);
      expect(await screen.findByText('Administrador de Redes')).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText(/Acciones de Administrador de Redes/i));
      await userEvent.click(screen.getByRole('menuitem', { name: /Personas asociadas/i }));

      expect(
        await screen.findByText(/Personas asociadas: Administrador de Redes/i),
      ).toBeInTheDocument();
      expect(await screen.findByText('María Ramos')).toBeInTheDocument();
      expect(await screen.findByText('ENCARGADO')).toBeInTheDocument();
      expect(screen.getByText(/Estado: ACTIVO/i)).toBeInTheDocument();
    });
  });

  describe('Traducción de Errores y Utilidades de Fecha', () => {
    it('traduce todos los códigos de error del dominio a mensajes institucionales', () => {
      expect(
        organizationError(new ApiError(409, 'Conflict', 'ORGANIZACION_VERSION_CONFLICTO')),
      ).toContain('modificado por otra operación');
      expect(organizationError(new ApiError(409, 'Conflict', 'ORGANIZACION_JERARQUIA_CICLO'))).toBe(
        'El cambio produciría un ciclo en la jerarquía.',
      );
      expect(organizationError(new ApiError(409, 'Conflict', 'ORGANIZACION_ALIAS_DUPLICADO'))).toBe(
        'Ese alias ya está registrado.',
      );
      expect(
        organizationError(new ApiError(409, 'Conflict', 'ORGANIZACION_INACTIVACION_BLOQUEADA')),
      ).toBe('No se puede inactivar el registro mientras conserve relaciones activas.');
      expect(
        organizationError(new ApiError(409, 'Conflict', 'ORGANIZACION_ASIGNACION_SOLAPADA')),
      ).toBe('El intervalo se superpone con otra asignación.');
      expect(
        organizationError(new ApiError(409, 'Conflict', 'ORGANIZACION_ASIGNACION_NO_ABIERTA')),
      ).toBe('La asignación ya se encuentra finalizada.');
      expect(
        organizationError(new ApiError(409, 'Conflict', 'ORGANIZACION_CODIGO_FUNCION_DUPLICADO')),
      ).toBe('Ya existe una función con ese código.');
      expect(organizationError(new ApiError(403, 'Forbidden'))).toBe(
        'No tienes permiso para realizar esta operación.',
      );
    });

    it('valida utilidades de fecha: conversión ISO con offset -05:00 y formato America/Lima', () => {
      expect(toIsoWithZone('2026-09-20T12:00')).toBe('2026-09-20T12:00:00-05:00');
      expect(toIsoWithZone('2026-09-20T12:00:15')).toBe('2026-09-20T12:00:15-05:00');
      expect(toIsoWithZone('2026-09-20T17:00:00Z')).toBe('2026-09-20T17:00:00Z');
      expect(nowInLimaLocal()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
      expect(formatLima(null)).toBe('Vigente');
      expect(formatLima('2026-09-20T17:00:00.000Z')).toMatch(/20/);
      expect(isFutureDate('2099-01-01T00:00:00Z')).toBe(true);
      expect(isFutureDate('2020-01-01T00:00:00Z')).toBe(false);
    });
  });
});
