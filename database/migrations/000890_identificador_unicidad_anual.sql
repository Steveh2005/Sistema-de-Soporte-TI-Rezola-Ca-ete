IF COL_LENGTH('inv.identificador_bien', 'periodo_anual') IS NULL
    EXEC(N'ALTER TABLE inv.identificador_bien ADD periodo_anual SMALLINT NULL');
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'ck_identificador_bien_periodo_anual')
    EXEC(N'ALTER TABLE inv.identificador_bien ADD CONSTRAINT ck_identificador_bien_periodo_anual CHECK (periodo_anual IS NULL OR periodo_anual BETWEEN 2000 AND 9999)');
GO

CREATE UNIQUE INDEX ux_identificador_bien_tipo_periodo_valor
    ON inv.identificador_bien(tipo_identificador_bien_id, periodo_anual, valor)
    WHERE periodo_anual IS NOT NULL;
GO
