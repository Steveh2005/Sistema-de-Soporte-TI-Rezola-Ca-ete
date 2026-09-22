CREATE TABLE inv.tipo_elemento_caracteristica
(
    tipo_elemento_tecnologico_id INT NOT NULL,
    caracteristica_tecnica_id INT NOT NULL,
    es_obligatoria BIT NOT NULL
        CONSTRAINT df_tipo_elemento_caracteristica_es_obligatoria DEFAULT (0),
    participa_diferenciacion_componente BIT NOT NULL
        CONSTRAINT df_tipo_elemento_caracteristica_participa_diferenciacion DEFAULT (0),
    orden SMALLINT NOT NULL
        CONSTRAINT df_tipo_elemento_caracteristica_orden DEFAULT (1),
    estado VARCHAR(10) NOT NULL
        CONSTRAINT df_tipo_elemento_caracteristica_estado DEFAULT ('ACTIVO'),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_tipo_elemento_caracteristica PRIMARY KEY
        (tipo_elemento_tecnologico_id, caracteristica_tecnica_id),
    CONSTRAINT fk_tipo_elemento_caracteristica_tipo FOREIGN KEY (tipo_elemento_tecnologico_id)
        REFERENCES inv.tipo_elemento_tecnologico(tipo_elemento_tecnologico_id),
    CONSTRAINT fk_tipo_elemento_caracteristica_caracteristica FOREIGN KEY (caracteristica_tecnica_id)
        REFERENCES inv.caracteristica_tecnica(caracteristica_tecnica_id),
    CONSTRAINT ck_tipo_elemento_caracteristica_orden CHECK (orden >= 1),
    CONSTRAINT ck_tipo_elemento_caracteristica_estado CHECK (estado IN ('ACTIVO', 'INACTIVO'))
);
GO

CREATE INDEX ix_tipo_elemento_caracteristica_tipo_estado_orden
    ON inv.tipo_elemento_caracteristica(tipo_elemento_tecnologico_id, estado, orden);
