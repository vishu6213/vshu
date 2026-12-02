#!/usr/bin/env node
// Compile a standalone Bun `vshud` binary backed by Rust `vshu-terminal-host` and `vshu-sidecar`
// so remote hosts need zero Node.js runtime or N-API (`node-pty` / `@parcel/watcher`) compatibility.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { build } from 'esbuild'
import {
  buildVshudCli,
  VSHUD_BUNDLE_PLUGINS,
  VSHUD_CHILD_ENTRY_POINTS,
  VSHUD_COMMONJS_MODULE_OPTIONS,
  VSHUD_ENTRY_POINT,
  VSHUD_EXTERNAL_MODULES,
  VSHUD_SERVER_BUILD_TARGET,
  vshudChildOutputFilename
} from './vshud-entry-build.mjs'
import {
  VSHUD_CLI_ENTRY_FILENAME,
  VSHUD_CLI_PACKAGE_FILENAME,
  VSHUD_COMPUTER_USE_RUNTIME_ARTIFACTS,
  VSHUD_EMOJI_SHORTCODE_DATASET,
  VSHUD_MOBILE_WEB_MANIFEST,
  VSHUD_SERVER_TARGET_FILENAME,
  VSHUD_VERSION,
  VSHUD_VERSION_FILENAME,
  VSHUD_WINDOWS_CLI_LAUNCHER_FILENAME,
  vshudRipgrepArtifact
} from '../../../../src/shared/remote-runtime/vshud-distribution/vshud-artifacts.ts'
import { computeVshudFullVersion } from './vshud-artifact-version.mjs'
import { stageVshudMobileWebBundle } from './vshud-mobile-web-bundle.mjs'
import { stageVshudWindowsProcessTree } from './vshud-windows-process-tree.mjs'
import { stageVshudWindowsSecurity } from './vshud-windows-security.mjs'

const ROOT = join(import.meta.dirname, '../../..', '..')
const argv = process.argv.slice(2)

function argValue(flag) {
  const index = argv.indexOf(flag)
  return index !== -1 && index + 1 < argv.length ? argv[index + 1] : null
}

const SERVER_TARGET_TO_BUN_TARGET = {
  'darwin-arm64': 'bun-darwin-arm64',
  'darwin-x64': 'bun-darwin-x64',
  'linux-arm64-glibc': 'bun-linux-arm64',
  'linux-x64-glibc': 'bun-linux-x64',
  'linux-arm64-musl': 'bun-linux-arm64-musl',
  'linux-x64-musl': 'bun-linux-x64-musl',
  'win32-arm64': 'bun-windows-arm64',
  'win32-x64': 'bun-windows-x64'
}

const rawTarget = argValue('--target') ?? process.env.VSHUD_BUN_TARGET ?? null
const bunTarget = rawTarget ? (SERVER_TARGET_TO_BUN_TARGET[rawTarget] ?? rawTarget) : null
const enableAot = argv.includes('--aot') || process.env.VSHUD_BUN_AOT === '1'
const allowAotCodeFromDisk =
  argv.includes('--aot-allow-code-from-disk') ||
  process.env.VSHUD_BUN_AOT_ALLOW_CODE_FROM_DISK === '1'
const outDir = resolve(
  argValue('--out-dir') ??
    argValue('--out') ??
    process.env.VSHUD_BUN_OUT_DIR ??
    join(ROOT, 'out', 'vshud-bun')
)
const shouldSmoke = argv.includes('--smoke')
const isWindowsTarget = bunTarget ? bunTarget.includes('windows') : process.platform === 'win32'
const targetPlatform = bunTarget
  ? bunTarget.includes('windows')
    ? 'win32'
    : bunTarget.includes('darwin')
      ? 'darwin'
      : 'linux'
  : process.platform
const targetArch = bunTarget ? (bunTarget.includes('arm64') ? 'arm64' : 'x64') : process.arch
const buildTargetKey = `${targetPlatform}-${targetArch}`
const exeSuffix = isWindowsTarget ? '.exe' : ''
const vshudBinPath = join(outDir, `vshud${exeSuffix}`)

function resolveRustBinary(crateName, binName) {
  const filename = `${binName}${exeSuffix}`
  const explicitDir = process.env.VSHUD_RUST_BIN_DIR
  const candidates = [
    ...(explicitDir ? [join(explicitDir, filename)] : []),
    join(ROOT, 'native', crateName, '.build', targetArch, filename),
    join(ROOT, 'native', crateName, 'target', 'release', filename),
    join(ROOT, 'native', crateName, 'target', 'debug', filename)
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? null
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(join(outDir, 'bin'), { recursive: true })

// 1. Compile the main `vshud` executable via `bun build --compile`.
// Disable CWD `.env` and `bunfig.toml` autoloading so an untrusted working directory cannot inject preload scripts or env vars.
const bunExternalModules = [...VSHUD_EXTERNAL_MODULES, 'cpu-features']
const bunArgs = [
  'build',
  join(ROOT, VSHUD_ENTRY_POINT),
  '--compile',
  '--minify',
  '--no-compile-autoload-dotenv',
  '--no-compile-autoload-bunfig',
  ...(enableAot ? ['--aot', ...(allowAotCodeFromDisk ? ['--aot-allow-code-from-disk'] : [])] : []),
  '--outfile',
  vshudBinPath,
  ...(bunTarget ? [`--target=${bunTarget}`] : []),
  ...bunExternalModules.flatMap((mod) => ['--external', mod])
]
const compileResult = spawnSync('bun', bunArgs, { cwd: ROOT, stdio: 'inherit' })
if (compileResult.status !== 0) {
  throw new Error(`bun build --compile failed with exit code ${compileResult.status ?? 'unknown'}`)
}
if (!isWindowsTarget) {
  chmodSync(vshudBinPath, 0o755)
}

// 2. Stage sibling Rust & native helper binaries into `bin/`.
for (const [crateName, binName, required] of [
  ['vshu-terminal-host', 'vshu-terminal-host', true],
  ['vshu-sidecar', 'vshu-sidecar', true],
  ['journal-file-lock', 'journal-file-lock', false],
  ['provider-exec', 'vshu-provider-exec', false]
]) {
  const source = resolveRustBinary(crateName, binName)
  if (!source) {
    if (required) {
      throw new Error(
        `[build-vshud-bun] Required Rust binary ${binName}${exeSuffix} not found; build native/${crateName} or set VSHUD_RUST_BIN_DIR.`
      )
    }
    continue
  }
  const dest = join(outDir, 'bin', `${binName}${exeSuffix}`)
  copyFileSync(source, dest)
  if (!isWindowsTarget) {
    chmodSync(dest, 0o755)
  }
}

// 3. Build child worker scripts flat beside `vshud` and the bundled `vshu` CLI entry.
await Promise.all([
  ...Object.values(VSHUD_CHILD_ENTRY_POINTS).map((entry) =>
    build({
      ...VSHUD_COMMONJS_MODULE_OPTIONS,
      entryPoints: [join(ROOT, entry)],
      bundle: true,
      platform: 'node',
      target: VSHUD_SERVER_BUILD_TARGET,
      format: 'cjs',
      outfile: join(outDir, vshudChildOutputFilename(entry)),
      external: VSHUD_EXTERNAL_MODULES,
      plugins: VSHUD_BUNDLE_PLUGINS,
      minify: true,
      sourcemap: false,
      define: {
        ...VSHUD_COMMONJS_MODULE_OPTIONS.define,
        'process.env.NODE_ENV': '"production"'
      },
      logLevel: 'error'
    })
  ),
  buildVshudCli(join(outDir, VSHUD_CLI_ENTRY_FILENAME))
])
const { version: cliVersion } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const cliPackagePath = join(outDir, VSHUD_CLI_PACKAGE_FILENAME)
mkdirSync(dirname(cliPackagePath), { recursive: true })
writeFileSync(
  cliPackagePath,
  `${JSON.stringify({ type: 'commonjs', private: true, version: cliVersion })}\n`
)
const serverTarget =
  targetPlatform === 'linux'
    ? `${buildTargetKey}-${bunTarget?.includes('musl') ? 'musl' : 'glibc'}`
    : buildTargetKey
writeFileSync(join(outDir, VSHUD_SERVER_TARGET_FILENAME), `${serverTarget}\n`)

// 3b. On Windows targets, stage N-API addons (`windows-process-tree.node`, `windows-security.node`) and `bin/vshu.exe`.
if (isWindowsTarget) {
  for (const [label, stage] of [
    ['windows-process-tree', () => stageVshudWindowsProcessTree(ROOT, outDir, buildTargetKey)],
    ['windows-security', () => stageVshudWindowsSecurity(ROOT, outDir, buildTargetKey)]
  ]) {
    try {
      stage()
    } catch (error) {
      if (process.platform === 'win32') {
        throw error
      }
      console.warn(
        `[build-vshud-bun] Skipping ${String(label)} addon during non-Windows cross-compile: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }
  const winCliSrc = [
    join(ROOT, '.build', 'windows-cli-launcher', targetArch, 'vshu.exe'),
    join(ROOT, '.build', 'windows-cli-launcher', 'vshu.exe'),
    join(ROOT, 'native', 'windows-cli-launcher', '.build', targetArch, 'vshu.exe')
  ].find((candidate) => existsSync(candidate))
  if (winCliSrc) {
    const winCliDest = join(outDir, ...VSHUD_WINDOWS_CLI_LAUNCHER_FILENAME.split('/'))
    mkdirSync(dirname(winCliDest), { recursive: true })
    copyFileSync(winCliSrc, winCliDest)
  }
}

// 4. Stage static runtime assets (emoji shortcodes, ripgrep + licenses, computer-use runtimes, mobile-web, native-chat visuals).
const emojiDest = join(outDir, VSHUD_EMOJI_SHORTCODE_DATASET)
mkdirSync(dirname(emojiDest), { recursive: true })
copyFileSync(
  createRequire(import.meta.url).resolve('emojibase-data/en/shortcodes/emojibase.json'),
  emojiDest
)
const [, ripgrepPlatform, ripgrepName] = vshudRipgrepArtifact(buildTargetKey).split('/')
const ripgrepSrc = join(
  ROOT,
  'node_modules',
  '@vscode',
  'ripgrep-universal',
  'bin',
  ripgrepPlatform,
  ripgrepName
)
if (existsSync(ripgrepSrc)) {
  const ripgrepDir = join(outDir, 'ripgrep', ripgrepPlatform)
  mkdirSync(ripgrepDir, { recursive: true })
  const ripgrepDest = join(ripgrepDir, ripgrepName)
  copyFileSync(ripgrepSrc, ripgrepDest)
  if (!isWindowsTarget) {
    chmodSync(ripgrepDest, 0o755)
  }
}
cpSync(join(ROOT, 'resources', 'licenses', 'ripgrep'), join(outDir, 'ripgrep', 'licenses'), {
  recursive: true
})
cpSync(join(ROOT, 'resources', 'native-chat-visuals'), join(outDir, 'native-chat-visuals'), {
  recursive: true
})
for (const artifact of VSHUD_COMPUTER_USE_RUNTIME_ARTIFACTS) {
  mkdirSync(dirname(join(outDir, artifact)), { recursive: true })
  copyFileSync(join(ROOT, 'native', ...artifact.split('/')), join(outDir, ...artifact.split('/')))
}
if (existsSync(join(ROOT, 'out', 'mobile-web', 'manifest.json'))) {
  stageVshudMobileWebBundle(outDir)
}

// Compute `.version` after all staged assets are in place.
let fullVersion
if (existsSync(join(outDir, VSHUD_MOBILE_WEB_MANIFEST))) {
  fullVersion = computeVshudFullVersion(outDir, {
    target: serverTarget,
    agentBrowserFilename: null,
    standalone: true
  })
} else {
  const artifactHash = createHash('sha256')
  for (const filename of [
    `vshud${exeSuffix}`,
    `bin/vshu-terminal-host${exeSuffix}`,
    `bin/vshu-sidecar${exeSuffix}`
  ]) {
    const fullPath = join(outDir, filename)
    if (existsSync(fullPath)) {
      artifactHash.update(readFileSync(fullPath))
    }
  }
  fullVersion = `${VSHUD_VERSION}+${artifactHash.digest('hex').slice(0, 12)}`
}
writeFileSync(join(outDir, VSHUD_VERSION_FILENAME), `${fullVersion}\n`)

console.log(
  `[build-vshud-bun] Built Bun standalone vshud in ${outDir} (target=${bunTarget ?? buildTargetKey})`
)

// 5. Optional end-to-end smoke test (boots the compiled binary from an empty temp cwd).
if (shouldSmoke) {
  if (bunTarget && buildTargetKey !== `${process.platform}-${process.arch}`) {
    console.log('[build-vshud-bun] Skipping --smoke for cross-compiled target.')
    process.exit(0)
  }
  const isolatedCwd = mkdtempSync(join(tmpdir(), 'vshud-bun-smoke-'))
  try {
    const preflight = spawnSync(vshudBinPath, ['--vshud-native-preflight'], {
      cwd: isolatedCwd,
      encoding: 'utf8'
    })
    if (preflight.status !== 0 || !preflight.stdout.includes('"status":"ok"')) {
      throw new Error(`Native preflight failed: ${preflight.stdout} ${preflight.stderr}`)
    }
    const loadCheck = spawnSync(vshudBinPath, ['--vshud-smoke-load-check'], {
      cwd: isolatedCwd,
      encoding: 'utf8'
    })
    if (loadCheck.status !== 0) {
      throw new Error(`Smoke load check failed: ${loadCheck.stdout} ${loadCheck.stderr}`)
    }
    const userDataDir = join(isolatedCwd, 'user-data')
    mkdirSync(userDataDir, { recursive: true })
    await new Promise((resolveSmoke, rejectSmoke) => {
      const child = spawn(vshudBinPath, ['--port', '0', '--json', '--no-pairing'], {
        cwd: isolatedCwd,
        env: { ...process.env, VSHU_USER_DATA: userDataDir },
        stdio: ['ignore', 'pipe', 'pipe']
      })
      let stdout = ''
      let stderr = ''
      let settled = false
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true
          child.kill('SIGKILL')
          rejectSmoke(
            new Error(`vshud serve readiness timed out.\nstdout: ${stdout}\nstderr: ${stderr}`)
          )
        }
      }, 15_000)
      child.stdout.on('data', (chunk) => {
        stdout += chunk.toString('utf8')
        if (!settled && stdout.includes('"vshu_server_ready"')) {
          settled = true
          clearTimeout(timer)
          const readyLine = stdout.split('\n').find((line) => line.includes('"vshu_server_ready"'))
          const ready = readyLine ? JSON.parse(readyLine) : null
          if (ready?.health?.terminalDaemon?.state !== 'live') {
            child.kill('SIGKILL')
            rejectSmoke(new Error(`Expected live terminalDaemon in readiness JSON: ${readyLine}`))
            return
          }
          if (stderr.includes('entry not found')) {
            child.kill('SIGKILL')
            rejectSmoke(new Error(`Missing worker entry during Bun vshud boot:\n${stderr}`))
            return
          }
          child.kill('SIGTERM')
          child.once('exit', () => resolveSmoke())
        }
      })
      child.stderr.on('data', (chunk) => {
        stderr += chunk.toString('utf8')
      })
      child.once('exit', (code) => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          rejectSmoke(
            new Error(
              `vshud serve exited early (code=${code}).\nstdout: ${stdout}\nstderr: ${stderr}`
            )
          )
        }
      })
    })
    console.log(
      '[build-vshud-bun] Smoke test PASSED (preflight + load-check + live `vshud serve`).'
    )
  } finally {
    rmSync(isolatedCwd, { recursive: true, force: true })
  }
}
