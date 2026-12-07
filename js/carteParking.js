import { calculCovoiturage } from "./covoiturage.js"

/* Exposer pour saisie manuelle distanceAR */
window._calculCovoiturage = calculCovoiturage;
import { afficherMeteo } from "./meteoRando.js"

const CHATEAURENARD = [43.88808, 4.84882];

let map
let marker
let routeLine
let pointDepart = CHATEAURENARD

/* ══════════════════════════════════════
   INITIALISATION CARTE
══════════════════════════════════════ */
export function initCarte(){

  map = L.map("map").setView(CHATEAURENARD, 10)

  // ── Couches de fond ──────────────────────────
  const osmLayer = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    { maxZoom: 19, attribution: '© OpenStreetMap contributors' }
  )

  const esriSat = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 19, attribution: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics' }
  )

  const esriLabels = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    { maxZoom: 19, attribution: 'Labels © Esri' }
  )

  // Groupe "Satellite + noms" = satellite + labels superposés
  const esriHybrid = L.layerGroup([esriSat, esriLabels])

  // OSM actif par défaut
  osmLayer.addTo(map)

  // Contrôle de sélection de fond (haut droite)
  L.control.layers({
    "🗺️ Carte OSM"        : osmLayer,
    "🛰️ Satellite"        : esriSat,
    "🛰️ Satellite + noms" : esriHybrid
  }).addTo(map)

  /* marker TOUJOURS draggable — l'utilisateur positionne librement le parking départ rando */
  marker = L.marker(CHATEAURENARD, { draggable: true }).addTo(map)

  window.coordsParking = ""

  /* NE PAS appeler calculRoute ni afficherMeteo ici :
     latParking / lonParking restent "—" tant que l'utilisateur
     n'a pas explicitement choisi un lieu (recherche ou drag). */

  /* déplacement marker → recalcul route et météo
     keepView=true : on garde le zoom/centre actuel après un drag */
  marker.on("dragend", () => {
    const pos = marker.getLatLng()
    calculRoute([pos.lat, pos.lng], true)
    afficherMeteo(pos.lat, pos.lng)
  })

  /* écouter le select parking covoiturage
     → si "Autre" : géocoder le lieu saisi + repositionner pointDepart
     → si parking connu : pointDepart = Châteaurenard */
  window._majPointDepart = majPointDepart

  /* Parking départ rando posé depuis l'extérieur (import GPX).
     Même enchaînement que chercherLieu ; l'adresse est remplie par calculRoute → majAdresse.
     Le mode manuel (recherche, drag du marker) reste actif ensuite. */
  window._setParkingDepart = (lat, lon) => {
    /* un GPX force le calcul auto du Km A/R (lève le verrou de saisie manuelle) */
    const elAR = document.getElementById("distanceAR")
    if(elAR) elAR.dataset.manuel = ""
    marker.setLatLng([lat, lon])
    map.setView([lat, lon], 13)
    window.coordsParking = lat + "," + lon
    calculRoute([lat, lon])
    afficherMeteo(lat, lon)
  }

  const champAutre = document.getElementById("nouveauParking")
  if(champAutre){
    champAutre.addEventListener("keydown", e => {
      if(e.key === "Enter") geocoderParkingAutre(champAutre.value)
    })
    champAutre.addEventListener("blur", () => {
      if(champAutre.value.trim()) geocoderParkingAutre(champAutre.value)
    })
  }
}

/* ══════════════════════════════════════
   MISE À JOUR POINT DE DÉPART COVOIT
══════════════════════════════════════ */
function majPointDepart(valeurSelect) {
  if(valeurSelect === "__autre__"){
    /* le point de départ sera mis à jour par geocoderParkingAutre */
  } else {
    /* parking connu → départ = Châteaurenard */
    pointDepart = CHATEAURENARD
    /* Recalcul route UNIQUEMENT si l'utilisateur a déjà choisi un parking départ rando.
       Évite de remplir latParking automatiquement au chargement / restauration. */
    if(document.getElementById("latParking")?.dataset.userSet === "1"){
      const pos = marker.getLatLng()
      calculRoute([pos.lat, pos.lng])
    }
  }
}

/* geocoder le parking "Autre" saisi manuellement */
function geocoderParkingAutre(texte){
  if(!texte.trim()) return
  fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(texte)}`)
    .then(r => r.json())
    .then(data => {
      if(!data.length) return
      const lat = parseFloat(data[0].lat)
      const lon = parseFloat(data[0].lon)
      /* nouveau point de départ covoit */
      pointDepart = [lat, lon]
      /* recalcul route depuis ce nouveau point vers position actuelle marker */
      const pos = marker.getLatLng()
      calculRoute([pos.lat, pos.lng])
    })
}

/* ══════════════════════════════════════
   RECHERCHE LIEU (bouton Localiser)
══════════════════════════════════════ */
export function chercherLieu(){

  const texte = document.getElementById("lieuRecherche").value

  fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(texte)}`)
  .then(r => r.json())
  .then(data => {
    if(!data.length) return

    const lat = parseFloat(data[0].lat)
    const lon = parseFloat(data[0].lon)

    document.getElementById("parkingRandoAdresse").textContent = data[0].display_name

    marker.setLatLng([lat, lon])
    map.setView([lat, lon], 13)

    window.coordsParking = lat + "," + lon

    calculRoute([lat, lon])
    afficherMeteo(lat, lon)
  })
}

/* ══════════════════════════════════════
   REVERSE GEOCODING
══════════════════════════════════════ */
function majAdresse(lat, lon){
  fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`)
  .then(r => r.json())
  .then(data => {
    if(!data || !data.display_name) return
    document.getElementById("parkingRandoAdresse").textContent = data.display_name
  })
}

/* ══════════════════════════════════════
   CALCUL ITINÉRAIRE
   Départ = pointDepart (Châteaurenard ou parking Autre)
   Arrivée = dest (marker parking départ rando)
══════════════════════════════════════ */
function calculRoute(dest, keepView = false){

  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${pointDepart[1]},${pointDepart[0]};` +
    `${dest[1]},${dest[0]}?overview=full&geometries=geojson`

  fetch(url)
  .then(r => r.json())
  .then(data => {
    if(!data.routes || !data.routes.length) return

    const route = data.routes[0]

    document.getElementById("latParking").textContent = dest[0].toFixed(5)
    document.getElementById("lonParking").textContent = dest[1].toFixed(5)

    window.coordsParking = dest[0].toFixed(5) + "," + dest[1].toFixed(5)
    /* Marquer que le parking a été choisi explicitement par l'utilisateur */
    document.getElementById("latParking").dataset.userSet = "1"

    majAdresse(dest[0], dest[1])

    const distanceKm = route.distance / 1000
    const AR = (distanceKm * 2).toFixed(1)

    const elAR = document.getElementById("distanceAR");
    if (elAR) {
      /* Ne pas écraser si l'utilisateur a saisi manuellement */
      if (!elAR.dataset.manuel) {
        if (elAR.tagName === "INPUT") elAR.value = AR;
        else elAR.textContent = AR;
      }
    }
    calculCovoiturage()

    if(routeLine) map.removeLayer(routeLine)

    routeLine = L.geoJSON(route.geometry,{
      style:{ color:"#e8621a", weight: 4 }
    }).addTo(map)

    if(!keepView) map.fitBounds(routeLine.getBounds())
  })
}
