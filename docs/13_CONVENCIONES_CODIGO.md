# Convenciones de Código, Git y Repositorio

## Monorepo

```text
REZOLA_SOPORTE_TI/
├── apps/
│   ├── backend/
│   └── frontend/
├── database/
├── docs/
├── scripts/
├── infrastructure/
├── README.md
└── CODEX.md
```

npm workspaces. `package-lock.json` versionado.

## Backend

```text
modules/<modulo>/
├── presentation/
├── application/
├── domain/
└── infrastructure/
```

Casos de uso explícitos, no mega-servicios CRUD.

## Naming

- conceptos del dominio: español;
- patrones/sufijos técnicos: convencionales en inglés;
- símbolos: PascalCase/camelCase;
- archivos: `kebab-case`;
- SQL: `snake_case`;
- JSON API: `camelCase`.

Ejemplos:

- `bien-tecnologico.orm-entity.ts`
- `CrearBienUseCase`
- `MantenimientosController`

## TypeScript

- `strict: true`.
- `unknown` preferido sobre `any`.
- aliases de imports controlados.
- módulos no importan internals arbitrarios de otros.
- comentarios explican “por qué”.

## Formato

- ESLint: calidad.
- Prettier: formato.
- `.editorconfig`: UTF-8, LF, final newline.

## Migrations

Fuente canónica: `database/migrations/*.sql`.

Reglas:

- deterministas;
- versionadas;
- migration aplicada no se edita;
- corrección = nueva migration;
- no auto-migrations en startup;
- `synchronize: false`.

## Seeds

Separar seeds esenciales y datos demo. Demo bloqueado en producción.

## Git

Rama estable: `main`.

Ramas cortas:

- `feat/...`
- `fix/...`
- `docs/...`
- `chore/...`

PR → CI → revisión → squash merge.

Commits semánticos: feat, fix, docs, test, refactor, chore, build, ci.

## Secretos

No versionar `.env` real, passwords, certificados privados, PDFs reales, backups, logs o tokens.

`.env.example` solo nombres de variables.

## CI

1. `npm ci`
2. lint
3. typecheck
4. unit tests
5. frontend tests
6. build backend
7. build frontend
8. OpenAPI generate/validate
9. integration tests SQL Server
10. package release

## Definition of Done

Una feature relevante incluye código, validaciones, integridad, tests, OpenAPI, migration si aplica, auditoría si aplica y documentación afectada.

## Dependencias

Versiones de producción pinneadas tras spike. No desplegar `latest`. Actualizaciones mayores requieren CI y compatibilidad con SQL Server 2012/Windows Server 2019.
