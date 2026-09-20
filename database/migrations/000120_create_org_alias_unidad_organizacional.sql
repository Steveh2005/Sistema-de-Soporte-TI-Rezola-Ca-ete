CREATE TABLE org.alias_unidad_organizacional
(
    alias_unidad_organizacional_id INT IDENTITY(1,1) NOT NULL,
    unidad_organizacional_id INT NOT NULL,
    alias NVARCHAR(200) NOT NULL,
    CONSTRAINT pk_alias_unidad_organizacional PRIMARY KEY (alias_unidad_organizacional_id),
    CONSTRAINT fk_alias_unidad_organizacional_unidad FOREIGN KEY (unidad_organizacional_id)
        REFERENCES org.unidad_organizacional(unidad_organizacional_id),
    CONSTRAINT uq_alias_unidad_organizacional_unidad_alias
        UNIQUE (unidad_organizacional_id, alias),
    CONSTRAINT ck_alias_unidad_organizacional_alias_no_vacio CHECK
        (LEN(LTRIM(RTRIM(alias))) > 0)
);
GO

CREATE INDEX ix_alias_unidad_organizacional_alias
    ON org.alias_unidad_organizacional(alias);
