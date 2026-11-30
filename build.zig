//! `zig build`: writes sdk/lib/libschemify.a and sdk/lib/schemify_core.wasm, the C ABI over the
//! Zig SDK (sdk/zig/capi.zig). Both are committed, so a plugin in another language needs no Zig.
const std = @import("std");

pub fn build(b: *std.Build) void {
    const root: std.Build.Module.CreateOptions = .{
        .root_source_file = b.path("sdk/zig/capi.zig"),
        .target = b.resolveTargetQuery(.{ .cpu_arch = .wasm32, .os_tag = .freestanding }),
        .optimize = .ReleaseFast,
        .strip = true,
    };
    const lib = b.addLibrary(.{ .name = "schemify", .root_module = b.createModule(root) });
    lib.bundle_compiler_rt = true;
    const core = b.addExecutable(.{ .name = "schemify_core", .root_module = b.createModule(root) });
    core.entry = .disabled;
    core.rdynamic = true;
    core.import_memory = true;
    core.stack_size = 64 << 10;
    const to = b.getInstallStep();
    to.dependOn(&b.addInstallFileWithDir(lib.getEmittedBin(), .{ .custom = "../sdk/lib" }, "libschemify.a").step);
    to.dependOn(&b.addInstallFileWithDir(core.getEmittedBin(), .{ .custom = "../sdk/lib" }, "schemify_core.wasm").step);
    _ = b.addModule("schemify", .{ .root_source_file = b.path("sdk/zig/schemify.zig") });
}
