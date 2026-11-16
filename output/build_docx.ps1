Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$source = Join-Path $PSScriptRoot 'Informe_Tecnico_Sistema_Rezola.md'
$target = Join-Path $PSScriptRoot 'Informe_Tecnico_Sistema_Rezola.docx'
$temp = Join-Path $env:TEMP ('rezola-docx-' + [Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $temp | Out-Null
New-Item -ItemType Directory -Path (Join-Path $temp '_rels') | Out-Null
New-Item -ItemType Directory -Path (Join-Path $temp 'word') | Out-Null
function EscapeXml([string]$value) { [System.Security.SecurityElement]::Escape($value) }
function Paragraph([string]$text,[int]$size=22,[bool]$bold=$false,[bool]$code=$false) {
  $escaped = EscapeXml $text
  $b = if($bold){'<w:b/>'}else{''}
  $font = if($code){'<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>'}else{''}
  "<w:p><w:pPr><w:spacing w:after=`"120`"/></w:pPr><w:r><w:rPr>$b$font<w:sz w:val=`"$size`"/><w:szCs w:val=`"$size`"/></w:rPr><w:t xml:space=`"preserve`">$escaped</w:t></w:r></w:p>"
}
$body = New-Object System.Collections.Generic.List[string]
$inCode = $false
foreach($line in Get-Content -LiteralPath $source -Encoding UTF8) {
  if($line -eq '```' -or $line -match '^```') { $inCode = -not $inCode; continue }
  if($inCode) { $body.Add((Paragraph $line 16 $false $true)); continue }
  if($line -match '^# (.+)') { $body.Add((Paragraph $Matches[1] 34 $true)); continue }
  if($line -match '^## (.+)') { $body.Add((Paragraph $Matches[1] 28 $true)); continue }
  if($line -match '^### (.+)') { $body.Add((Paragraph $Matches[1] 24 $true)); continue }
  if($line -match '^\|') {
    if($line -notmatch '^\|[-| ]+\|$') { $body.Add((Paragraph (($line.Trim('|') -replace '\|', '   |   ')) 18 $false)); }
    continue
  }
  if($line -match '^\d+\. \*\*(.+?)\*\* (.+)$') { $body.Add((Paragraph ($Matches[1] + ': ' + $Matches[2]) 20 $true)); continue }
  if([string]::IsNullOrWhiteSpace($line)) { continue }
  $plain = $line -replace '\*\*','' -replace '`',''
  $body.Add((Paragraph $plain 20 $false))
}
$document = @"
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
$($body -join "`n")
<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000"/></w:sectPr>
</w:body></w:document>
"@
$contentTypes = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>
'@
$rootRels = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>
'@
Set-Content -LiteralPath (Join-Path $temp '[Content_Types].xml') -Value $contentTypes -Encoding UTF8
Set-Content -LiteralPath (Join-Path $temp '_rels\.rels') -Value $rootRels -Encoding UTF8
Set-Content -LiteralPath (Join-Path $temp 'word\document.xml') -Value $document -Encoding UTF8
if(Test-Path -LiteralPath $target){ Remove-Item -LiteralPath $target -Force }
$archive = [System.IO.Compression.ZipFile]::Open($target,[System.IO.Compression.ZipArchiveMode]::Create)
foreach($item in @(@{Name='[Content_Types].xml';Path=(Join-Path $temp '[Content_Types].xml')},@{Name='_rels/.rels';Path=(Join-Path $temp '_rels\.rels')},@{Name='word/document.xml';Path=(Join-Path $temp 'word\document.xml')})) {
  $entry=$archive.CreateEntry($item.Name)
  $in=[System.IO.File]::OpenRead($item.Path); $out=$entry.Open(); $in.CopyTo($out); $out.Dispose(); $in.Dispose()
}
$archive.Dispose()
Remove-Item -LiteralPath $temp -Recurse -Force
Write-Output $target
