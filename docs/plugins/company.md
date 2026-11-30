# Company plugins

A company can give its people plugins that are not in the public store. They live on the
company's own git server, file share or web server, and the company decides who can read them.
Schemify adds no account, stores no password and sends nothing about them anywhere: git uses the
person's own credentials and ssh agent.

| Way | Good for |
|---|---|
| **Bundle** | the company's set of plugins, one install, one update (recommended) |
| **Git repository** | one plugin |
| **Package file** (`.schemify-plugin`) | one plugin by mail or file share, or a machine with no git |

All three are on the store's **Plugins** tab, at the bottom: *From your organisation*. Put the
location in the field and press **Install bundle…**, **Install from git…** or **Install from
file…**. Every one shows all the permissions first and installs nothing until the person allows it.
No plugin, script or agent can press these buttons.

## Online, for your company only: a bundle in a private repository

1. Make a **private** repository, for example `git@github.com:acme/schemify-plugins.git`, on
   GitHub, GitLab or your own server. Who can read it is who can install.
2. Put a `schemify.bundle` file at its root:

   ```
   bundle acme 1.4.0
   # plugin <name> <git|url|file|path> <where> <pin>
   plugin acme-checks git git@github.com:acme/acme-checks.git 0123456789abcdef0123456789abcdef01234567
   plugin acme-export file plugins/acme-export-2.1.0.schemify-plugin <sha256>
   plugin acme-pcells url https://artifacts.acme.example/acme-pcells-3.0.0.schemify-plugin <sha256>
   ```

   - `git`: pinned by its full 40-digit commit. Use this for a plugin with a child process, a
     skill or Python.
   - `file` (relative to the bundle) and `url`: a package file, pinned by its sha256.
   - `path`: a folder used in place (a mounted share), pinned by its module's sha256.
   - At most 64 plugins. If one cannot be read, or does not match its pin, nothing installs.
3. People put `git@github.com:acme/schemify-plugins.git` in the field and press **Install
   bundle…**. A tag, branch or commit goes after `#` or a space.

### Publishing an update

Change the pins, raise the bundle's version, commit, push. People press **Update bundle** on its
page: they see which plugins were added, updated or removed and every new permission, marked NEW,
and allow it once. Nobody is updated behind their back. To hold everyone on a version, hand out
the location with a tag: `…/schemify-plugins.git#v1.4.0`.

## One plugin from git

Type `<repository> <tag>` and press **Install from git…**. The install is pinned to that tag's
commit. To publish an update, push a higher version tag: *Check for updates* then offers **Update
to <tag>**.

## A package file

```sh
schemify plugin pack .        # <name>-<version>.schemify-plugin and its sha256
```

It holds one wasm module with its manifest, README, icon and changelog; the same folder always
gives the same bytes. A plugin that needs its folder (a child, a skill, Python) cannot be packed:
share its repository. To update, install the newer file.

## Locking a fleet to approved plugins

An admin file, which the app reads at start and no user setting overrides:

- Linux `/etc/schemify/policy`
- macOS `/Library/Application Support/Schemify/policy`
- Windows `C:\ProgramData\Schemify\policy`

```
schemify-policy 1
# only built-ins, and the members of our own bundle
source builtin
source bundle
bundle git@github.com:acme/schemify-plugins.git
# no plugin gets any other permission
grant read_project
grant write_project
grant spawn:ngspice
```

| Line | Meaning |
|---|---|
| `source <builtin\|index\|git\|url\|path\|file\|bundle>` | where packages may come from |
| `bundle <location>` | an approved bundle (without its revision); its members may load whatever their own source |
| `publisher <org>`, `kind <plugin\|theme\|tool\|pdk>` | what may install from the public store |
| `grant <permission>` | permissions any package may have; others are refused at install and withheld at load |
| `force <option> <value>` | set and lock an option, such as `store_index` or `privacy_mode` |
| `mirror <from> <to>` | fetch the store's downloads from your own copy |
| `agent off` | no assistant |

A word that is not listed allows everything of its kind. A file that does not parse stops the app
and names the line: a skipped line could be the one that denies.

The policy manages a fleet; it does not stop a person who controls the machine from replacing the
program.

## The public store, from your own server

For a site with no internet access, or one that wants its own copy:

```sh
schemify pack mirror https://scouren.github.io/schemify-index/index \
  /srv/schemify https://schemify.acme.example
```

It verifies the index, copies every file and repository it names into `/srv/schemify` and prints
the `force store_index` and `mirror` lines for the policy file. Serve the folder at that URL (or
use a `file://` share). The copy keeps Scouren's signature: your server can leave a package out,
but cannot add or change one. The index expires, so run it again before the date it prints.
Company plugins do not go in the mirror; they stay in your bundle.
