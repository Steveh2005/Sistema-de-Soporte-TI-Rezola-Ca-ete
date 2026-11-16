-- v1.1: contenido de la plantilla editable; NULL conserva pedidos externos existentes.
ALTER TABLE sop.ficha_pedido ADD contenido_pedido NVARCHAR(MAX) NULL;
