//! Every solver is held to a known answer. Set BENCH_PROOF to a file to collect the results.
use std::io::Write;
pub fn known(solver: &str, case: &str, got: f64, want: f64, tol: f64, source: &str) {
    let off = if want.abs() > 1e-12 { (got - want) / want } else { got - want };
    if let Ok(p) = std::env::var("BENCH_PROOF") {
        let mut f = std::fs::OpenOptions::new().create(true).append(true).open(p).unwrap();
        let _ = f.write_all(format!("{{\"solver\":\"{solver}\",\"case\":\"{case}\",\"got\":{got:.6},\"want\":{want:.6},\"off\":{off:.5},\"allow\":{tol},\"source\":\"{source}\"}}\n").as_bytes());
    }
    println!("{solver:10} {case:58} got {got:12.5} want {want:12.5} off {:+.2}%", off * 100.0);
    assert!(off.abs() <= tol, "{solver}: {case}: got {got}, want {want}, off by {:.2}% (allowed {:.2}%)", off * 100.0, tol * 100.0);
}
/// How many seconds this test has worked. A clock on the wall also counts what other programs take, so on a busy computer it fails what's quick enough.
#[allow(dead_code)]
pub fn worked() -> f64 {
    #[repr(C)]
    struct Time {
        s: i64,
        ns: i64,
    }
    unsafe extern "C" {
        fn clock_gettime(which: i32, to: *mut Time) -> i32;
    }
    let mut t = Time { s: 0, ns: 0 };
    let ok = unsafe { clock_gettime(if cfg!(target_os = "macos") { 16 } else { 3 }, &mut t) };
    assert!(ok == 0, "no such clock here");
    t.s as f64 + t.ns as f64 * 1e-9
}
