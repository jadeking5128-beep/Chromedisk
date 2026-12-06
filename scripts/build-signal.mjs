import { cp, mkdir, access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const adapter = resolve(root, 'vendor/libsignal-wasm')
const output = resolve(root, 'public/signal')
const cargo = resolve(adapter, 'Cargo.toml')

try {
  await access(cargo)
} catch {
  console.error('Signal WASM source is missing. Clone with: git submodule update --init --recursive')
  process.exit(1)
}

const build = spawnSync('npm', ['run', 'build'], {
  cwd: adapter,
  stdio: 'inherit',
  shell: process.platform === 'win32',
})
if (build.status !== 0) process.exit(build.status ?? 1)

await mkdir(output, { recursive: true })
await cp(resolve(adapter, 'pkg'), output, { recursive: true, force: true })
console.log('Signal WASM assets copied to public/signal.')
console.log('This confirms compilation only; it is not a security audit.')
