// --- CONFIGURAR SUPABASE ---
const SUPABASE_URL = "https://spufzrjjwukgjflfmwgc.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwdWZ6cmpqd3VrZ2pmbGZtd2djIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI4MDI1MzUsImV4cCI6MjA3ODM3ODUzNX0.dd76EjZnFbngU17NjOHU0Npw90_PNFh0B8Jq_5WW6r4";
const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// constantes de UI
const STREETS = [
  { name: "Mariscal Sucre", imageDirtyId: "street-image-1", fillId: "progress-fill-1", progressLabelId: "street-progress-label-1", progressTextId: "progress-text-1", statusBadgeId: "status-badge-1", userBalanceId: "user-balance-1", donateBtnId: "donate-btn-1", imageElId: "street-image-1" },
  { name: "9 de Octubre",   imageDirtyId: "street-image-2", fillId: "progress-fill-2", progressLabelId: "street-progress-label-2", progressTextId: "progress-text-2", statusBadgeId: "status-badge-2", userBalanceId: "user-balance-2", donateBtnId: "donate-btn-2", imageElId: "street-image-2" }
];

const USER_EMAIL = "demo@ciudadvirtual.com";
let currentWalletBalance = 0;

// ---------- UTILS ----------
function showToast(msg) {
  const t = document.createElement("div");
  t.className = "toast show";
  t.innerText = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
function createCoinFloat(text = "💰") {
  const coin = document.createElement("div");
  coin.textContent = text;
  coin.className = "coin-float";
  document.body.appendChild(coin);
  setTimeout(() => coin.remove(), 1200);
}
function confettiSimple(x = window.innerWidth/2, y = 150) {
  // serpentina simple con emojis 🎊
  const c = document.createElement("div");
  c.className = "confetti";
  c.style.left = (x - 120) + "px";
  c.innerText = "🎊🎊🎊";
  document.body.appendChild(c);
  setTimeout(() => c.remove(), 2000);
}

// ---------- CARGA / UI CALLES ----------
async function loadWallet() {
  try {
    const { data: user } = await client.from("users").select("id,name").eq("email", USER_EMAIL).single();
    if (!user) return;
    const { data: w } = await client.from("wallets").select("balance").eq("user_id", user.id).single();
    if (!w) return;
    currentWalletBalance = w.balance;
    document.querySelectorAll("#wallet-balance, #user-balance-1, #user-balance-2").forEach(el => el.innerText = currentWalletBalance);
  } catch (err) {
    console.error("loadWallet:", err);
  }
}

async function loadStreetsUI() {
  try {
    const { data: streets, error } = await client.from("streets").select("*");
    if (error) return console.error(error);
    if (!streets) return;

    // map by name for easy access
    const map = {};
    streets.forEach(s => map[s.name] = s);

    // fill each card
    for (const sConf of STREETS) {
      const s = map[sConf.name];
      if (!s) {
        // missing street in DB — show defaults
        document.getElementById(sConf.statusBadgeId).innerText = "—";
        document.getElementById(sConf.progressLabelId).innerText = "0 / 10000 monedas";
        document.getElementById(sConf.progressTextId).innerText = "Cargando...";
        continue;
      }

      // progress
      const percent = Math.min(100, (s.current_amount / s.goal_amount) * 100);
      const fill = document.getElementById(sConf.fillId);
      if (fill) fill.style.width = percent + "%";

      // label and text
      const progLabel = document.getElementById(sConf.progressLabelId);
      if (progLabel) progLabel.innerText = `${s.current_amount} / ${s.goal_amount} monedas`;
      const progText = document.getElementById(sConf.progressTextId);
      if (progText) progText.innerText = `${Math.round(percent)}%`;

      // status badge
      const statusBadge = document.getElementById(sConf.statusBadgeId);
      if (statusBadge) statusBadge.innerText = s.status === "clean" ? "✅ Limpia" : "🟡 En progreso";

      // image: dirty or clean depending on status (also check amounts)
      const imgEl = document.getElementById(sConf.imageElId);
      if (imgEl) {
        // use the stored clean_image/dirty_image fields if present, otherwise fallback to known urls
        const clean = s.clean_image || (sConf.name === "Mariscal Sucre" ? "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/9%20de%20octubre-/mariscal_sucre_clean.png" : "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/9%20de%20octubre-/9_de_octubre_clean.png");
        const dirty = s.dirty_image || (sConf.name === "Mariscal Sucre" ? "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/9%20de%20octubre-/mariscal_sucre_dirty.png" : "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/9%20de%20octubre-/9_de_octubre_dirty.png");
        imgEl.src = (s.status === "clean" || s.current_amount >= s.goal_amount) ? clean : dirty;
      }

      // If reached goal, celebrate (only once — the DB trigger should mark clean, but UX)
      if (s.current_amount >= s.goal_amount && s.status !== "clean") {
        // show celebration and set a visible badge
        confettiSimple();
        showToast(`🎊 ¡Felicidades! ${s.name} fue limpiada.`);
      }
    }

  } catch (err) {
    console.error("loadStreetsUI:", err);
  }
}

// ---------- DONAR (usa RPC contribute_to_street) ----------
async function contributeToStreet(streetName) {
  try {
    // call rpc
    const amount = 500;
    const { error } = await client.rpc("contribute_to_street", {
      p_email: USER_EMAIL,
      p_street_name: streetName,
      p_amount: amount
    });
    if (error) {
      alert("❌ " + error.message);
      return;
    }

    // efecto visual
    createCoinFloat(`+${amount}💰`);
    confettiSimple();
    showToast("✅ Aporte realizado con éxito");

    // refresh wallet & streets & ranking
    await loadWallet();
    await loadStreetsUI();
    await loadRanking();
  } catch (err) {
    console.error("contributeToStreet:", err);
    alert("Error haciendo aporte. Mira consola.");
  }
}

// ---------- RANKING ----------
async function loadRanking() {
  try {
    // Traer transacciones tipo contribution
    const { data: txs, error: txErr } = await client.from("transactions").select("user_id,amount,type").eq("type", "contribution");
    if (txErr) { console.error(txErr); return; }

    // agrupar por user_id
    const totals = {};
    txs.forEach(t => {
      const uid = t.user_id || "unknown";
      totals[uid] = (totals[uid] || 0) + (t.amount || 0);
    });

    // obtener nombres de usuarios que aparecieron
    const userIds = Object.keys(totals).filter(id => id !== "unknown");
    let usersMap = {};
    if (userIds.length) {
      const { data: users } = await client.from("users").select("id,name").in("id", userIds);
      usersMap = (users || []).reduce((acc, u) => { acc[u.id] = u.name; return acc; }, {});
    }
    // construir lista ordenada
    const rows = Object.entries(totals).map(([uid, sum]) => ({ uid, name: usersMap[uid] || "Usuario Anónimo", sum }));
    rows.sort((a,b) => b.sum - a.sum);

    const list = document.getElementById("ranking-list");
    list.innerHTML = "";
    if (!rows.length) {
      list.innerHTML = "<li>Nadie ha contribuido aún.</li>";
      return;
    }
    rows.forEach(r => {
      const li = document.createElement("li");
      li.innerText = `${r.name} — ${r.sum} monedas`;
      list.appendChild(li);
    });

  } catch (err) {
    console.error("loadRanking:", err);
  }
}

// ---------- TIENDA / INVENTARIO ----------
async function buyItem(itemId, price) {
  try {
    const { data: user } = await client.from("users").select("id").eq("email", USER_EMAIL).single();
    if (!user) return alert("Usuario no encontrado");
    const { data: wallet } = await client.from("wallets").select("balance").eq("user_id", user.id).single();
    if (!wallet) return alert("Wallet no encontrada");
    if (wallet.balance < price) return alert("❌ No tienes suficientes monedas");

    // actualiza wallet
    const nuevoSaldo = wallet.balance - price;
    const { error: upErr } = await client.from("wallets").update({ balance: nuevoSaldo }).eq("user_id", user.id);
    if (upErr) return alert("Error actualizando balance");

    // insertar transaction (purchase)
    await client.from("transactions").insert({
      user_id: user.id,
      street_id: null,
      amount: price,
      type: "purchase",
      item_id: itemId,
    });

    // si es sombrero, añade inventory row (si tabla inventory existe)
    try {
      await client.from("inventory").insert({ user_id: user.id, item_id: itemId, quantity: 1 });
    } catch (e) {
      // si no existe inventory, no romper; solo log
      // console.warn("inventory insert failed (maybe no table):", e);
    }

    showToast(`✅ Compraste ${itemId} por ${price} monedas`);
    createCoinFloat(`-${price}💸`);
    await loadWallet();
    await loadInventory();
  } catch (err) {
    console.error("buyItem:", err);
    alert("Error en compra. Ver consola.");
  }
}

async function loadInventory() {
  const container = document.getElementById("inventory-list");
  container.innerHTML = "Cargando inventario...";
  try {
    const { data: user } = await client.from("users").select("id").eq("email", USER_EMAIL).single();
    if (!user) { container.innerText = "Sin usuario"; return; }

    const { data: inv, error } = await client.from("inventory").select("*").eq("user_id", user.id);
    if (error) {
      container.innerText = "Sin inventario";
      return;
    }
    if (!inv || !inv.length) {
      container.innerText = "Sin items";
      return;
    }
    // mostrar simple
    container.innerHTML = "";
    inv.forEach(it => {
      const d = document.createElement("div");
      d.className = "inv-item";
      d.innerText = `${it.item_id} × ${it.quantity || 1}`;
      container.appendChild(d);
    });
  } catch (err) {
    console.error("loadInventory:", err);
    container.innerText = "Error cargando inventario";
  }
}

// ---------- MASCOTA ----------
const CHAILIN_IMAGES = {
  feliz: "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/chailin_images/feliz.png",
  feliz_gorro: "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/chailin_images/feliz_con_gorro.png",
  triste: "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/chailin_images/triste.png",
  triste_gorro: "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/chailin_images/triste_con_gorro.png",
  normal: "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/chailin_images/normal.png",
  normal_gorro: "https://spufzrjjwukgjflfmwgc.supabase.co/storage/v1/object/public/chailin_images/normal_con_gorro.png"
};

async function loadPet() {
  try {
    const { data: pet } = await client.from("pets").select("*").limit(1).single();
    if (!pet) return;
    document.getElementById("pet-name").innerText = pet.name || "Chailin";
    document.getElementById("pet-hunger").innerText = pet.hunger;
    document.getElementById("pet-happiness").innerText = pet.happiness;

    // inventario to check sombrero
    const { data: user } = await client.from("users").select("id").eq("email", USER_EMAIL).single();
    let hasSombrero = false;
    if (user) {
      try {
        const { data: inv } = await client.from("inventory").select("*").eq("user_id", user.id).eq("item_id", "sombrero");
        if (inv && inv.length) hasSombrero = true;
      } catch(e) { /* ignore */ }
    }

    // choose image
    const hunger = pet.hunger;
    const happy = pet.happiness;
    let key = "normal";
    if (hunger >= 90 && happy >= 90) key = "feliz";
    else if (hunger <= 49 && happy <= 49) key = "triste";
    else key = "normal";

    if (hasSombrero) key = key + "_gorro";

    const img = CHAILIN_IMAGES[key] || CHAILIN_IMAGES.normal;
    document.getElementById("cat-image").src = img;
  } catch (err) {
    console.error("loadPet:", err);
  }
}

async function feedPet() {
  try {
    const { data: pet } = await client.from("pets").select("*").limit(1).single();
    if (!pet) return;
    const newHunger = Math.min(100, pet.hunger + 10);
    await client.from("pets").update({ hunger: newHunger }).eq("id", pet.id);
    await loadPet();

    // rewardFromPet: give money for feeding
    await rewardFromPet("feed");
    if (newHunger === 100) showToast("🍖 ¡Tu mascota está completamente alimentada!");
  } catch (err) {
    console.error("feedPet:", err);
  }
}

async function playPet() {
  try {
    const { data: pet } = await client.from("pets").select("*").limit(1).single();
    if (!pet) return;
    const newHappiness = Math.min(100, pet.happiness + 10);
    await client.from("pets").update({ happiness: newHappiness }).eq("id", pet.id);
    await loadPet();

    // rewardFromPet: give money for playing
    await rewardFromPet("play");
    if (newHappiness === 100) showToast("🎉 ¡Tu mascota está totalmente feliz!");
  } catch (err) {
    console.error("playPet:", err);
  }
}

async function rewardFromPet(action) {
  try {
    const reward = action === "feed" ? 100 : 200;
    const { data: user } = await client.from("users").select("id").eq("email", USER_EMAIL).single();
    if (!user) return;
    const { data: wallet } = await client.from("wallets").select("balance").eq("user_id", user.id).single();
    if (!wallet) return;
    const newBalance = wallet.balance + reward;
    await client.from("wallets").update({ balance: newBalance }).eq("user_id", user.id);

    // insert transaction reward
    await client.from("transactions").insert({
      user_id: user.id,
      street_id: null,
      amount: reward,
      type: "reward"
    });

    // UI feedback
    createCoinFloat(`+${reward}💰`);
    await loadWallet();
  } catch (err) {
    console.error("rewardFromPet:", err);
  }
}

// decrease pet stats every 5 minutes
function startPetDecay() {
  setInterval(async () => {
    try {
      const { data: pet } = await client.from("pets").select("*").limit(1).single();
      if (!pet) return;
      // decrease hunger and happiness gently
      const newHunger = Math.max(0, pet.hunger - 1);
      const newHappiness = Math.max(0, pet.happiness - 1);
      await client.from("pets").update({ hunger: newHunger, happiness: newHappiness }).eq("id", pet.id);
      await loadPet();
    } catch (err) {
      console.error("pet decay error:", err);
    }
  }, 5 * 60 * 1000); // 5 minutes
}

// ---------- INIT / EVENT BINDING ----------
function bindUI() {
  // menu
  const menuButtons = document.querySelectorAll(".game-menu button");
  menuButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      menuButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      if (btn.id === "menu-street") {
        // show both street cards, hide others
        document.getElementById("section-street-1").classList.remove("hidden");
        document.getElementById("section-street-2").classList.remove("hidden");
        document.getElementById("section-pet").classList.add("hidden");
        document.getElementById("section-shop").classList.add("hidden");
        document.getElementById("section-ranking").classList.add("hidden");
      } else if (btn.id === "menu-pet") {
        document.getElementById("section-street-1").classList.add("hidden");
        document.getElementById("section-street-2").classList.add("hidden");
        document.getElementById("section-pet").classList.remove("hidden");
        document.getElementById("section-shop").classList.add("hidden");
        document.getElementById("section-ranking").classList.add("hidden");
      } else if (btn.id === "menu-shop") {
        document.getElementById("section-street-1").classList.add("hidden");
        document.getElementById("section-street-2").classList.add("hidden");
        document.getElementById("section-pet").classList.add("hidden");
        document.getElementById("section-shop").classList.remove("hidden");
        document.getElementById("section-ranking").classList.add("hidden");
      } else if (btn.id === "menu-ranking") {
        document.getElementById("section-street-1").classList.add("hidden");
        document.getElementById("section-street-2").classList.add("hidden");
        document.getElementById("section-pet").classList.add("hidden");
        document.getElementById("section-shop").classList.add("hidden");
        document.getElementById("section-ranking").classList.remove("hidden");
      }
    });
  });

  // donate buttons
  document.getElementById("donate-btn-1").addEventListener("click", () => contributeToStreet("Mariscal Sucre"));
  document.getElementById("donate-btn-2").addEventListener("click", () => contributeToStreet("9 de Octubre"));

  // feed/play
  document.getElementById("feed-btn").addEventListener("click", feedPet);
  document.getElementById("play-btn").addEventListener("click", playPet);

  // cat click: only play miau and do visual (no money)
  const catImage = document.getElementById("cat-image");
  const miauSound = document.getElementById("miau-sound");
  if (catImage) {
    catImage.addEventListener("click", () => {
      if (miauSound) miauSound.play();
      showToast("🐾 Chailin dice miau");
      // small bounce
      catImage.style.transform = "scale(1.08)";
      setTimeout(() => catImage.style.transform = "", 180);
    });
  }

  // ranking refresh
  document.getElementById("refresh-ranking").addEventListener("click", loadRanking);
}

// ---------- BOOTSTRAP ----------
async function start() {
  bindUI();
  // show streets on load
  document.getElementById("menu-street").classList.add("active");
  document.getElementById("section-street-1").classList.remove("hidden");
  document.getElementById("section-street-2").classList.remove("hidden");

  await loadWallet();
  await loadInventory();
  await loadPet();
  await loadStreetsUI();
  await loadRanking();

  // auto-refresh calles cada 5 segundos
  setInterval(async () => {
    await loadStreetsUI();
    await loadWallet();
  }, 5000);

  // pet decay cada 5 minutos
  startPetDecay();
}

start();
