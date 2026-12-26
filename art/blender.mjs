import { accessSync, constants, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
const src = join(root, 'art', 'Workshop.blend')
const scratch = join(root, '.aitest')
const env = process.env

function executable(file) {
  try {
    accessSync(file, constants.X_OK)
    return statSync(file).isFile()
  } catch {
    return false
  }
}

// Prefer the tested LTS release when several numbered installations coexist.
function versions(dir, pattern) {
  try {
    return readdirSync(dir).filter(name => pattern.test(name))
      .sort((a, b) => Number(b.includes('4.5')) - Number(a.includes('4.5')) ||
        b.localeCompare(a, 'en', { numeric: true }))
  } catch {
    return []
  }
}

function* installations() {
  if (process.platform === 'win32') {
    yield resolve(root, '.tools/blender-4.5.18-windows-x64/blender.exe')
    yield resolve(root, '../blender-4.5.18-windows-x64/blender.exe')
    const machine = env.ProgramW6432 || env.ProgramFiles || 'C:/Program Files'
    const user = env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs')
    for (const base of [machine, user].filter(Boolean)) {
      const dir = join(base, 'Blender Foundation')
      for (const name of versions(dir, /^Blender \d+\.\d+(?:\.\d+)?(?: LTS)?$/i)) {
        yield join(dir, name, 'blender.exe')
      }
      yield join(dir, 'Blender', 'blender.exe')
    }
  } else if (process.platform === 'darwin') {
    for (const dir of ['/Applications', join(homedir(), 'Applications')]) {
      for (const name of versions(dir, /^Blender(?: \d+\.\d+(?:\.\d+)?(?: LTS)?)?\.app$/i)) {
        yield join(dir, name, 'Contents', 'MacOS', 'Blender')
      }
    }
    yield '/opt/homebrew/bin/blender'
    yield '/usr/local/bin/blender'
  } else {
    yield join(homedir(), '.local', 'bin', 'blender')
    yield '/opt/blender/blender'
    for (const name of versions('/opt', /^blender-\d+\.\d+[.\w-]*$/i)) {
      yield join('/opt', name, 'blender')
    }
    yield '/usr/local/bin/blender'
    yield '/usr/bin/blender'
    yield '/snap/bin/blender'
  }
}

function blender() {
  if (env.BLENDER_EXE) return env.BLENDER_EXE
  for (const path of installations()) if (executable(path)) return path
  return 'blender' // Let the OS resolve PATH, without running a shell.
}

const [type, ...options] = process.argv.slice(2)
if (!['open', 'make', 'export', 'render', 'grove', 'nursery', 'trees','motion'].includes(type) ||
    options.some(option => type !== 'make' || option !== '--replace')) {
  console.error('用法  node art/blender.mjs open | grove | trees | nursery | export | render | make [--replace]')
  process.exit(1)
}
if (type === 'make' && existsSync(src) && !options.includes('--replace')) {
  console.error('已有 Workshop.blend。请用 npm run export 导出编辑结果。确认已备份后才可用 npm run art -- --replace 重新生成。')
  process.exit(1)
}
if (type !== 'make' && !existsSync(src)) {
  console.error('找不到 art/Workshop.blend。可恢复已有工程，或用 npm run art 重新生成。')
  process.exit(1)
}
mkdirSync(scratch, { recursive: true })
const exe = blender()
function runJob(job) {
const nursery = ['nursery','trees','grove'].includes(job)
const source = nursery ? join(root,'art','Grove.blend') : src
const args = ['open','grove'].includes(job) ? [source] :
  ['-b', '--factory-startup', '--disable-autoexec', ...(['make','nursery'].includes(job) ? [] : [source]),
   '--python-exit-code', '1', '--python', join(root, 'art', nursery ? 'grove.py' : 'pipeline.py'), '--', job]
const run = spawnSync(exe, args, {
  cwd: root, stdio: 'inherit',
  env: { ...env, TEMP: scratch, TMP: scratch, TMPDIR: scratch, PYTHONDONTWRITEBYTECODE: '1' }
})
if (run.error) {
  console.error('无法启动 Blender，请将 BLENDER_EXE 设为可执行文件的完整路径。')
  console.error(exe, run.error.message)
}
if(run.status !== 0) process.exit(run.status ?? 1)
}
runJob(type)
if(type === 'export') runJob('trees')
