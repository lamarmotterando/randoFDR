const db = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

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
