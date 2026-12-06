param([Parameter(Mandatory=$true)][string]$Csv)
$ErrorActionPreference = 'Stop'
$prioritarios = @('RAEE', 'PILAS', 'MEDICAMENTOS', 'ACEITE')
$fueraDeRegion = @('Puerto Escondido', 'San Juan Bautista Tuxtepec', 'Santa Cruz Huatulco')
$centros = @(Import-Csv -LiteralPath $Csv -Encoding UTF8 | ForEach-Object {
  $categorias = @($_.categorias -split '\|' | Where-Object { $_ -in $prioritarios })
  if ($categorias.Count -gt 0 -and $_.municipio -notin $fueraDeRegion) {
    [ordered]@{
      id = $_.id
      nombre = $_.nombre
      direccion = $_.direccion.Trim()
      municipio = $_.municipio
      categorias = $categorias
      residuos_aceptados = $_.residuos_aceptados
      horario = $_.horario
      telefono = $_.telefono
      notas = $_.notas
      fuente = $_.fuente
      anio_dato = $_.anio_dato
    }
  }
})
if ($centros.Count -eq 0) { throw 'No se encontraron centros de las categorías del proyecto.' }
$json = ConvertTo-Json -InputObject $centros -Depth 5
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'centros.json'), $json, [Text.UTF8Encoding]::new($false))
Write-Output "$($centros.Count) centros importados."
