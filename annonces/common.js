/* Clé club : lue dans #k= (iframe de la zone membres Webnode), gardée pour la session,
   envoyée à Supabase dans l'en-tête x-cle-club et vérifiée par les règles RLS. */
const CLE_CLUB = (() => {
  let k = "";
  try { k = new URLSearchParams(location.hash.slice(1)).get("k") || ""; } catch (e) {}
  try {
    if (k) sessionStorage.setItem("cle_club", k);
    else k = sessionStorage.getItem("cle_club") || "";
  } catch (e) {}
  return k;
})();

const db = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY,
  { global: { headers: { "x-cle-club": CLE_CLUB } } });

/* Pages membres : sans clé, affiche un message au lieu du contenu. Renvoie false si bloqué. */
function exigerMembre() {
  if (CLE_CLUB) {
    // garde la clé dans les liens internes (utile si sessionStorage est bloqué dans l'iframe)
    document.querySelectorAll("a[href$='.html']").forEach(a => a.href = a.getAttribute("href") + "#k=" + encodeURIComponent(CLE_CLUB));
    return true;
  }
  document.querySelector("main").replaceChildren(el("p", { class: "message erreur" },
    "Accès réservé aux membres de La Marmotte : ouvrez les petites annonces depuis l'espace membres du site."));
  return false;
}

/* Recadre une photo au format 4:3 (centre), 1200×900 max, en JPEG. */
async function recadrerPhoto(file) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const ratio = 4 / 3;
  let sw = img.width, sh = img.height, sx = 0, sy = 0;
  if (sw / sh > ratio) { sw = Math.round(sh * ratio); sx = Math.round((img.width - sw) / 2); }
  else { sh = Math.round(sw / ratio); sy = Math.round((img.height - sh) / 2); }
  const W = Math.min(1200, sw), H = Math.round(W / ratio);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  img.close && img.close();
  return new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error("Photo illisible.")), "image/jpeg", 0.85));
}

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of children) if (c != null) e.append(c);
  return e;
}

function prix(p) {
  return p == null ? "Prix non indiqué" : Number(p).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

function date(d) {
  return new Date(d).toLocaleDateString("fr-FR");
}

function remplirCategories(select, avecToutes) {
  if (avecToutes) select.append(el("option", { value: "" }, "Toutes catégories"));
  for (const c of CONFIG.CATEGORIES) select.append(el("option", { value: c }, c));
}

function carte(a, actions) {
  const contact = /^\S+@\S+\.\S+$/.test(a.contact)
    ? el("a", { href: "mailto:" + a.contact + "?subject=" + encodeURIComponent("Annonce : " + a.titre) }, "Contacter : " + a.contact)
    : el("span", {}, "Contact : " + a.contact);
  return el("article", { class: "carte" },
    a.photo_url ? el("img", { src: a.photo_url, alt: a.titre, loading: "lazy" }) : el("div", { class: "sans-photo" }, "Pas de photo"),
    el("div", { class: "corps" },
      el("h3", {}, a.titre),
      el("p", { class: "prix" }, prix(a.prix)),
      el("p", { class: "meta" }, [a.categorie, a.ville, date(a.created_at)].filter(Boolean).join(" · ")),
      el("p", { class: "desc" }, a.description),
      el("p", { class: "contact" }, (a.nom ? a.nom + " · " : ""), contact),
      actions || null
    )
  );
}
