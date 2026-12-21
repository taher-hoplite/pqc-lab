//! Produit des cas déterministes pour outils/reference.py :
//!   cargo run --release --example controle | python outils/reference.py

use ml_kem_rs::*;

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn main() {
    let mut graine = [0u8; 32];
    for p in [ML_KEM_512, ML_KEM_768, ML_KEM_1024] {
        for i in 0..8u8 {
            // Graines différentes à chaque cas, dérivées par SHA3-256.
            graine = keccak::sha3_256(&[&graine, &[i]]);
            let d = keccak::sha3_256(&[&graine, b"d"]);
            let z = keccak::sha3_256(&[&graine, b"z"]);
            let m = keccak::sha3_256(&[&graine, b"m"]);
            let (ek, dk) = generate_from_seed(p, &d, &z);
            let (k, c) = ek.encapsulate_with(&m);
            println!(
                "{} {} {} {} {} {} {} {}",
                p.name, hex(&d), hex(&z), hex(&m), hex(ek.as_bytes()), hex(dk.as_bytes()), hex(c.as_bytes()), hex(k.as_bytes())
            );
        }
    }
}
