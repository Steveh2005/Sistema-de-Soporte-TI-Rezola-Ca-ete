CREATE TABLE seg.rol_permiso
(
    rol_sistema_id INT NOT NULL,
    permiso_id INT NOT NULL,
    CONSTRAINT pk_rol_permiso PRIMARY KEY (rol_sistema_id, permiso_id),
    CONSTRAINT fk_rol_permiso_rol FOREIGN KEY (rol_sistema_id)
        REFERENCES seg.rol_sistema(rol_sistema_id),
    CONSTRAINT fk_rol_permiso_permiso FOREIGN KEY (permiso_id)
        REFERENCES seg.permiso(permiso_id)
);
