import { dirname, join } from 'node:path'
import {
  VSHUD_TEMPLATE_TARGETS_DIR,
  isVshudExecutableArtifact,
  vshudArtifactFilenames,
  vshudTemplateCommonFilenames,
  vshudTemplatePackagedRipgrep,
  vshudTemplateTargetFilenames
} from '../../../shared/remote-runtime/vshud-distribution/vshud-artifacts'
import {
  vshudStandaloneArtifactFilenames,
  vshudStandaloneTemplateCommonFilenames,
  vshudStandaloneTemplateTargetFilenames
} from '../../../shared/remote-runtime/vshud-distribution/vshud-standalone-artifacts'
import type { NodeRuntimeTarget } from '../../../shared/node-runtime/node-runtime-pin'
import type { ArtifactSource, ExpectedSha256 } from './vshud-artifact-source-verification'
import {
  isStandaloneBunTemplateManifest,
  type VshudTemplateManifest
} from './vshud-template-manifest'
import { VshudHostUnsupportedError } from '../diagnostics/vshud-host-unavailable'

export function resolveTemplateArtifactSources(
  templateDir: string,
  target: NodeRuntimeTarget,
  manifest: VshudTemplateManifest,
  mobileWebAssets: readonly string[]
): ArtifactSource[] {
  const targetDir = join(templateDir, VSHUD_TEMPLATE_TARGETS_DIR, target)
  const targetManifest = manifest.targets[target]
  if (!targetManifest) {
    throw new VshudHostUnsupportedError(`Packaged vshud template does not support ${target}`)
  }
  const packagedRipgrep = vshudTemplatePackagedRipgrep(
    manifest.schemaVersion,
    target,
    targetManifest.packagedRipgrep
  )
  const standalone = isStandaloneBunTemplateManifest(manifest)
  const shared = manifest.packagedCommonPaths
  const targetFiles = new Set(
    standalone
      ? vshudStandaloneTemplateTargetFilenames(target)
      : vshudTemplateTargetFilenames(target)
  )
  const allFilenames = standalone
    ? vshudStandaloneArtifactFilenames(target, mobileWebAssets)
    : vshudArtifactFilenames(target, mobileWebAssets)
  const required = allFilenames.map((filename) => {
    const rel = shared && Object.hasOwn(shared, filename) ? shared[filename] : undefined
    const root =
      rel || filename === packagedRipgrep
        ? dirname(templateDir)
        : targetFiles.has(filename)
          ? targetDir
          : templateDir
    return {
      filename,
      path: join(root, ...(rel ?? filename).split('/')),
      executable: isVshudExecutableArtifact(filename)
    }
  })
  if (!targetManifest.browserName) {
    return required
  }
  return [
    ...required,
    {
      filename: targetManifest.browserName,
      path: join(
        targetManifest.packagedBrowser ? dirname(templateDir) : targetDir,
        targetManifest.browserName
      ),
      executable: true
    }
  ]
}

export function resolveExpectedTemplateSha256(
  target: NodeRuntimeTarget,
  manifest: VshudTemplateManifest,
  mobileWebAssets: readonly string[]
): Map<string, ExpectedSha256> {
  const targetManifest = manifest.targets[target]
  if (!targetManifest) {
    throw new VshudHostUnsupportedError(`Packaged vshud template does not support ${target}`)
  }
  const standalone = isStandaloneBunTemplateManifest(manifest)
  const expected = new Map<string, ExpectedSha256>()
  const commonFiles = standalone
    ? vshudStandaloneTemplateCommonFilenames(mobileWebAssets)
    : vshudTemplateCommonFilenames(mobileWebAssets)
  for (const filename of commonFiles) {
    const sha256 = manifest.commonSha256[filename]
    if (!sha256) {
      throw new Error(`Packaged vshud template manifest omits ${filename}`)
    }
    expected.set(filename, { sha256, label: `vshud template ${filename}` })
  }
  const targetFiles = standalone
    ? vshudStandaloneTemplateTargetFilenames(target)
    : vshudTemplateTargetFilenames(target)
  for (const filename of targetFiles) {
    const sha256 = targetManifest.files[filename]
    if (!sha256) {
      throw new Error(`Packaged vshud template manifest omits ${target} ${filename}`)
    }
    expected.set(filename, { sha256, label: `${target} ${filename}` })
  }
  if (targetManifest.browserName && targetManifest.browserSha256) {
    if (expected.has(targetManifest.browserName)) {
      throw new Error(`Packaged vshud template ${target} browser name collides with a slot file`)
    }
    expected.set(targetManifest.browserName, {
      sha256: targetManifest.browserSha256,
      label: `${target} browser`
    })
  }
  return expected
}
