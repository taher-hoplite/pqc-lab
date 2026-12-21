use ml_kem_rs::*;
use std::hint::black_box;
use std::time::Instant;
fn t(nom: &str, n: u32, mut f: impl FnMut()) {
    for _ in 0..n / 10 { f(); }
    let t0 = Instant::now();
    for _ in 0..n { f(); }
    println!("{nom:<22} {:>8.2} µs", t0.elapsed().as_secs_f64() * 1e6 / n as f64);
}
fn main() {
    let seed = [7u8; 34];
    t("sample_ntt", 20000, || { black_box(codage::sample_ntt(black_box(&seed))); });
    let mut p = codage::sample_ntt(&seed);
    t("ntt", 50000, || { ntt::ntt(black_box(&mut p)); });
    t("ntt_inv", 50000, || { ntt::ntt_inv(black_box(&mut p)); });
    let q = codage::sample_ntt(&[8; 34]);
    t("multiply_ntts", 50000, || { black_box(ntt::multiply_ntts(black_box(&p), &q)); });
    let ek = vec![1u8; 1184];
    t("sha3_256 (1184 o)", 20000, || { black_box(keccak::sha3_256(&[black_box(&ek)])); });
    t("prf eta2", 50000, || { black_box(codage::prf(2, black_box(&[1; 32]), 0)); });
    let (e, d) = generate_from_seed(ML_KEM_768, &[1; 32], &[2; 32]);
    let (_, c) = e.encapsulate_with(&[3; 32]);
    t("keygen 768", 5000, || { black_box(generate_from_seed(ML_KEM_768, &[1; 32], &[2; 32])); });
    t("encaps 768", 5000, || { black_box(e.encapsulate_with(&[3; 32])); });
    t("decaps 768", 5000, || { black_box(d.decapsulate(&c).unwrap()); });
    t("ek from_bytes 768", 5000, || { black_box(EncapsulationKey::from_bytes(ML_KEM_768, e.as_bytes()).unwrap()); });
}
