IF SCHEMA_ID(N'red') IS NULL EXEC(N'CREATE SCHEMA red');
GO

CREATE TABLE red.vlan
(
    vlan_id INT IDENTITY(1,1) NOT NULL,
    tag SMALLINT NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_red_vlan PRIMARY KEY (vlan_id),
    CONSTRAINT uq_red_vlan_tag UNIQUE (tag),
    CONSTRAINT ck_red_vlan_tag CHECK (tag BETWEEN 1 AND 4094),
    CONSTRAINT ck_red_vlan_estado CHECK (estado IN ('ACTIVA','INACTIVA'))
);
GO

CREATE TABLE red.subred_ip
(
    subred_ip_id INT IDENTITY(1,1) NOT NULL,
    vlan_id INT NOT NULL,
    familia VARCHAR(4) NOT NULL,
    direccion_red BINARY(16) NOT NULL,
    prefijo TINYINT NOT NULL,
    gateway BINARY(16) NULL,
    descripcion NVARCHAR(1000) NULL,
    estado VARCHAR(10) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_red_subred_ip PRIMARY KEY (subred_ip_id),
    CONSTRAINT fk_red_subred_ip_vlan FOREIGN KEY (vlan_id) REFERENCES red.vlan(vlan_id),
    CONSTRAINT uq_red_subred_ip UNIQUE (familia, direccion_red, prefijo),
    CONSTRAINT ck_red_subred_ip_familia CHECK (familia IN ('IPV4','IPV6')),
    CONSTRAINT ck_red_subred_ip_prefijo CHECK ((familia='IPV4' AND prefijo BETWEEN 0 AND 32) OR (familia='IPV6' AND prefijo BETWEEN 0 AND 128)),
    CONSTRAINT ck_red_subred_ip_estado CHECK (estado IN ('ACTIVA','INACTIVA'))
);
GO

CREATE TABLE red.pool_direccion_ip
(
    pool_direccion_ip_id INT IDENTITY(1,1) NOT NULL,
    subred_ip_id INT NOT NULL,
    nombre NVARCHAR(150) NOT NULL,
    direccion_inicio BINARY(16) NOT NULL,
    direccion_fin BINARY(16) NOT NULL,
    proposito NVARCHAR(500) NULL,
    estado VARCHAR(10) NOT NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_red_pool_direccion_ip PRIMARY KEY (pool_direccion_ip_id),
    CONSTRAINT fk_red_pool_direccion_ip_subred FOREIGN KEY (subred_ip_id) REFERENCES red.subred_ip(subred_ip_id),
    CONSTRAINT uq_red_pool_direccion_ip_nombre UNIQUE (subred_ip_id,nombre),
    CONSTRAINT ck_red_pool_direccion_ip_rango CHECK (direccion_inicio <= direccion_fin),
    CONSTRAINT ck_red_pool_direccion_ip_estado CHECK (estado IN ('ACTIVO','INACTIVO'))
);
GO

CREATE TABLE red.direccion_ip
(
    direccion_ip_id INT IDENTITY(1,1) NOT NULL,
    subred_ip_id INT NOT NULL,
    pool_direccion_ip_id INT NULL,
    direccion BINARY(16) NOT NULL,
    proposito NVARCHAR(500) NULL,
    es_asignable_bien BIT NOT NULL CONSTRAINT df_red_direccion_ip_asignable DEFAULT (1),
    estado_administrativo VARCHAR(15) NOT NULL,
    motivo NVARCHAR(1000) NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_red_direccion_ip PRIMARY KEY (direccion_ip_id),
    CONSTRAINT fk_red_direccion_ip_subred FOREIGN KEY (subred_ip_id) REFERENCES red.subred_ip(subred_ip_id),
    CONSTRAINT fk_red_direccion_ip_pool FOREIGN KEY (pool_direccion_ip_id) REFERENCES red.pool_direccion_ip(pool_direccion_ip_id),
    CONSTRAINT uq_red_direccion_ip UNIQUE (subred_ip_id,direccion),
    CONSTRAINT ck_red_direccion_ip_estado CHECK (estado_administrativo IN ('HABILITADA','FUERA_DE_USO')),
    CONSTRAINT ck_red_direccion_ip_motivo CHECK (estado_administrativo='HABILITADA' OR motivo IS NOT NULL)
);
GO

CREATE TABLE red.interfaz_red_bien
(
    interfaz_red_bien_id INT IDENTITY(1,1) NOT NULL,
    bien_tecnologico_id INT NOT NULL,
    tipo VARCHAR(10) NOT NULL,
    nombre_referencia NVARCHAR(150) NOT NULL,
    mac_normalizada BINARY(6) NULL,
    mac_legacy_ref NVARCHAR(100) NULL,
    vigente_desde DATETIME2(0) NOT NULL,
    vigente_hasta DATETIME2(0) NULL,
    motivo_fin NVARCHAR(1000) NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_red_interfaz_red_bien PRIMARY KEY (interfaz_red_bien_id),
    CONSTRAINT fk_red_interfaz_red_bien_bien FOREIGN KEY (bien_tecnologico_id) REFERENCES inv.bien_tecnologico(bien_tecnologico_id),
    CONSTRAINT ck_red_interfaz_red_bien_tipo CHECK (tipo IN ('ETHERNET','WIFI','OTRA')),
    CONSTRAINT ck_red_interfaz_red_bien_vigencia CHECK (vigente_hasta IS NULL OR vigente_hasta > vigente_desde),
    CONSTRAINT ck_red_interfaz_red_bien_fin CHECK ((vigente_hasta IS NULL AND motivo_fin IS NULL) OR (vigente_hasta IS NOT NULL AND motivo_fin IS NOT NULL))
);
CREATE INDEX ix_red_interfaz_red_bien_mac ON red.interfaz_red_bien(mac_normalizada) WHERE mac_normalizada IS NOT NULL;
GO

CREATE TABLE red.asignacion_red
(
    asignacion_red_id INT IDENTITY(1,1) NOT NULL,
    interfaz_red_bien_id INT NOT NULL,
    tipo VARCHAR(15) NOT NULL,
    direccion_ip_id INT NULL,
    pool_direccion_ip_id INT NULL,
    subred_ip_id INT NULL,
    vigente_desde DATETIME2(0) NOT NULL,
    vigente_hasta DATETIME2(0) NULL,
    motivo_fin NVARCHAR(1000) NULL,
    observaciones NVARCHAR(1000) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_red_asignacion_red PRIMARY KEY (asignacion_red_id),
    CONSTRAINT fk_red_asignacion_red_interfaz FOREIGN KEY (interfaz_red_bien_id) REFERENCES red.interfaz_red_bien(interfaz_red_bien_id),
    CONSTRAINT fk_red_asignacion_red_direccion FOREIGN KEY (direccion_ip_id) REFERENCES red.direccion_ip(direccion_ip_id),
    CONSTRAINT fk_red_asignacion_red_pool FOREIGN KEY (pool_direccion_ip_id) REFERENCES red.pool_direccion_ip(pool_direccion_ip_id),
    CONSTRAINT fk_red_asignacion_red_subred FOREIGN KEY (subred_ip_id) REFERENCES red.subred_ip(subred_ip_id),
    CONSTRAINT ck_red_asignacion_red_tipo CHECK (tipo IN ('ESTATICA','DHCP','RESERVA_DHCP')),
    CONSTRAINT ck_red_asignacion_red_vigencia CHECK (vigente_hasta IS NULL OR vigente_hasta > vigente_desde),
    CONSTRAINT ck_red_asignacion_red_fin CHECK ((vigente_hasta IS NULL AND motivo_fin IS NULL) OR (vigente_hasta IS NOT NULL AND motivo_fin IS NOT NULL)),
    CONSTRAINT ck_red_asignacion_red_referencia CHECK
    ((tipo='ESTATICA' AND direccion_ip_id IS NOT NULL AND pool_direccion_ip_id IS NULL AND subred_ip_id IS NULL) OR
     (tipo='RESERVA_DHCP' AND direccion_ip_id IS NOT NULL AND pool_direccion_ip_id IS NULL AND subred_ip_id IS NULL) OR
     (tipo='DHCP' AND direccion_ip_id IS NULL AND ((pool_direccion_ip_id IS NOT NULL AND subred_ip_id IS NULL) OR (pool_direccion_ip_id IS NULL AND subred_ip_id IS NOT NULL))))
);
CREATE UNIQUE INDEX ux_red_asignacion_red_direccion_activa ON red.asignacion_red(direccion_ip_id) WHERE direccion_ip_id IS NOT NULL AND vigente_hasta IS NULL;
CREATE UNIQUE INDEX ux_red_asignacion_red_dhcp_pool_activa ON red.asignacion_red(interfaz_red_bien_id,pool_direccion_ip_id) WHERE tipo='DHCP' AND pool_direccion_ip_id IS NOT NULL AND vigente_hasta IS NULL;
CREATE UNIQUE INDEX ux_red_asignacion_red_dhcp_subred_activa ON red.asignacion_red(interfaz_red_bien_id,subred_ip_id) WHERE tipo='DHCP' AND subred_ip_id IS NOT NULL AND vigente_hasta IS NULL;
GO
