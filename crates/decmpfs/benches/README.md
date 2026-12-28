# Install gate benchmark

Run `cargo bench --locked -p decmpfs --bench gate` at the workspace root.
One scan applies the public default gate to 1,024 package files. Compare
top-level files with nested build outputs. Each scan checks every decision,
including 256 matches and 768 other extensions or source maps. No filesystem
compression support is required.

After a warm-up, nine samples each average 32 scans. Compare the median and
range in nanoseconds per scan on the same machine and toolchain. Linux also
reports peak resident memory for the whole process when procfs exposes VmHWM.
