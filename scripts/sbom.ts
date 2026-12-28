/**
 * Writes sbom.cdx.json (CycloneDX 1.5): every third-party package that runs in production, with version and licence.
 * Usage: pnpm sbom — run for each release; CI keeps the file with the build.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

type Pkg = { name: string; versions: string[]; license: string };
const byLicence = JSON.parse(execFileSync('pnpm', ['licenses', 'list', '--prod', '--json'], { encoding: 'utf8', maxBuffer: 64e6 })) as Record<string, Pkg[]>;
const components = Object.values(byLicence).flat()
  .flatMap((p) => p.versions.map((version) => ({ type: 'library', name: p.name, version, purl: `pkg:npm/${p.name.replace('@', '%40')}@${version}`, licenses: [{ license: { name: p.license || 'Unknown' } }] })))
  .sort((a, b) => a.purl.localeCompare(b.purl));
const { name, version } = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string; version: string };
writeFileSync('sbom.cdx.json', JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.5', version: 1, metadata: { component: { type: 'application', name, version } }, components }, null, 1) + '\n');
console.log(`sbom.cdx.json: ${components.length} packages; licences: ${Object.keys(byLicence).sort().join(', ')}`);
