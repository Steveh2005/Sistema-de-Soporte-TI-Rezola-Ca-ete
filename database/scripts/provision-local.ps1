param()

$ErrorActionPreference = 'Stop'
$databaseName = 'REZOLA_SOPORTE_TI_DEV'
$migrationLogin = 'rezola_soporte_ti_dev_migrator'
$runtimeLogin = 'rezola_soporte_ti_dev_runtime'
$serverName = 'localhost'
$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$envPath = Join-Path $repositoryRoot '.env.local'

if (Test-Path Env:SQLCMDINI) {
    throw 'SQLCMDINI está definido; el aprovisionamiento se detiene.'
}
if (Test-Path -LiteralPath $envPath) {
    throw '.env.local ya existe; no se sobrescribirá.'
}

function New-StrongSecret {
    $bytes = [byte[]]::new(32)
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

function Open-AdminConnection([string]$Database) {
    $connectionString = "Server=$serverName;Database=$Database;Integrated Security=SSPI;Encrypt=False;TrustServerCertificate=True;Connect Timeout=5;Application Name=REZOLA_LOCAL_PROVISION"
    $connection = [System.Data.SqlClient.SqlConnection]::new($connectionString)
    $connection.Open()
    return $connection
}

function Invoke-Scalar([System.Data.SqlClient.SqlConnection]$Connection, [string]$Query) {
    $command = $Connection.CreateCommand()
    $command.CommandText = $Query
    return $command.ExecuteScalar()
}

$migrationPassword = New-StrongSecret
$runtimePassword = New-StrongSecret
$provisionStarted = $false
$master = Open-AdminConnection 'master'
try {
    $integratedOnly = [int](Invoke-Scalar $master "SELECT CAST(SERVERPROPERTY('IsIntegratedSecurityOnly') AS INT);")
    if ($integratedOnly -ne 0) { throw 'SQL Authentication no está habilitada.' }
    $collisionQuery = @"
SELECT
    CASE WHEN DB_ID(N'$databaseName') IS NULL THEN 0 ELSE 1 END
  + CASE WHEN SUSER_ID(N'$migrationLogin') IS NULL THEN 0 ELSE 1 END
  + CASE WHEN SUSER_ID(N'$runtimeLogin') IS NULL THEN 0 ELSE 1 END;
"@
    if ([int](Invoke-Scalar $master $collisionQuery) -ne 0) {
        throw 'Existe una colisión con la base o los logins locales; no se realizó ningún cambio.'
    }

    $provisionStarted = $true
    $command = $master.CreateCommand()
    $command.CommandText = @"
DECLARE @migration_password NVARCHAR(128) = @migrationPassword;
DECLARE @runtime_password NVARCHAR(128) = @runtimePassword;
DECLARE @sql NVARCHAR(MAX);
SET @sql = N'CREATE LOGIN [$migrationLogin] WITH PASSWORD = ' + QUOTENAME(@migration_password, '''') + N', CHECK_POLICY = ON, CHECK_EXPIRATION = OFF;';
EXEC(@sql);
SET @sql = N'CREATE LOGIN [$runtimeLogin] WITH PASSWORD = ' + QUOTENAME(@runtime_password, '''') + N', CHECK_POLICY = ON, CHECK_EXPIRATION = OFF;';
EXEC(@sql);
CREATE DATABASE [$databaseName];
"@
    $null = $command.Parameters.Add('@migrationPassword', [System.Data.SqlDbType]::NVarChar, 128)
    $null = $command.Parameters.Add('@runtimePassword', [System.Data.SqlDbType]::NVarChar, 128)
    $command.Parameters['@migrationPassword'].Value = $migrationPassword
    $command.Parameters['@runtimePassword'].Value = $runtimePassword
    $null = $command.ExecuteNonQuery()
}
catch {
    if ($provisionStarted) {
        $cleanup = $master.CreateCommand()
        $cleanup.CommandText = @"
IF DB_ID(N'$databaseName') IS NOT NULL
BEGIN
    ALTER DATABASE [$databaseName] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE [$databaseName];
END;
IF SUSER_ID(N'$migrationLogin') IS NOT NULL DROP LOGIN [$migrationLogin];
IF SUSER_ID(N'$runtimeLogin') IS NOT NULL DROP LOGIN [$runtimeLogin];
"@
        $null = $cleanup.ExecuteNonQuery()
    }
    throw
}
finally {
    $master.Dispose()
}

$database = Open-AdminConnection $databaseName
try {
    $command = $database.CreateCommand()
    $command.CommandText = @"
CREATE USER [$migrationLogin] FOR LOGIN [$migrationLogin];
ALTER ROLE db_ddladmin ADD MEMBER [$migrationLogin];
ALTER ROLE db_datareader ADD MEMBER [$migrationLogin];
ALTER ROLE db_datawriter ADD MEMBER [$migrationLogin];
GRANT CREATE SCHEMA TO [$migrationLogin];

CREATE USER [$runtimeLogin] FOR LOGIN [$runtimeLogin];
GRANT CONNECT TO [$runtimeLogin];
"@
    $null = $command.ExecuteNonQuery()
}
finally {
    $database.Dispose()
}

$content = @"
NODE_ENV=development
PORT=3000
APP_NAME=REZOLA_SOPORTE_TI
SQL_SERVER=localhost
SQL_PORT=1433
SQL_DATABASE=$databaseName
SQL_USER=$runtimeLogin
SQL_PASSWORD=$runtimePassword
SQL_ENCRYPT=true
SQL_TRUST_SERVER_CERTIFICATE=true
MIGRATION_SQL_SERVER=localhost
MIGRATION_SQL_PORT=1433
MIGRATION_SQL_DATABASE=$databaseName
MIGRATION_SQL_USER=$migrationLogin
MIGRATION_SQL_PASSWORD=$migrationPassword
MIGRATION_SQL_ENCRYPT=true
MIGRATION_SQL_TRUST_SERVER_CERTIFICATE=true
"@
[System.IO.File]::WriteAllText($envPath, $content, [System.Text.UTF8Encoding]::new($false))
& icacls.exe $envPath /inheritance:r /grant:r "${env:USERNAME}:(R,W)" | Out-Null

$migrationPassword = $null
$runtimePassword = $null
Write-Output 'PROVISIONED database=REZOLA_SOPORTE_TI_DEV identities=migration,runtime env=.env.local'
