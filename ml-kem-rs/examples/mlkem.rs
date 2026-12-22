//! Outil en ligne de commande, ML-KEM-768, pour des essais à la main (par exemple avec OpenSSL).
//!   cargo run -q --release --example mlkem -- keygen public.der prive.bin
//!   cargo run -q --release --example mlkem -- graine <128 caractères hexa> public.der prive.bin
//!   cargo run -q --release --example mlkem -- encaps public.der chiffre.bin
//!   cargo run -q --release --example mlkem -- decaps prive.bin chiffre.bin
//!
//! La clé publique est écrite et lue au format DER d'OpenSSL ; la clé privée est au format brut de FIPS 203.

use ml_kem_rs::*;
use std::fs;

/// En-tête DER d'une clé publique ML-KEM-768 (SubjectPublicKeyInfo, OID 2.16.840.1.101.3.4.4.2).
const ENTETE: [u8; 22] = [
    0x30, 0x82, 0x04, 0xb2, 0x30, 0x0b, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x02, 0x03, 0x82,
    0x04, 0xa1, 0x00,
];

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn lire(chemin: &str) -> Vec<u8> {
    fs::read(chemin).unwrap_or_else(|e| panic!("lecture de {chemin} impossible : {e}"))
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    match a.iter().map(String::as_str).collect::<Vec<_>>().as_slice() {
        ["keygen", public, prive] => {
            let (ek, dk) = generate(ML_KEM_768);
            fs::write(public, [&ENTETE[..], ek.as_bytes()].concat()).unwrap();
            fs::write(prive, dk.as_bytes()).unwrap();
            println!("clé publique : {public} ({} octets)", ENTETE.len() + ek.as_bytes().len());
            println!("clé privée   : {prive} ({} octets)", dk.as_bytes().len());
        }
        ["graine", hexa, public, prive] => {
            let g: Vec<u8> = (0..hexa.len() / 2)
                .map(|i| u8::from_str_radix(&hexa[2 * i..2 * i + 2], 16).expect("graine : caractères hexadécimaux attendus"))
                .collect();
            assert_eq!(g.len(), 64, "graine : 64 octets attendus (d puis z), soit 128 caractères");
            let (ek, dk) = generate_from_seed(ML_KEM_768, &g[..32].try_into().unwrap(), &g[32..].try_into().unwrap());
            fs::write(public, [&ENTETE[..], ek.as_bytes()].concat()).unwrap();
            fs::write(prive, dk.as_bytes()).unwrap();
            println!("clé publique : {public} ({} octets)", ENTETE.len() + ek.as_bytes().len());
            println!("clé privée   : {prive} ({} octets)", dk.as_bytes().len());
        }
        ["encaps", public, chiffre] => {
            let der = lire(public);
            let brut = der.strip_prefix(&ENTETE[..]).unwrap_or(&der);
            let ek = EncapsulationKey::from_bytes(ML_KEM_768, brut).expect("clé publique ML-KEM-768 invalide");
            let (k, c) = ek.encapsulate();
            fs::write(chiffre, c.as_bytes()).unwrap();
            println!("chiffré : {chiffre} ({} octets)", c.as_bytes().len());
            println!("secret  : {}", hex(k.as_bytes()));
        }
        ["decaps", prive, chiffre] => {
            let dk = DecapsulationKey::from_bytes(ML_KEM_768, &lire(prive)).expect("clé privée ML-KEM-768 invalide");
            let c = Ciphertext::from_bytes(ML_KEM_768, &lire(chiffre)).expect("chiffré ML-KEM-768 invalide");
            println!("secret  : {}", hex(dk.decapsulate(&c).unwrap().as_bytes()));
        }
        _ => {
            eprintln!("usage :\n  mlkem keygen <public.der> <prive.bin>\n  mlkem graine <hexa> <public.der> <prive.bin>\n  mlkem encaps <public.der> <chiffre.bin>\n  mlkem decaps <prive.bin> <chiffre.bin>");
            std::process::exit(2);
        }
    }
}
