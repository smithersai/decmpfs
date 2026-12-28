use decmpfs::Gate;
use std::{hint::black_box, time::Instant};

fn main() {
    let gate = Gate::default();
    for prefix in ["", "node_modules/example/build/Release/"] {
        let paths: Vec<_> = (0..1024)
            .map(|i| {
                let ext = ["node", "js", "node.map", "json"][i % 4];
                format!("{prefix}module-{i}.{ext}")
            })
            .collect();
        let scan = || {
            let mut hits = 0;
            for (i, path) in paths.iter().enumerate() {
                let matched = gate.matches(black_box(path), 65536);
                assert_eq!(matched, i % 4 == 0, "{path}");
                hits += usize::from(matched);
            }
            assert_eq!(hits, 256);
        };
        scan();
        let mut samples = [0; 9];
        for sample in &mut samples {
            let start = Instant::now();
            for _ in 0..32 {
                scan();
            }
            *sample = start.elapsed().as_nanos() / 32;
        }
        samples.sort_unstable();
        println!(
            "prefix={prefix:?} paths={} median_ns={} samples_ns={samples:?}",
            paths.len(),
            samples[4]
        );
    }
    #[cfg(target_os = "linux")]
    if let Ok(status) = std::fs::read_to_string("/proc/self/status") {
        if let Some(peak) = status.lines().find(|line| line.starts_with("VmHWM:")) {
            println!("{peak}");
        }
    }
}
