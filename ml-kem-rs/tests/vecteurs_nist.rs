//! Vérification avec les vecteurs de test officiels du NIST (ACVP).
//!
//! Les vecteurs ne sont pas inclus dans le dépôt : voir README, section
//! « Vecteurs du NIST », pour les télécharger et les convertir avec
//! `outils/acvp_vers_txt.py`. Sans le fichier `tests/vecteurs/nist.txt`,
//! ce test le signale et ne vérifie rien.

use ml_kem_rs::*;

fn unhex(s: &str) -> Vec<u8> {
    assert!(s.len() % 2 == 0, "hexadécimal de longueur impaire");
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}

fn jeu(nom: &str) -> Params {
    match nom {
        "ML-KEM-512" => ML_KEM_512,
        "ML-KEM-768" => ML_KEM_768,
        "ML-KEM-1024" => ML_KEM_1024,
        _ => panic!("jeu inconnu : {nom}"),
    }
}

fn arr32(v: &[u8]) -> [u8; 32] {
    v.try_into().expect("32 octets attendus")
}

#[test]
fn vecteurs_nist() {
    let chemin = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/vecteurs/nist.txt");
    let Ok(texte) = std::fs::read_to_string(chemin) else {
        eprintln!("vecteurs du NIST absents ({chemin}) : test non effectué, voir le README");
        return;
    };
    let (mut kg, mut en, mut de, mut ck) = (0, 0, 0, 0);
    for (num, ligne) in texte.lines().enumerate() {
        let f: Vec<&str> = ligne.split_whitespace().collect();
        if f.is_empty() {
            continue;
        }
        let p = jeu(f[1]);
        let ctx = format!("ligne {} ({} {})", num + 1, f[0], f[1]);
        match f[0] {
            "keygen" => {
                let (ek, dk) = generate_from_seed(p, &arr32(&unhex(f[2])), &arr32(&unhex(f[3])));
                assert_eq!(ek.as_bytes(), &unhex(f[4])[..], "ek, {ctx}");
                assert_eq!(dk.as_bytes(), &unhex(f[5])[..], "dk, {ctx}");
                kg += 1;
            }
            "encaps" => {
                let ek = EncapsulationKey::from_bytes(p, &unhex(f[2])).expect(&ctx);
                let (k, c) = ek.encapsulate_with(&arr32(&unhex(f[3])));
                assert_eq!(c.as_bytes(), &unhex(f[4])[..], "c, {ctx}");
                assert_eq!(&k.as_bytes()[..], &unhex(f[5])[..], "k, {ctx}");
                en += 1;
            }
            "decaps" => {
                let dk = DecapsulationKey::from_bytes(p, &unhex(f[3])).expect(&ctx);
                let c = Ciphertext::from_bytes(p, &unhex(f[4])).expect(&ctx);
                // Chiffré valide (ok = 1) ou trafiqué (ok = 0) : dans les deux
                // cas, la clé renvoyée doit être celle du NIST (pour un chiffré
                // trafiqué, c'est la clé de rejet implicite J(z ‖ c)).
                let k = dk.decapsulate(&c).expect(&ctx);
                assert_eq!(&k.as_bytes()[..], &unhex(f[5])[..], "k, {ctx}");
                de += 1;
            }
            "ekcheck" => {
                let ok = EncapsulationKey::from_bytes(p, &unhex(f[3])).is_ok();
                assert_eq!(ok, f[2] == "1", "vérification de ek, {ctx}");
                ck += 1;
            }
            "dkcheck" => {
                let ok = DecapsulationKey::from_bytes(p, &unhex(f[3])).is_ok();
                assert_eq!(ok, f[2] == "1", "vérification de dk, {ctx}");
                ck += 1;
            }
            autre => panic!("type de cas inconnu : {autre}"),
        }
    }
    eprintln!("vecteurs du NIST : {kg} génération, {en} encapsulation, {de} décapsulation, {ck} vérifications de clé, tous corrects");
    assert!(kg + en + de + ck > 0, "fichier de vecteurs vide");
}
