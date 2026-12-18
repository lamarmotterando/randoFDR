console.log("envoiRando.js chargé");

import { chartProfil } from "./profilAltitude.js"

/* ✅ Clé Supabase supprimée — requêtes via dynamic-handler */

export function initEnvoi() {
  const btn = document.getElementById("btnEnvoyer");
  if (!btn) { console.warn("Bouton Envoyer introuvable"); return; }
  btn.addEventListener("click", envoyerRando);
  ["dateRando", "animateur"].forEach(id =>
    document.getElementById(id)?.addEventListener("change", majRattachement));
  majRattachement();
  /* Valeurs changées par le code (restauration auto, pré-remplissage, remise à zéro)
     sans événement « change » : on resynchronise l'encadré (aucun appel réseau si rien n'a changé) */
  setInterval(() => { if (cleRattachement() !== rattachement.cle) majRattachement(); }, 1000);
}

/* ══════════════════════════════════════
   POPUP STYLISÉ
══════════════════════════════════════ */
function afficherPopup({ icone, titre, message, couleur = "#c1440e", bouton = "OK", onClose }) {
  document.getElementById("envoi-popup")?.remove();

  /* Bandeau fixé en bas, sans fond assombri : le formulaire reste visible */
  const overlay = document.createElement("div");
  overlay.id = "envoi-popup";
  overlay.setAttribute("role", "status");
  overlay.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9999;display:flex;justify-content:center;padding:12px;padding-bottom:calc(12px + env(safe-area-inset-bottom));pointer-events:none;";

  const box = document.createElement("div");
  box.style.cssText = "pointer-events:auto;background:white;border-radius:14px;border-left:5px solid "+couleur+";padding:12px 14px;max-width:480px;width:100%;box-shadow:0 -4px 24px rgba(0,0,0,0.25);font-family:'Outfit',Arial,sans-serif;display:flex;align-items:center;gap:12px;";

  const ico = document.createElement("div");
  ico.style.cssText = "font-size:28px;flex-shrink:0;";
  ico.textContent = icone;
  box.appendChild(ico);

  const txt = document.createElement("div");
  txt.style.cssText = "flex:1;min-width:0;text-align:left;";
  const tit = document.createElement("div");
  tit.style.cssText = "font-size:16px;font-weight:700;color:"+couleur+";";
  tit.textContent = titre;
  txt.appendChild(tit);
  if (message) {
    const msg = document.createElement("div");
    msg.style.cssText = "font-size:13px;color:#2c1a0e;line-height:1.4;margin-top:2px;";
    msg.textContent = message;
    txt.appendChild(msg);
  }
  box.appendChild(txt);

  const btn = document.createElement("button");
  btn.textContent = bouton;
  btn.style.cssText = "flex-shrink:0;padding:9px 16px;background:linear-gradient(135deg,#c1440e,#f49d37);color:white;border:none;border-radius:8px;font-size:14px;font-weight:600;font-family:'Outfit',Arial,sans-serif;cursor:pointer;transform:none;box-shadow:none;";
  btn.addEventListener("click", () => { overlay.remove(); onClose && onClose(); });
  box.appendChild(btn);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

/* ══════════════════════════════════════
   COLLECTE DES DONNÉES
══════════════════════════════════════ */
/* Coût total + km A/R (ex. « 35.40 € · 118 km A/R ») : goanim lit les km sans dépendre du prix du km */
function coutsAvecKm(cout) {
  if (!cout) return "";
  const el = document.getElementById("distanceAR");
  const km = parseFloat(el ? (el.tagName === "INPUT" ? el.value : el.textContent) : "") || 0;
  return km > 0 ? `${cout} · ${Math.round(km)} km A/R` : cout;
}

function collecterFiche(profilPNG) {
  const val = id => document.getElementById(id)?.value?.trim() || "";
  const txt = id => document.getElementById(id)?.textContent?.trim() || "";

  return {
    date_rando:     val("dateRando")             || null,
    nom_rando:      val("nomRando")              || null,
    animateur:      val("animateur")             || null,
    parking_covoit: val("parkingCovoiturage") === "__autre__"
                    ? val("nouveauParking")
                    : val("parkingCovoiturage"),
    heure_rv:       val("heureRV")               || null,
    parking_depart: txt("parkingRandoAdresse")   || null,
    gps:            (() => {
                      const lat = txt("latParking");
                      const lon = txt("lonParking");
                      return (lat && lat !== "—" && lon && lon !== "—") ? lat + "," + lon : null;
                    })(),
    distance:       parseFloat(txt("distanceGPX"))  || parseFloat(val("distanceGPX_manuel"))  || null,
    denivele:       parseInt(txt("denivele"))        || parseInt(val("denivele_manuel"))        || null,
    duree:          txt("dureeMarche")              || val("dureeMarche_manuel")               || null,
    ibp:            parseInt(txt("ibp"))             || null,
    effort:         parseInt(txt("effort"))          || parseInt(val("effort_manuel"))          || null,
    technicite:     parseInt(val("technicite"))      || null,
    risque:         parseInt(val("risque"))           || null,
    couts:          coutsAvecKm(txt("coutTotal"))    || null,
    remarques:      val("remarques")                 || null,
    profil_png:     profilPNG                        || null,
    statut:         "publiée",
  };
}

/* ══════════════════════════════════════
   ENDPOINTS SUPABASE
══════════════════════════════════════ */
const HANDLER       = "https://whlxbfnmyqdflmxosfse.supabase.co/functions/v1/dynamic-handler";
const SEND_EMAIL     = "https://whlxbfnmyqdflmxosfse.supabase.co/functions/v1/send-email";
const UPDATE_FICHE   = "https://whlxbfnmyqdflmxosfse.supabase.co/functions/v1/update-fiche";
const PROFIL_FN      = "https://whlxbfnmyqdflmxosfse.supabase.co/functions/v1/profil";
/* ✅ send-email : Edge Function dédiée — l'email animateur est résolu côté serveur */
/* ✅ update-fiche : Edge Function dédiée — champs animateur uniquement, sans auth */

/* ══ CLÉ CLUB ══
   Transmise par l'iframe de la page membres Webnode : index.html#k=XXXX
   (le fragment # n'est jamais envoyé au serveur). Mémorisée pour la session
   au cas où le fragment disparaîtrait de l'URL. */
const CLE_CLUB = (() => {
  let k = "";
  try { k = new URLSearchParams(location.hash.slice(1)).get("k") || ""; } catch(e) {}
  try {
    if (k) sessionStorage.setItem("cle_club", k);
    else   k = sessionStorage.getItem("cle_club") || "";
  } catch(e) {}
  return k;
})();

async function callHandler(body) {
  const res = await fetch(HANDLER, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify({ ...body, cle_club: CLE_CLUB }),
  });
  if (res.status === 401) throw new Error("Clé club absente ou invalide — ouvrez le formulaire depuis l'espace membres du site");
  if (!res.ok) throw new Error(`Handler error: ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/* ══════════════════════════════════════
   RATTACHEMENT À UNE FICHE DU PLANNING
   L'animateur choisit lui-même la fiche à compléter (par son id) parmi
   SES randos du jour, ou « Nouvelle rando ». Plus aucune déduction à l'envoi.
══════════════════════════════════════ */
const rattachement = { cle: "", etat: "vide", fiches: [], idChoisi: null, confirme: "" };
/* etat : "vide" (date ou animateur manquant) | "chargement" | "ok" | "erreur" */

/* Même animateur = mêmes mots (ordre, accents, casse et ponctuation ignorés) */
const motsNom = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).sort().join(" ");
const memeAnimateur = (a, b) => !!motsNom(a) && motsNom(a) === motsNom(b);

const cleRattachement = () =>
  (document.getElementById("dateRando")?.value || "") + "|" + (document.getElementById("animateur")?.value || "");

async function majRattachement() {
  const date = document.getElementById("dateRando")?.value || "";
  const anim = document.getElementById("animateur")?.value || "";
  const cle  = date + "|" + anim;
  rattachement.cle = cle;
  rattachement.fiches = []; rattachement.idChoisi = null; rattachement.confirme = "";
  if (!date || !anim) { rattachement.etat = "vide"; afficherRattachement(); return; }
  rattachement.etat = "chargement"; afficherRattachement();
  try {
    const rows = await callHandler({
      action: "getFiches", select: "id,nom_rando,animateur,type,statut",
      filters: "date_rando=eq." + date, order: "id.asc",
    });
    if (rattachement.cle !== cle) return;                       // réponse périmée
    if (!Array.isArray(rows)) throw new Error("réponse invalide");
    rattachement.fiches = rows.filter(r =>
      (r.type || "rando") === "rando" &&                       // ni « Autres » (CA…) ni séjours
      (r.statut || "") !== "annulée" &&
      memeAnimateur(r.animateur, anim));                        // uniquement SES randos
    rattachement.idChoisi = rattachement.fiches.length ? rattachement.fiches[0].id : null;
    rattachement.etat = "ok";
  } catch(e) {
    if (rattachement.cle !== cle) return;
    console.warn("[Rattachement] planning non vérifié :", e.message);
    rattachement.etat = "erreur";
  }
  afficherRattachement();
}

function afficherRattachement() {
  const box = document.getElementById("rattachementFiche");
  if (!box) return;
  box.replaceChildren();
  box.className = "rattachement";
  const ligne = (cls, texte) => { const d = document.createElement("div"); d.className = cls; d.textContent = texte; box.appendChild(d); return d; };

  if (rattachement.etat === "vide") { box.style.display = "none"; return; }
  box.style.display = "block";

  if (rattachement.etat === "chargement") {
    box.classList.add("neutre"); ligne("r-info", "⏳ Vérification du planning…"); return;
  }
  if (rattachement.etat === "erreur") {
    box.classList.add("erreur");
    ligne("r-titre", "⚠️ Impossible de vérifier le planning");
    ligne("r-info", "L'envoi est bloqué tant que le planning n'a pas pu être vérifié.");
    const b = document.createElement("button"); b.type = "button"; b.textContent = "🔄 Réessayer";
    b.addEventListener("click", majRattachement); box.appendChild(b);
    return;
  }
  if (!rattachement.fiches.length) {
    box.classList.add("neutre");
    ligne("r-titre", "ℹ️ Aucune rando prévue à votre nom ce jour");
    ligne("r-info", "Pas d'inquiétude : votre rando sera ajoutée au planning à l'envoi. "
      + "Si elle devait déjà y figurer, vérifiez la date et votre nom.");
    return;
  }
  ligne("r-titre", "📅 Rando prévue au planning ce jour");
  ligne("r-info r-expl", "Cette rando est déjà programmée à votre nom. Laissez-la cochée : "
    + "votre feuille de route complétera sa fiche, sans créer de doublon.");
  const info = document.createElement("div"); info.className = "r-info";
  const majInfo = () => info.textContent = rattachement.idChoisi
    ? "✔ À l'envoi : la fiche du planning sera complétée."
    : "✔ À l'envoi : une nouvelle rando sera ajoutée au planning.";
  const option = (id, texte, aide) => {
    const l = document.createElement("label"); l.className = "r-opt";
    const r = document.createElement("input"); r.type = "radio"; r.name = "rattachement";
    r.checked = rattachement.idChoisi === id;
    r.addEventListener("change", () => { rattachement.idChoisi = id; rattachement.confirme = ""; majInfo(); });
    const t = document.createElement("span"); t.textContent = texte;
    if (aide) { const a = document.createElement("small"); a.className = "r-aide"; a.textContent = aide; t.append(document.createElement("br"), a); }
    l.append(r, t); box.appendChild(l);
  };
  rattachement.fiches.forEach(f => option(f.id, f.nom_rando || "(sans nom)"));
  option(null, "Nouvelle rando (pas au planning)",
    "Uniquement si cette feuille de route concerne une autre rando que celle ci-dessus.");
  box.appendChild(info); majInfo();
}

/* Avant l'envoi : planning vérifié pour la date + l'animateur actuels, et choix confirmé */
async function verifierRattachement() {
  if (rattachement.cle !== cleRattachement() || rattachement.etat !== "ok") {
    await majRattachement();
    if (rattachement.etat === "ok" && rattachement.fiches.length) {
      /* Le choix vient d'apparaître : l'animateur doit le voir avant d'envoyer */
      afficherPopup({ icone: "📅", titre: "Vérifiez la rando choisie",
        message: "Une rando prévue à votre nom a été trouvée. Vérifiez le choix sous l'animateur, puis cliquez à nouveau sur Envoyer.", bouton: "OK" });
      document.getElementById("rattachementFiche")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
  }
  if (rattachement.etat !== "ok") {
    afficherPopup({ icone: "⚠️", titre: "Planning non vérifié",
      message: "Impossible de vérifier le planning, réessayez.", bouton: "OK" });
    return false;
  }
  if (rattachement.fiches.length && rattachement.idChoisi === null && rattachement.confirme !== rattachement.cle) {
    /* Confirmation par un 2e clic (pas de confirm() : il peut être bloqué dans l'iframe Webnode) */
    const noms = rattachement.fiches.map(f => "« " + (f.nom_rando || "sans nom") + " »").join(", ");
    rattachement.confirme = rattachement.cle;
    afficherPopup({ icone: "⚠️", titre: "Créer une nouvelle rando ?",
      message: `Vous avez déjà ${noms} au planning ce jour. Pour la compléter, cochez-la. `
             + "Pour créer quand même une nouvelle rando, cliquez à nouveau sur Envoyer.", bouton: "OK" });
    return false;
  }
  return true;
}

/* Après création : retrouver la nouvelle fiche par sa clé unique (date + nom + animateur) */
async function idFicheCreee(fiche) {
  const rows = await callHandler({
    action: "getFiches", select: "id,nom_rando,animateur",
    filters: "date_rando=eq." + fiche.date_rando, order: "id.desc",
  });
  const f = (rows || []).find(r => r.nom_rando === fiche.nom_rando && r.animateur === fiche.animateur);
  return f ? f.id : null;
}

/* ══════════════════════════════════════
   SAUVEGARDE SUPABASE (indépendante)
══════════════════════════════════════ */
async function sauvegarderFiche(fiche) {
  try {
    const idExistant = rattachement.idChoisi;   // choisi par l'animateur, null = nouvelle fiche

    if (idExistant) {
      /* ✅ PATCH — filtrer les valeurs null pour ne pas écraser
         les données prévisionnelles déjà en base
         (ex: heure_rv, itineraire saisis dans planning_gestion) */
      const patch = Object.fromEntries(
        Object.entries(fiche).filter(([, v]) => v !== null && v !== "" && v !== undefined)
      );
      /* Toujours forcer le statut et profil_png même si null */
      patch.statut = fiche.statut || "publiée";
      if (fiche.profil_png) patch.profil_png = fiche.profil_png;

      /* ✅ update-fiche — Edge Function dédiée avec liste blanche des champs */
      const resUpd = await fetch(UPDATE_FICHE, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ id: idExistant, fiche: patch, cle_club: CLE_CLUB })
      });
      if (!resUpd.ok) throw new Error("update-fiche HTTP " + resUpd.status);
      console.log("[Supabase] Fiche prévisionnelle mise à jour ✅ id:", idExistant);
      fiche._id = idExistant;
      return true;
    } else {
      /* POST — aucune fiche prévisionnelle, création complète */
      await callHandler({ action: "saveFiche", fiche });
      console.log("[Supabase] Nouvelle fiche créée ✅");
      fiche._id = await idFicheCreee(fiche).catch(() => null);
      return true;
    }
  } catch(e) {
    console.warn("[Supabase] Erreur réseau sauvegarde:", e.message);
    return false;
  }
}
/* ══════════════════════════════════════
   SAUVEGARDE DU PROFIL INTERACTIF (best-effort, ne bloque jamais l'envoi)
   Points {d,a,s} stockés dans fiches.profil_data via la fonction "profil"
══════════════════════════════════════ */
async function sauvegarderProfilData(fiche) {
  try {
    /* profilExportBase64 est remis à null par la réinitialisation du formulaire : évite d'envoyer un profil périmé */
    if (!window.profilData || !window.profilExportBase64) return;
    const id = fiche._id;
    if (!id) { console.warn("[profil] id fiche introuvable — profil interactif non enregistré"); return; }
    const res = await fetch(PROFIL_FN, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ action: "save", id, profil_data: window.profilData, cle_club: CLE_CLUB })
    });
    if (!res.ok) throw new Error("profil HTTP " + res.status);
    console.log("[profil] ✅ profil interactif enregistré id:", id);
  } catch(e) {
    console.warn("[profil] non enregistré :", e.message);
  }
}

/* ══════════════════════════════════════
   ENVOI EMAIL (indépendant)
══════════════════════════════════════ */
async function envoyerEmail(resume, profilPNG) {
  try {
    /* ✅ send-email — l'email est résolu côté serveur depuis le nom animateur
       emailUser n'est plus transmis au serveur (fin de la faille sendEmail) */
    const nomAnimateur = document.getElementById("animateur")?.value?.trim() || "";
    const res  = await fetch(SEND_EMAIL, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ resume, nomAnimateur, profilPNG, cle_club: CLE_CLUB })
    });
    const data = await res.json();
    console.log("[Email] réponse:", data);
    return data?.success === true;
  } catch(e) {
    console.warn("[Email] Erreur réseau:", e.message);
    return false;
  }
}

/* ══════════════════════════════════════
   MISE À JOUR GOOGLE CALENDAR
   Met à jour l'événement existant (créé dans planning_gestion)
   en le retrouvant par date — évite le doublon.
══════════════════════════════════════ */
async function mettreAJourCalendar(fiche) {
  const val = id => document.getElementById(id)?.value?.trim() || "";
  const txt = id => document.getElementById(id)?.textContent?.trim() || "";

  // Calcul coût covoit 4 et 5 personnes
  const coutTotalStr = txt("coutTotal").replace(/[^\d.,]/g, "").replace(",", ".");
  const coutTotal    = parseFloat(coutTotalStr) || 0;
  const covoit4      = coutTotal > 0 ? (coutTotal / 4).toFixed(2) + " €" : "";
  const covoit5      = coutTotal > 0 ? (coutTotal / 5).toFixed(2) + " €" : "";

  const ficheCalendar = {
    dateRando:     fiche.date_rando     || "",
    dateRandoOld:  fiche.date_rando     || "",   // même date = recherche de l'event existant
    nomRando:      fiche.nom_rando      || "",
    animateur:     fiche.animateur      || "",
    tel:           "",
    heureRV:       fiche.heure_rv       || "",
    parking:       fiche.parking_covoit || "",
    parkingDepart: fiche.parking_depart || "",
    gps:           fiche.gps            || "",
    distance:      fiche.distance       ? String(fiche.distance) : "",
    denivele:      fiche.denivele       ? String(fiche.denivele) : "",
    duree:         fiche.duree          || "",
    ibp:           fiche.ibp            ? String(fiche.ibp)     : "",
    effort:        fiche.effort         ? String(fiche.effort)  : "",
    technicite:    fiche.technicite     ? String(fiche.technicite) : "",
    risque:        fiche.risque         ? String(fiche.risque)  : "",
    couts:         fiche.couts          || "",
    covoit4,
    covoit5,
    profilUrl:     "",
  };

  try {
    const res = await fetch(
      HANDLER,
      {
        method: "POST",
        headers: {
          "Content-Type":  "application/json"
        },
        body: JSON.stringify({ action: "calendarUpdate", id: fiche._id || undefined, fiche: ficheCalendar, cle_club: CLE_CLUB })
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      console.warn("[Calendar update] Échec:", res.status, JSON.stringify(data));
      return false;
    }
    console.log("[Calendar update] OK ✅");
    return true;
  } catch(e) {
    console.warn("[Calendar update] Erreur réseau:", e.message);
    return false;
  }
}

/* ══════════════════════════════════════
   ENVOI PRINCIPAL
══════════════════════════════════════ */
async function envoyerRando() {
  console.log("envoyerRando déclenché");

  if (window._validerFormulaire && !window._validerFormulaire()) return;

  const resume    = document.getElementById("resumeRando")?.textContent.trim();

  if (!resume) {
    afficherPopup({ icone:"📋", titre:"Résumé manquant", message:"Veuillez générer le résumé avant l'envoi.", bouton:"OK" });
    return;
  }

  if (!(await verifierRattachement())) return;

  const btnEnvoyer = document.getElementById("btnEnvoyer");
  if (btnEnvoyer) { btnEnvoyer.disabled = true; btnEnvoyer.textContent = "⏳ Envoi en cours…"; }

  try {
    /* Récupération du profil */
    let profilPNG = null;
    if (window.profilExportBase64) {
      profilPNG = window.profilExportBase64;
    } else if (chartProfil) {
      profilPNG = chartProfil.toBase64Image();
    }

    /* Collecte unique de la fiche */
    const fiche = collecterFiche(profilPNG);

    /* ── 2 opérations en parallèle :
       1) Email via Edge Function
       2) Sauvegarde Supabase ── */
    const [emailOk, saveOk] = await Promise.all([
      envoyerEmail(resume, profilPNG),
      sauvegarderFiche(fiche),
    ]);

    /* Profil interactif : après la sauvegarde de la fiche (l'id doit exister) */
    if (saveOk) await sauvegarderProfilData(fiche);

    /* Mise à jour Calendar (event existant retrouvé par date) : APRÈS la fiche et le tracé,
       pour que dynamic-handler voie le tracé GPX et pose le lien « Carte de suivi » */
    const calOk = await mettreAJourCalendar(fiche);

    console.log("[Résultat] email:", emailOk, "calendar:", calOk, "supabase:", saveOk);

    /* La fiche existe désormais : le prochain envoi doit revérifier le planning */
    rattachement.cle = "";
    majRattachement();

    /* Message selon résultat email + supabase (Google Calendar est best-effort) */
    if (emailOk && saveOk) {
      afficherPopup({
        icone: "✅", titre: "Fiche envoyée !",
        message: calOk
          ? "Email envoyé, fiche archivée et événement Google Calendar mis à jour."
          : "Email envoyé et fiche archivée. (Google Calendar non mis à jour — l'événement sera créé manuellement si absent.)",
        couleur: "#2a7a2a", bouton: "Super !",
        onClose: () => { window._effacerSauvegarde && window._effacerSauvegarde(); }
      });
    } else if (emailOk && !saveOk) {
      afficherPopup({
        icone: "📧", titre: "Email envoyé",
        message: "Email envoyé mais l'archivage dans l'historique a échoué.",
        couleur: "#2a7a2a", bouton: "OK",
        onClose: () => { window._effacerSauvegarde && window._effacerSauvegarde(); }
      });
    } else if (!emailOk && saveOk) {
      afficherPopup({
        icone: "⚠️", titre: "Fiche archivée",
        message: "Fiche sauvegardée dans l'historique mais l'envoi email a échoué. Réessayez l'envoi.",
        couleur: "#856404", bouton: "OK"
      });
    } else {
      afficherPopup({
        icone: "❌", titre: "Erreur",
        message: "L'envoi email et l'archivage ont échoué. Vérifiez votre connexion et réessayez.",
        bouton: "Fermer"
      });
    }

  } catch (err) {
    console.error("Erreur JS :", err);
    afficherPopup({
      icone: "⚠️", titre: "Erreur inattendue",
      message: err.message, bouton: "Fermer"
    });
  } finally {
    if (btnEnvoyer) { btnEnvoyer.disabled = false; btnEnvoyer.textContent = "✉️ Envoyer"; }
  }
}
