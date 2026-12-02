import { gzipSync } from 'node:zlib'

/** Prefix bootstrap variables so payload scripts cannot shadow them. */
export function selfExtractingPowerShellScript(script: string): string {
  const payload = gzipSync(Buffer.from(script, 'utf-8'), { level: 9 }).toString('base64')
  return [
    `$VshuScriptBytes = [Convert]::FromBase64String('${payload}')`,
    '$VshuScriptMemory = New-Object System.IO.MemoryStream -ArgumentList (,$VshuScriptBytes)',
    '$VshuScriptGzip = New-Object System.IO.Compression.GZipStream -ArgumentList $VshuScriptMemory, ([System.IO.Compression.CompressionMode]::Decompress)',
    '$VshuScriptReader = New-Object System.IO.StreamReader -ArgumentList $VshuScriptGzip, ([System.Text.Encoding]::UTF8)',
    '$VshuScriptText = $VshuScriptReader.ReadToEnd()',
    '$VshuScriptReader.Dispose()',
    'Invoke-Expression $VshuScriptText'
  ].join('\n')
}
