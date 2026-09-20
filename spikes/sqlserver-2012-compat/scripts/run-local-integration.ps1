param()

$ErrorActionPreference = 'Stop'
$spikeRoot = Split-Path -Parent $PSScriptRoot
$repositoryRoot = (Resolve-Path (Join-Path $spikeRoot '..\..')).Path
$databaseName = 'REZOLA_SPIKE_SQL2012_COMPAT_DISPOSABLE'
$loginName = 'rezola_spike_sql2012_compat_login'
$serverName = 'localhost'
$setupScript = Join-Path $spikeRoot 'sql\admin\010-provision-local-spike.sql'
$cleanupScript = Join-Path $spikeRoot 'sql\admin\090-cleanup-local-spike.sql'
$secretPointer = [IntPtr]::Zero
$plainSecret = $null
$provisionAttempted = $false
$cleanupSucceeded = $false

function Invoke-AdminScalarQuery {
    param([Parameter(Mandatory)][string]$Query)

    $connectionString = "Server=$serverName;Database=master;Integrated Security=SSPI;Encrypt=False;TrustServerCertificate=True;Connect Timeout=5;Application Name=REZOLA_SPIKE_ADMIN_GATE"
    $connection = [System.Data.SqlClient.SqlConnection]::new($connectionString)
    try {
        $connection.Open()
        $command = $connection.CreateCommand()
        $command.CommandText = $Query
        return $command.ExecuteScalar()
    }
    finally {
        if ($connection.State -ne 'Closed') { $connection.Close() }
        $connection.Dispose()
    }
}

function Invoke-SqlCmdScript {
    param([Parameter(Mandatory)][string]$Path)

    & sqlcmd -S $serverName -E -b -No -i $Path
    if ($LASTEXITCODE -ne 0) {
        throw "sqlcmd falló para $Path con código $LASTEXITCODE."
    }
}

function New-TemporarySpikePassword {
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%_+-='
    $bytes = [byte[]]::new(44)
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
    }
    finally {
        $rng.Dispose()
    }

    $builder = [System.Text.StringBuilder]::new('Aa9!')
    foreach ($byte in $bytes) {
        [void]$builder.Append($alphabet[$byte % $alphabet.Length])
    }
    return $builder.ToString()
}

try {
    if (Test-Path Env:SQLCMDINI) {
        throw 'STOP: SQLCMDINI está definido; no se ejecutará el aprovisionamiento.'
    }

    $authMode = [int](Invoke-AdminScalarQuery -Query "SELECT CAST(SERVERPROPERTY('IsIntegratedSecurityOnly') AS INT);")
    Write-Output "GATE IsIntegratedSecurityOnly=$authMode"
    if ($authMode -ne 0) {
        throw 'STOP: SQL Authentication no está habilitada.'
    }

    $plainSecret = New-TemporarySpikePassword
    $secureSecret = ConvertTo-SecureString -String $plainSecret -AsPlainText -Force
    $secretPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureSecret)
    $env:SPIKE_LOGIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPointer)
    $env:SPIKE_SQL_PASSWORD = $env:SPIKE_LOGIN_PASSWORD

    $provisionAttempted = $true
    Invoke-SqlCmdScript -Path $setupScript
    Write-Output 'PROVISION PASS'

    $env:SPIKE_SQL_SERVER = $serverName
    $env:SPIKE_SQL_PORT = '1433'
    $env:SPIKE_SQL_DATABASE = $databaseName
    $env:SPIKE_SQL_USER = $loginName
    $env:SPIKE_SQL_ENCRYPT = 'true'
    $env:SPIKE_SQL_TRUST_SERVER_CERTIFICATE = 'false'
    $env:SPIKE_SQL_CONNECTION_TIMEOUT_MS = '5000'
    $env:SPIKE_SQL_REQUEST_TIMEOUT_MS = '15000'
    $env:SPIKE_SQL_INTEGRATION = 'true'
    $env:SPIKE_SQL_ALLOW_DDL = 'true'

    Push-Location $repositoryRoot
    try {
        $previousErrorAction = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        $probeLines = & npm.cmd run probe --workspace=@rezola-spikes/sqlserver-2012-compat 2>&1
        $probeExit = $LASTEXITCODE
        $ErrorActionPreference = $previousErrorAction
        $probeOutput = $probeLines | Out-String
        Write-Output $probeOutput

        if ($probeExit -ne 0) {
            if ($probeOutput -match '(?i)certificate|certificado|self[- ]signed|unable to verify|CERT_') {
                Write-Output 'TLS STRICT FAIL_CERTIFICATE; retrying loopback with trustServerCertificate=true.'
                $env:SPIKE_SQL_TRUST_SERVER_CERTIFICATE = 'true'
                & npm.cmd run probe --workspace=@rezola-spikes/sqlserver-2012-compat
                if ($LASTEXITCODE -ne 0) {
                    throw 'El probe falló también con trustServerCertificate=true.'
                }
                Write-Output 'TLS RESULT PASS_LOCAL_TLS_TRUST'
            }
            else {
                throw 'El probe falló por una causa distinta de validación de certificado.'
            }
        }
        else {
            Write-Output 'TLS RESULT PASS_LOCAL_TLS_STRICT'
        }

        & npm.cmd run test:integration --workspace=@rezola-spikes/sqlserver-2012-compat
        if ($LASTEXITCODE -ne 0) {
            throw 'La suite SQL de integración falló.'
        }
    }
    finally {
        Pop-Location
    }
}
finally {
    if ($provisionAttempted) {
        try {
            Invoke-SqlCmdScript -Path $cleanupScript
            $databaseStillExists = [int](Invoke-AdminScalarQuery -Query "SELECT CASE WHEN DB_ID(N'$databaseName') IS NULL THEN 0 ELSE 1 END;")
            $loginStillExists = [int](Invoke-AdminScalarQuery -Query "SELECT CASE WHEN SUSER_ID(N'$loginName') IS NULL THEN 0 ELSE 1 END;")
            if ($databaseStillExists -ne 0 -or $loginStillExists -ne 0) {
                throw 'El cleanup no eliminó completamente la base o el login.'
            }
            $cleanupSucceeded = $true
            Write-Output 'CLEANUP PASS: database and login absent.'
        }
        catch {
            Write-Error "CLEANUP FAIL: $($_.Exception.Message)"
        }
    }

    foreach ($name in @(
        'SPIKE_LOGIN_PASSWORD',
        'SPIKE_SQL_PASSWORD',
        'SPIKE_SQL_SERVER',
        'SPIKE_SQL_PORT',
        'SPIKE_SQL_DATABASE',
        'SPIKE_SQL_USER',
        'SPIKE_SQL_ENCRYPT',
        'SPIKE_SQL_TRUST_SERVER_CERTIFICATE',
        'SPIKE_SQL_CONNECTION_TIMEOUT_MS',
        'SPIKE_SQL_REQUEST_TIMEOUT_MS',
        'SPIKE_SQL_INTEGRATION',
        'SPIKE_SQL_ALLOW_DDL'
    )) {
        Remove-Item "Env:$name" -ErrorAction SilentlyContinue
    }

    if ($secretPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPointer)
    }
    $plainSecret = $null
    $secureSecret = $null

    if ($provisionAttempted -and -not $cleanupSucceeded) {
        throw 'La integración terminó sin cleanup confirmado.'
    }
}
