<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/SocketDev/decmpfs/main/assets/repo/brand/decmpfs-combomark-dark.svg">
    <img alt="decmpfs — by socket labs" src="https://raw.githubusercontent.com/SocketDev/decmpfs/main/assets/repo/brand/decmpfs-combomark-light.svg" width="360">
  </picture>
</p>

![coverage score](https://raw.githubusercontent.com/SocketDev/decmpfs/main/assets/coverage-score.svg) [![Socket Badge](https://badge.socket.dev/cargo/package/decmpfs)](https://socket.dev/cargo/package/decmpfs)

Apply the operating system's **transparent per-file filesystem compression** to a
file — smaller on disk, byte-identical on read, decompressed by the kernel at
near-native speed. macOS APFS (decmpfs/LZVN), Linux btrfs (zstd→lzo→zlib), Windows
NTFS (LZNT1).

Disk-heavy artifacts (native addons, bundled binaries, package stores) compress
40–60% with the compression the OS already ships, but every runtime writes them
uncompressed and no portable API exists to fix that. decmpfs is that API:

- **One pass.** `compress_bytes` writes bytes straight to an OS-compressed file —
  never write-then-recompress.
- **Compression outcomes.** On success, `compress_bytes` and `compress_file`
  return an `Outcome`. Its variants are `Compressed`, `NoGain` (incompressible
  or sub-cluster), `AlreadyCompressed`, `Unsupported` (ext4, xfs, ZFS, ReFS,
  FAT, tmpfs, network mounts), and `Skipped` (permission, lock, gate).
  `Err` is reserved for genuine I/O failures.
- **Best-effort compression preservation.** `copy_file` tries to clone the file
  (macOS `clonefile`, Linux `FICLONE`). If it can't clone a compressed source,
  it tries to recompress the copy. Check the returned `CopyOutcome` to see
  whether the copy is compressed. On macOS, Node's `fs.copyFile` uses libuv,
  which lacks a `clonefile` path. `COPYFILE_FICLONE` falls back to a byte
  copy and `COPYFILE_FICLONE_FORCE` throws `ENOSYS`.
- **Speed-first codecs** — a file is written once, read on load: LZVN on macOS,
  zstd→lzo→zlib on btrfs, LZNT1 on NTFS (survives a reinstall's open-for-write,
  unlike WOF).

## Install

```sh
cargo add decmpfs
```

```sh
npm install decmpfs
```

The core crate is dependency-light (`libc` / `windows-sys` only). The optional
`addon` feature pulls `zstd` + `sha2` to unwrap a napi `--compress` hybrid `.node`
back to the raw addon before compressing.

## Usage

Rust:

```rust
use decmpfs::{compress_bytes, compress_file, copy_file, try_clone_file, CopyOutcome, Gate};

// Write `content` straight to an OS-compressed file (single pass).
let outcome = compress_bytes(path, &content, &Gate::any())?;

// Or compress a file that already exists, in place.
let outcome = compress_file(path)?;

match copy_file(src, dest)? {
    CopyOutcome::Cloned { compressed } => println!("Cloned (compressed = {compressed})"),
    CopyOutcome::CopiedCompressed { before, after } => {
        println!("Recompressed from {before} to {after} bytes");
    }
    CopyOutcome::CopiedPlain { skipped: Some(reason) } => {
        eprintln!("Copied plain because recompression was skipped ({reason:?})");
    }
    CopyOutcome::CopiedPlain { skipped: None } => println!("Copied plain"),
}

// To handle the fallback yourself, call try_clone_file instead of copy_file.
let cloned = try_clone_file(src, other_dest)?;
```

A successful copy can leave an uncompressed file even when the source was
compressed. `CopiedPlain` carries `Some(reason)` when recompression was skipped.
`None` can mean the source was plain or the destination didn't support
compression.

Use a `Gate` to select files by glob, size, or both.

```rust
let gate = Gate::new(Some("**/*.node"), Some(">= 1MB"))?;
```

Node — an N-API binding in [`napi/`](napi/), async + `Sync` variants of each:

- `writeDecmpfsFile(path, data)` — `fs.writeFile`-shaped, atomic by default,
  lands the bytes already compressed.
- `copyDecmpfsFile(src, dest, { force, errorOnExist })` — `fs.cp`-shaped
  copy with best-effort compression preservation.
- `copyFile(src, dest, mode)` — `fsPromises.copyFile` signature, including
  `COPYFILE_EXCL` / `COPYFILE_FICLONE` / `COPYFILE_FICLONE_FORCE`, backed by the
  clone-first copy libuv lacks on macOS.

## Development

```sh
pnpm install           # wires git hooks (core.hooksPath -> .git-hooks)
pnpm run lint          # rustfmt over modified files (--fix to rewrite)
pnpm run check         # fmt --check + clippy -D warnings + version parity
pnpm run coverage      # production coverage (pins nightly for #[coverage(off)])
cargo test --workspace
pnpm --prefix napi/decmpfs test
```

Pre-commit runs the staged-scoped lint (fast); pre-push runs the full check
plus the crate tests. The napi addon rebuilds with `pnpm run build` in
`napi/decmpfs/`. Coverage runs via `pnpm run coverage`, which pins a nightly
toolchain (the test modules are marked `#[coverage(off)]` so the number reflects
production code) and fails loud if nightly or its `llvm-tools` are missing; the
badge (`assets/coverage-score.svg`) is regenerated from that output.

## License

MIT
