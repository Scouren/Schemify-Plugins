# Publishing a plugin, and updating it

The store is a signed list. Your plugin stays in your own repository; a *listing* of it, reviewed
and signed by Scouren, is what the app shows and installs. You change a listing with a pull
request to [Scouren/schemify-index](https://github.com/Scouren/schemify-index).

## What you need

A folder (usually your repository's root) with:

| File | What it is |
|---|---|
| `schemify.project` | the manifest: name, module, the permissions it asks for ([abi.md](abi.md)) |
| `listing` | the store page's facts, below |
| `README.md` | the page's **Details**, at most 64 KiB |
| `CHANGELOG.md` | the page's **Changelog**; its first `## x.y.z` heading is the version you publish |
| `icon.png` | 256 × 256 PNG, at most 64 KiB |
| `LICENSE` | a licence file |
| the module | `<name>.wasm`, built and committed: nothing builds on the user's machine |

`schemify plugin new plugin <name> --lang <zig|c|rust|go|odin|as>` writes a starting folder.
The `listing` file:

```
schemify-listing 1
publisher acme
license MIT
categories sizing docs
summary Logs the nets that have a single connection.
icon icon.png
screenshot shots/run.png Count nets on an OTA
image shots/run.png
grant read_project Reads the open design to count its nets
tool netcount.count Count the nets with a single connection
```

- `publisher`: your GitHub organisation or user, lowercase. It may not change later.
- `categories`: one to four of `sizing simulation layout interop verification docs agent pdk
  version-control`.
- `grant`: one line per permission the manifest requests, at most 32, each with what the plugin
  *does* with it. Users read this before they install.
- `screenshot`: up to 6, with a caption. `image`: a README image that may show (up to 16). Images
  are PNG, at most 1 MiB, and stand alone on their line in the README. Raw HTML is refused.

## One file or the whole folder

| Your plugin | It is released as |
|---|---|
| one wasm module, nothing else | the `.wasm`, attached to a GitHub release, pinned by sha256 |
| anything more: a `child` process, a `skill`, `python`, or no module | your repository at a commit |
| a theme | your repository at a commit |

`schemify plugin publish` picks this from the manifest.

## First release

```sh
schemify plugin check .              # every rule the store enforces; fix what it prints
schemify plugin preview . --print    # writes a local, unsigned index of your page
git tag v0.1.0 && git push --tags
gh release create v0.1.0             # then upload the files `publish` names
git clone https://github.com/<you>/schemify-index ~/schemify-index
schemify plugin publish . --index ~/schemify-index
```

`publish` writes `packages/<name>` in the checkout, commits it on `listing/<name>-<version>` and
opens the pull request with `gh` (without `gh`, it prints the steps). Files are expected at
`https://github.com/<publisher>/<name>/releases/download/v<version>/`; use `--base <url>` for
another place and `--git <url>` when the repository is not the checkout's `origin`.

The pull request's checks fetch every file and compare its sha256. A person reviews a new
publisher, every new permission, `spawn:*`, `network`, `write_project`, `read:*`, `commands`, and
paid listings. After the merge, Scouren signs and publishes the index.

## Updating

1. Change the plugin. Rebuild and commit its module.
2. Add a `## x.y.z` section at the top of `CHANGELOG.md`. The version must go up.
3. Tag, make the GitHub release, upload the files.
4. `git -C ~/schemify-index pull`, then `schemify plugin publish . --index ~/schemify-index`.

The new release goes on top of the old ones; the newest eight stay listed, so users can **Roll
back**. A listed release can never be edited: publish a higher version.

Users see **Update** when they open the store or press *Check for updates*. Nothing checks at
startup and nothing updates by itself. An update that asks for no new permission installs on one
click; one that does shows the new ones marked NEW and changes nothing until the user allows them.

## Withdrawing a build

Open a pull request that adds a line to the index repository's `revoked` file (or ask Scouren to):

- a wasm release: the module's sha256 (64 hex digits);
- a git release, which includes everything with a `child`, a skill or no module of its own: the
  commit (all 40 hex digits). A module's sha256 does not work for a plugin that uses the app's
  `pyshim.wasm`: that file is the same for all of them.

Once that index is published, an app that reads it refuses to load the build at its next start,
wherever it was installed from. A running app keeps it until then. A `kind tool` program cannot be
revoked: remove its release. Apps older than the first one with commit revocation refuse an index
that uses it.

## Native programs

A simulator or compiler is not a plugin: it is listed as `kind tool` with one archive per
platform, and runs natively.

```
entry mysim
publisher acme
kind tool
license Apache-2.0
categories simulation
summary A circuit simulator.
readme https://…/README.md
release 1.2.0 url https://…/mysim-linux-x86_64.tar.gz <sha256>
build linux-x86_64 https://…/mysim-linux-x86_64.tar.gz <sha256>
build linux-aarch64 https://…/mysim-linux-aarch64.tar.gz <sha256>
build macos-aarch64 https://…/mysim-macos-aarch64.tar.gz <sha256>
grant spawn:mysim Runs mysim when you simulate
```

An archive holds one top folder with a `bin/`. The app downloads the one for this machine, checks
its sha256, unpacks it and puts its `bin/` first on its own `PATH`. At most 16 `build` lines:
`linux`, `macos` or `windows` with `x86_64` or `aarch64`, and `x86_64_v3` (AVX2) or `x86_64_v4`
(AVX-512) for the CPUs that have them. The best one the CPU runs is used.

### Built for this computer (the default)

After the `build` lines, a release may name its source:

```
source https://…/mysim-1.2.0-source.tar.gz <sha256> cc cmake
```

The words after the sha256 are the programs the build needs on `PATH`. The archive holds one top
folder with an executable `schemify-build`, which the app runs there with a cleared environment and
only `PREFIX` (install here), `JOBS`, `TMPDIR`, `HOME` and `PATH`. It must install `bin/` under
`PREFIX`, work from wherever that is moved, fetch nothing, and exit non-zero on any failure; build
with `-march=native` or its equal. The app builds from source first, and uses a ready-made `build`
line when a needed program is missing or the build fails. It is your code, run on the user's
machine when they install: keep it short enough to read.
