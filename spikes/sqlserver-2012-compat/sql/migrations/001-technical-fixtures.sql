CREATE TABLE spike_compat.technical_parent
(
    parent_id INT IDENTITY(1,1) NOT NULL,
    technical_code VARCHAR(40) NOT NULL,
    CONSTRAINT pk_spike_compat_technical_parent PRIMARY KEY (parent_id),
    CONSTRAINT uq_spike_compat_technical_parent_code UNIQUE (technical_code),
    CONSTRAINT uq_spike_compat_technical_parent_pair UNIQUE (parent_id, technical_code)
);

CREATE TABLE spike_compat.technical_record
(
    record_id INT IDENTITY(1,1) NOT NULL,
    parent_id INT NOT NULL,
    parent_code VARCHAR(40) NOT NULL,
    civil_date DATE NOT NULL,
    utc_instant_seconds DATETIME2(0) NOT NULL,
    utc_instant_millis DATETIME2(3) NOT NULL,
    address_bytes BINARY(16) NOT NULL,
    unicode_payload NVARCHAR(MAX) NOT NULL,
    technical_status VARCHAR(10) NOT NULL,
    valid_until DATETIME2(0) NULL,
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_spike_compat_technical_record PRIMARY KEY (record_id),
    CONSTRAINT ck_spike_compat_technical_record_status
        CHECK (technical_status IN ('READY', 'CLOSED'))
);

ALTER TABLE spike_compat.technical_record
ADD CONSTRAINT fk_spike_compat_record_parent_pair
    FOREIGN KEY (parent_id, parent_code)
    REFERENCES spike_compat.technical_parent (parent_id, technical_code);

CREATE UNIQUE INDEX ux_spike_compat_one_open_record
ON spike_compat.technical_record (parent_id)
WHERE valid_until IS NULL;

CREATE TABLE spike_compat.technical_resource
(
    resource_id INT IDENTITY(1,1) NOT NULL,
    quantity_available INT NOT NULL,
    next_sequence INT NOT NULL
        CONSTRAINT df_spike_compat_resource_sequence DEFAULT (1),
    row_version ROWVERSION NOT NULL,
    CONSTRAINT pk_spike_compat_technical_resource PRIMARY KEY (resource_id),
    CONSTRAINT ck_spike_compat_resource_quantity CHECK (quantity_available >= 0),
    CONSTRAINT ck_spike_compat_resource_sequence CHECK (next_sequence > 0)
);

