//! Interopérabilité avec OpenSSL 3.5, implémentation indépendante d'ML-KEM.
//!   cargo run --release --example interop_openssl
//!
//! Quatre vérifications sur ML-KEM-768, répétées sur des graines tirées par OpenSSL :
//!   1. même graine : même clé publique des deux côtés ;
//!   2. ml-kem-rs encapsule, OpenSSL décapsule : même secret ;
//!   3. OpenSSL encapsule, ml-kem-rs décapsule : même secret ;
//!   4. chiffré modifié : les deux renvoient la même valeur de rejet implicite.

use ml_kem_rs::*;
use std::fs;
use std::path::PathBuf;
use std::process::{Command, Stdio};

/// En-tête DER d'une clé publique ML-KEM-768 (SubjectPublicKeyInfo, OID 2.16.840.1.101.3.4.4.2).
const ENTETE: [u8; 22] = [
    0x30, 0x82, 0x04, 0xb2, 0x30, 0x0b, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x02, 0x03, 0x82,
    0x04, 0xa1, 0x00,
];
const TOURS: usize = 20;

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn openssl(args: &[&str]) {
    let s = Command::new("openssl").args(args).stdin(Stdio::null()).output().expect("openssl introuvable dans le PATH");
    if !s.status.success() {
        panic!("openssl {:?} : {}", args, String::from_utf8_lossy(&s.stderr));
    }
}

fn main() {
    let dir = std::env::temp_dir().join("ml-kem-rs-openssl");
    fs::create_dir_all(&dir).unwrap();
    let f = |n: &str| -> PathBuf { dir.join(n) };
    let s = |p: &PathBuf| p.to_str().unwrap().to_string();
    let (graine, prive, public, ct, k, bad) = (f("graine.bin"), f("prive.pem"), f("public.der"), f("ct.bin"), f("k.bin"), f("bad.bin"));

    let v = Command::new("openssl").arg("version").output().expect("openssl introuvable dans le PATH");
    println!("Référence : {}", String::from_utf8_lossy(&v.stdout).trim());
    println!("ML-KEM-768, {TOURS} tours\n");

    let mut ok = [0usize; 4];
    for tour in 0..TOURS {
        // 1. Même graine, même clé publique.
        openssl(&["rand", "-out", &s(&graine), "64"]);
        let g = fs::read(&graine).unwrap();
        let (d, z): ([u8; 32], [u8; 32]) = (g[..32].try_into().unwrap(), g[32..].try_into().unwrap());
        openssl(&["genpkey", "-algorithm", "ML-KEM-768", "-pkeyopt", &format!("hexseed:{}", hex(&g)), "-out", &s(&prive)]);
        openssl(&["pkey", "-in", &s(&prive), "-pubout", "-outform", "DER", "-out", &s(&public)]);
        let der = fs::read(&public).unwrap();
        assert_eq!(der[..22], ENTETE, "en-tête DER inattendu");
        let (ek, dk) = generate_from_seed(ML_KEM_768, &d, &z);
        let t1 = ek.as_bytes() == &der[22..];

        // 2. ml-kem-rs encapsule, OpenSSL décapsule.
        let (k_rs, c) = ek.encapsulate();
        fs::write(&ct, c.as_bytes()).unwrap();
        openssl(&["pkeyutl", "-decap", "-inkey", &s(&prive), "-in", &s(&ct), "-secret", &s(&k)]);
        let k_dec = fs::read(&k).unwrap();
        let t2 = k_dec == k_rs.as_bytes();

        // 3. OpenSSL encapsule, ml-kem-rs décapsule.
        openssl(&["pkeyutl", "-encap", "-pubin", "-inkey", &s(&public), "-keyform", "DER", "-out", &s(&ct), "-secret", &s(&k)]);
        let c2 = Ciphertext::from_bytes(ML_KEM_768, &fs::read(&ct).unwrap()).unwrap();
        let k_ossl = fs::read(&k).unwrap();
        let t3 = dk.decapsulate(&c2).unwrap().as_bytes() == k_ossl.as_slice();

        // 4. Chiffré modifié d'un bit : même rejet implicite des deux côtés.
        let mut b = c.as_bytes().to_vec();
        let i = (tour * 53) % b.len();
        b[i] ^= 1;
        fs::write(&bad, &b).unwrap();
        openssl(&["pkeyutl", "-decap", "-inkey", &s(&prive), "-in", &s(&bad), "-secret", &s(&k)]);
        let rej_rs = dk.decapsulate(&Ciphertext::from_bytes(ML_KEM_768, &b).unwrap()).unwrap();
        let t4 = fs::read(&k).unwrap() == rej_rs.as_bytes() && rej_rs.as_bytes() != k_rs.as_bytes();

        if tour == 0 {
            println!("Exemple, tour 1 :");
            println!("  clé publique ml-kem-rs : {}…", &hex(ek.as_bytes())[..32]);
            println!("  clé publique OpenSSL   : {}…", &hex(&der[22..])[..32]);
            println!("  secret ml-kem-rs       : {}", hex(k_rs.as_bytes()));
            println!("  secret OpenSSL         : {}\n", hex(&k_dec));
        }
        for (i, t) in [t1, t2, t3, t4].into_iter().enumerate() {
            ok[i] += t as usize;
        }
    }

    let noms = [
        "1. Même graine, même clé publique",
        "2. ml-kem-rs encapsule, OpenSSL décapsule",
        "3. OpenSSL encapsule, ml-kem-rs décapsule",
        "4. Chiffré modifié, même rejet implicite",
    ];
    for (n, o) in noms.iter().zip(ok) {
        println!("{n:<44} {o}/{TOURS} {}", if o == TOURS { "OK" } else { "ÉCHEC" });
    }
    let _ = fs::remove_dir_all(&dir);
    assert!(ok.iter().all(|&o| o == TOURS), "au moins une vérification a échoué");
}
