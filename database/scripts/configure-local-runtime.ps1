param()

$ErrorActionPreference = 'Stop'
$connectionString = 'Server=localhost;Database=REZOLA_SOPORTE_TI_DEV;Integrated Security=SSPI;Encrypt=False;TrustServerCertificate=True;Connect Timeout=5;Application Name=REZOLA_RUNTIME_GRANTS'
$connection = [System.Data.SqlClient.SqlConnection]::new($connectionString)
try {
    $connection.Open()
    $command = $connection.CreateCommand()
    $command.CommandText = @"
GRANT SELECT, INSERT, UPDATE ON SCHEMA::org TO [rezola_soporte_ti_dev_runtime];
GRANT SELECT, INSERT, UPDATE ON SCHEMA::seg TO [rezola_soporte_ti_dev_runtime];
GRANT INSERT ON SCHEMA::aud TO [rezola_soporte_ti_dev_runtime];
DENY UPDATE, DELETE ON SCHEMA::aud TO [rezola_soporte_ti_dev_runtime];
"@
    $null = $command.ExecuteNonQuery()
    Write-Output 'RUNTIME_GRANTS=PASS audit_insert_only=true ddl=false'
}
finally {
    $connection.Dispose()
}
