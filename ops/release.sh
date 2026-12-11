#!/usr/bin/env bash
# Run from the beat-x-beat checkout: ops/release.sh [--activate] <full-commit>
# Default: private immutable build, tests and SHA-256 manifest; no host contact.
# Requires Git/Node/npm/Python, Chrome/Playwright; activation uses SSH alias 3vs-do and rsync.
set -euo pipefail
umask 077
die() { echo "release: $*" >&2; exit 1; }
activate=0
if [[ ${1:-} == --activate ]]; then activate=1; shift; fi
[[ $# == 1 && $1 =~ ^[0-9a-f]{40}$ ]] || die 'usage: ops/release.sh [--activate] <full-commit>'
sha=$1
safe_floor=da8d0a23408148ac866ffb74bce34237274e56eb # safe participant-name rendering
repo=$(git rev-parse --show-toplevel)
cd "$repo"
case "$(git remote get-url origin)" in
  https://github.com/peguesj/beat-x-beat.git|git@github.com:peguesj/beat-x-beat.git) ;;
  *) die 'origin is not the reviewed beat-x-beat repository' ;;
esac
remote_tip=$(git ls-remote --exit-code origin refs/heads/main | cut -f1)
git merge-base --is-ancestor "$safe_floor" "$sha" || die 'release predates the safe live-room renderer'
git merge-base --is-ancestor "$sha" "$remote_tip" || die 'commit is not on origin/main, or the local object database needs a fetch'
work=$(mktemp -d "${TMPDIR:-/tmp}/bxb-release.XXXXXXXX")
src=$work/source
mkdir "$src"
echo "Private release workspace: $work"
git archive "$sha" | tar -xf - -C "$src"
[[ -f "$src/package-lock.json" && ! -L "$src/package-lock.json" ]] || die 'missing package lock'
python3 -I - "$src" "${BXB_PUBLIC_ENV:-$repo/.env.local}" <<'PY'
import pathlib, re, sys
src, config = map(pathlib.Path, sys.argv[1:])
if any(p.name != '.env.example' for p in src.glob('.env*')):
    sys.exit('Unexpected tracked dotenv file')
keys = {'VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','VITE_ROOM_CODE','VITE_JAM_SESSIONS_ENABLED'}
values = {}
for line in config.read_text().splitlines():
    k, sep, v = line.partition('=')
    if k in keys:
        if k in values: sys.exit('Duplicate public configuration key')
        values[k] = v
values.setdefault('VITE_JAM_SESSIONS_ENABLED', 'false')
if values['VITE_JAM_SESSIONS_ENABLED'] not in {'true','false'}: sys.exit('Session flag must be true or false')
if (values.get('VITE_SUPABASE_URL') != 'https://gvogxbdttzfeqmmwumva.supabase.co' or
    values.get('VITE_ROOM_CODE') != 'beat-by-beat' or
    not re.fullmatch(r'sb_publishable_[A-Za-z0-9_-]+', values.get('VITE_SUPABASE_PUBLISHABLE_KEY',''))):
    sys.exit('Missing or incorrect public event configuration')
(src/'.env.local').write_text(''.join(k+'='+values[k]+'\n' for k in sorted(keys)))
PY

# Do not let ambient VITE_* settings override the reviewed public inputs.
npm_env=(env -i "PATH=$PATH" "HOME=$HOME" "TMPDIR=${TMPDIR:-/tmp}" CI=1)
pw=${PLAYWRIGHT_MODULE:-}
if [[ -z $pw && -d /opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright ]]; then
  pw=/opt/homebrew/lib/node_modules/@playwright/mcp/node_modules/playwright
fi
(
  cd "$src"
  "${npm_env[@]}" npm ci --include=dev --no-audit --no-fund
  "${npm_env[@]}" npm test
  "${npm_env[@]}" npm run build
  for regression in tests/*-browser.mjs; do
    [[ -f $regression ]] || continue
    "${npm_env[@]}" "PLAYWRIGHT_MODULE=$pw" "CHROME_CHANNEL=${CHROME_CHANNEL:-chrome}" node "$regression"
  done
)
cat > "$work/verify.py" <<'PY'
import fcntl, hashlib, os, pathlib, re, sys, uuid

def require(ok, message):
    if not ok: raise SystemExit(message)

def inventory(root):
    require(root.is_dir() and not root.is_symlink(), 'not a regular release directory')
    files = {}
    for p in sorted(root.rglob('*'),key=lambda p:p.relative_to(root).as_posix()):
        name = p.relative_to(root).as_posix()
        require(not p.is_symlink() and all(re.fullmatch(r'[a-zA-Z0-9_-][a-zA-Z0-9_.-]*',s) for s in p.relative_to(root).parts), 'unsafe artifact path: '+name)
        if p.is_dir():
            require(any(p.iterdir()), 'unexpected empty directory: '+name)
            continue
        require(p.is_file() and p.suffix.lower() in {'.html','.js','.css','.json','.txt','.xml','.webmanifest','.svg','.ico','.png','.jpeg','.jpg','.webp','.gif','.avif','.woff','.woff2','.mp3','.wav','.ogg','.webm'}, 'unexpected artifact type: '+name)
        data = p.read_bytes()
        require(not re.search(rb'sb_secret_[A-Za-z0-9_-]+|-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----',data),'private credential signature: '+name)
        files[name] = hashlib.sha256(data).hexdigest()
    require({'index.html','demo/index.html','builder-day/index.html'} <= files.keys(), 'missing static entry pages')
    return files

def manifest(files):
    return ''.join(files[n]+'  '+n+'\n' for n in sorted(files)).encode()

def digest(b): return hashlib.sha256(b).hexdigest()
def modes(root, uid, gid):
    for p in [root,*root.rglob('*')]:
        os.chown(p, uid, gid)
        p.chmod(0o755 if p.is_dir() else 0o644)

if sys.argv[1] == 'local':
    dist, dest = map(pathlib.Path,sys.argv[2:4])
    files = inventory(dist)
    for route in ('join/index.html','demo-me/index.html'):
        if (dist.parent/route).is_file(): require(route in files,'missing build entry: '+route)
    # Check the compiled JavaScript, not just the presence of the build inputs.
    js = b''.join((dist/p).read_bytes() for p in files if p.endswith('.js'))
    for value in (dist.parent/'.env.local').read_text().splitlines():
        if value.startswith('VITE_JAM_SESSIONS_ENABLED='): continue  # constant-folded; browser acceptance checks actual state
        require(value.split('=',1)[1].encode() in js, 'public build input missing from bundle')
    b = manifest(files); dest.write_bytes(b); print(digest(b))
else:
    import pwd, grp
    base = pathlib.Path('/var/www/vhosts/bxb.lgtm.build')
    releases = base/'releases'
    expected, stage_name, commit, source_hash = sys.argv[2:]
    require(re.fullmatch(r'releases/[a-f0-9]{12}-[a-f0-9]{12}',expected) and re.fullmatch(r'\.stage\.[a-zA-Z0-9]{8}',stage_name) and re.fullmatch(r'[a-f0-9]{40}',commit) and re.fullmatch(r'[a-f0-9]{64}',source_hash), 'invalid release arguments')
    uid,gid = pwd.getpwnam('bxbsite').pw_uid,grp.getgrnam('psacln').gr_gid
    fd = os.open(releases, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    fcntl.flock(fd,fcntl.LOCK_EX)
    current = base/'current'
    require(current.is_symlink() and os.readlink(current) == expected,'current changed; retry from a fresh snapshot')
    previous, stage = base/expected, releases/stage_name
    old, incoming = inventory(previous), inventory(stage)
    require(digest(manifest(old)).startswith(expected[-12:]), 'current release has unrecognized contents')
    require(digest(manifest(incoming)) == source_hash, 'uploaded release differs from local manifest')
    modes(stage,uid,gid)
    # Preserve lazy imports and cached pages across switches. Only content-hashed asset names qualify.
    for name,h in old.items():
        if not name.startswith('assets/'): continue
        if name in incoming:
            require(incoming[name]==h, 'immutable asset collision: '+name)
            continue
        require(re.fullmatch(r'assets/(?:[a-zA-Z0-9_.-]+/)*[a-zA-Z0-9_.-]+-[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9]+',name), 'old asset lacks a content hash: '+name)
        target = stage/name
        missing = []
        parent = target.parent
        while not parent.exists(): missing.append(parent); parent=parent.parent
        for directory in reversed(missing):
            directory.mkdir(); directory.chmod(0o755); os.chown(directory,uid,gid)
        os.link(previous/name,target)
    served = digest(manifest(inventory(stage)))
    release = releases/(commit[:12]+'-'+served[:12])
    require(commit[:12] != expected.split('/')[1][:12] or release==previous,'same commit produced different served contents; refusing replacement')
    if release.exists() or release.is_symlink():
        require(digest(manifest(inventory(release))) == served,'existing release differs; refusing overwrite')
        # Remove only the unique, verified staging tree, never a named release.
        import shutil
        shutil.rmtree(stage)
    else:
        os.rename(stage,release)
    dest = 'releases/'+release.name
    if dest != expected:
        link = base/('.current.'+uuid.uuid4().hex)
        os.symlink(dest,link)
        try:
            os.lchown(link,uid,gid)
            require(os.readlink(current)==expected,'current changed before switch')
            os.replace(link,current)
        finally:
            if link.is_symlink(): link.unlink()
    print('active='+dest+' previous='+expected+' served_manifest_sha256='+served)
PY
source_hash=$(python3 -I "$work/verify.py" local "$src/dist" "$work/dist.sha256")
echo "commit=$sha dist=$src/dist manifest=$work/dist.sha256 source_manifest_sha256=$source_hash"
(( activate )) || exit 0

# The SSH alias logs in as root; scope every remote write to the Plesk site user.
host=3vs-do
base=/var/www/vhosts/bxb.lgtm.build
ssh_opts=(-o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10)
current=$(ssh "${ssh_opts[@]}" "$host" "readlink -- $base/current")
[[ $current =~ ^releases/([0-9a-f]{12})-([0-9a-f]{12})$ ]] || die 'unexpected current; refusing to activate'
prefix=${BASH_REMATCH[1]}
previous=$(git rev-parse --verify "$prefix^{commit}") || die 'current commit is not locally resolvable'
git merge-base --is-ancestor "$previous" "$sha" || die 'refusing older or divergent release'
stage=$(ssh "${ssh_opts[@]}" "$host" "/usr/sbin/runuser -u bxbsite -- mktemp -d -- $base/releases/.stage.XXXXXXXX")
[[ $stage =~ ^/var/www/vhosts/bxb\.lgtm\.build/releases/\.stage\.[a-zA-Z0-9]{8}$ ]] || die 'unexpected staging path'
echo "Staging: $stage (retained for inspection if validation fails)"
rsync -rt --rsync-path='/usr/sbin/runuser -u bxbsite -- rsync' -e 'ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=10' "$src/dist/" "$host:$stage/"
# All remote arguments come from validated restricted alphabets.
ssh "${ssh_opts[@]}" "$host" /usr/sbin/runuser -u bxbsite -- python3 -I - promote "$current" "${stage##*/}" "$sha" "$source_hash" < "$work/verify.py"
