//! Links libschemify.a, the Zig core behind this crate. A plugin (`wasm32`) links the built one:
//! the directory in SCHEMIFY_SDK_LIB, else `../lib`. A native build (a plugin's unit tests, where
//! every host import is denied) compiles the core with Zig 0.17.1 or newer: `$ZIG`, else `zig`.
use std::{env, path::PathBuf, process::Command};

fn main() {
    println!("cargo:rerun-if-env-changed=SCHEMIFY_SDK_LIB");
    let here = env::var("CARGO_MANIFEST_DIR").expect("cargo sets it");
    let lib = if env::var("CARGO_CFG_TARGET_ARCH").is_ok_and(|a| a == "wasm32") {
        env::var("SCHEMIFY_SDK_LIB").unwrap_or_else(|_| format!("{here}/../lib"))
    } else {
        let out = PathBuf::from(env::var("OUT_DIR").expect("cargo sets it"));
        println!("cargo:rerun-if-changed={here}/../zig");
        let msvc = env::var("CARGO_CFG_TARGET_ENV").is_ok_and(|e| e == "msvc");
        let name = if msvc {
            "schemify.lib"
        } else {
            "libschemify.a"
        };
        // link.exe rejects Zig's compiler-rt object; the MSVC runtime has what the core needs.
        let rt = if msvc {
            "-fno-compiler-rt"
        } else {
            "-fcompiler-rt"
        };
        println!("cargo:rerun-if-env-changed=ZIG");
        let ok = Command::new(env::var("ZIG").unwrap_or_else(|_| "zig".into()))
            .current_dir(&out)
            // Any CPU of this architecture: a cached `target` may run on another machine.
            .args(["build-lib", "-O", "ReleaseFast", "-fPIC", rt, "-static"])
            .args(["-mcpu", "baseline"])
            .args(["--name", "schemify", &format!("-femit-bin={name}")])
            .arg(format!("{here}/../zig/capi.zig"))
            .status();
        assert!(
            ok.is_ok_and(|s| s.success()),
            "a native build of schemify-abi compiles its core with Zig 0.17.1 or newer: put it on PATH as `zig`, or set ZIG to its path"
        );
        out.display().to_string()
    };
    println!("cargo:rustc-link-search=native={lib}");
    println!("cargo:rustc-link-lib=static=schemify");
}
