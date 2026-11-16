IF NOT EXISTS (SELECT 1 FROM sop.clasificacion_incidencia WHERE codigo = 'GENERAL')
BEGIN
    INSERT sop.clasificacion_incidencia (codigo, nombre, descripcion, estado)
    VALUES ('GENERAL', 'Soporte general', 'Problemas reportados por el personal del hospital.', 'ACTIVO');
END;

IF NOT EXISTS (SELECT 1 FROM cfg.politica_prioridad_incidencia WHERE codigo_version = 'DEMO-1')
BEGIN
    INSERT cfg.politica_prioridad_incidencia
      (codigo_version, nombre, descripcion, observaciones)
    VALUES ('DEMO-1', 'Política inicial de soporte', 'Política mínima para pruebas del registro de solicitudes.', 'Datos de demostración');
END;

DECLARE @politicaId INT = (SELECT politica_prioridad_incidencia_id FROM cfg.politica_prioridad_incidencia WHERE codigo_version = 'DEMO-1');

INSERT cfg.regla_politica_prioridad (politica_prioridad_incidencia_id, criticidad, impacto, severidad, prioridad_resultante)
SELECT @politicaId, c.criticidad, i.impacto, s.severidad,
       CASE WHEN c.criticidad = 'CRITICA' OR i.impacto = 'ALTO' OR s.severidad = 'ALTA' THEN 'ALTA'
            WHEN c.criticidad = 'ALTA' OR i.impacto = 'MEDIO' OR s.severidad = 'MEDIA' THEN 'MEDIA'
            ELSE 'BAJA' END
FROM (VALUES ('NORMAL'), ('ALTA'), ('CRITICA')) c(criticidad)
CROSS JOIN (VALUES ('BAJO'), ('MEDIO'), ('ALTO')) i(impacto)
CROSS JOIN (VALUES ('BAJA'), ('MEDIA'), ('ALTA')) s(severidad)
WHERE NOT EXISTS (
  SELECT 1 FROM cfg.regla_politica_prioridad r
  WHERE r.politica_prioridad_incidencia_id = @politicaId
    AND r.criticidad = c.criticidad AND r.impacto = i.impacto AND r.severidad = s.severidad
);

IF NOT EXISTS (SELECT 1 FROM cfg.politica_prioridad_incidencia WHERE estado = 'ACTIVA' AND vigente_hasta IS NULL)
BEGIN
    UPDATE cfg.politica_prioridad_incidencia
    SET estado = 'ACTIVA', vigente_desde = SYSUTCDATETIME(), vigente_hasta = NULL
    WHERE politica_prioridad_incidencia_id = @politicaId;
END;
