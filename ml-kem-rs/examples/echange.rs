//! Un échange de clé complet entre Alice et Bob, avec les tailles et les temps.
//!   cargo run --release --example echange

use ml_kem_rs::*;
use std::time::Instant;

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn main() {
    for p in [ML_KEM_512, ML_KEM_768, ML_KEM_1024] {
        println!("== {} ==", p.name);

        let (ek, dk) = generate(p);
        println!("Alice publie sa clé d'encapsulation : {} octets", ek.as_bytes().len());

        let (cle_bob, chiffre) = ek.encapsulate();
        println!("Bob renvoie un chiffré : {} octets", chiffre.as_bytes().len());

        let cle_alice = dk.decapsulate(&chiffre).expect("chiffré bien formé");
        println!("Clé de Bob   : {}", hex(cle_bob.as_bytes()));
        println!("Clé d'Alice  : {}", hex(cle_alice.as_bytes()));
        assert_eq!(cle_bob.as_bytes(), cle_alice.as_bytes());

        let n = 200;
        let t = Instant::now();
        for _ in 0..n {
            let _ = generate(p);
        }
        let g = t.elapsed() / n;
        let t = Instant::now();
        for _ in 0..n {
            let _ = ek.encapsulate();
        }
        let e = t.elapsed() / n;
        let t = Instant::now();
        for _ in 0..n {
            let _ = dk.decapsulate(&chiffre);
        }
        let d = t.elapsed() / n;
        println!("Temps moyen : génération {g:?}, encapsulation {e:?}, décapsulation {d:?}\n");
    }
}
