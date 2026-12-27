// Throwaway prototype with made-up data. Nothing here goes to apps/web.
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LINK = "viewparty.example/s/k7Qm2xVt9RbLw4Zc";
const embed = new URLSearchParams(location.search).has("embed");

const PEOPLE = {
  bia: { name: "Bia", color: "#ff9b85", skin: "#c98a62", hair: "#2a1714", bg: "#5b7d78", style: "long" },
  caio: { name: "Caio", color: "#8fd694", skin: "#e8b48f", hair: "#8a4b22", bg: "#4b4f7a", style: "short" },
  duda: { name: "Duda", color: "#c7a6ff", skin: "#8a5538", hair: "#191114", bg: "#a8674f", style: "puff" },
  rafa: { name: "Rafa", color: "#7cc8ff", skin: "#d9a07a", hair: "#1f1a1a", bg: "#3d5c3f", style: "cap" },
  nando: { name: "Nando do 302", color: "#ffb3d1", skin: "#f0c4a4", hair: "#c9a24b", bg: "#6b4462", style: "short" },
  you: { name: "Leo", color: "#ffd166", skin: "#b87a52", hair: "#2b1a12", bg: "#39566e", style: "short" },
};
// In each state: who is in the room, and which streams are on air.
const ROOMS = {
  empty: { people: ["you"], on: [] },
  one: { people: ["bia", "caio", "you"], on: ["bia:game"] },
  two: { people: ["bia", "caio", "duda", "you"], on: ["bia:game", "caio:film", "duda:cam"] },
  cams: { people: ["bia", "caio", "duda", "you"], on: ["bia:cam", "caio:cam", "duda:cam", "you:cam"] },
  six: { people: ["bia", "caio", "duda", "rafa", "nando", "you"], on: ["bia:game", "caio:film", "bia:cam", "duda:cam", "rafa:cam", "nando:cam", "you:cam"] },
};
const s = { dir: "sofa", colors: "noite", view: "home", on: [], pick: null, volume: {}, muted: {}, nick: "Leo" };

// Phones cannot capture the screen, so the button is not offered there.
const small = matchMedia("(max-width: 760px), (max-height: 480px)");

const isScreen = (id) => !id.endsWith(":cam");
const owner = (id) => PEOPLE[id.split(":")[0]];
const nameOf = (id) => (id.startsWith("you:") ? `${s.nick} (você)` : owner(id).name);
const kindOf = (id) => (isScreen(id) ? "Tela" : "Câmera");
// The film is shared without audio, to show that state.
const hasSound = (id) => isScreen(id) && !id.endsWith(":film");

function cam(p) {
  const hair = {
    long: `<path d="M108 95q0-52 52-52t52 52v75h-104z" fill="${p.hair}"/>`,
    puff: `<circle cx="160" cy="72" r="56" fill="${p.hair}"/>`,
    short: `<path d="M116 92q-2-50 44-50t44 50z" fill="${p.hair}"/>`,
    cap: `<path d="M116 84q0-42 44-42t44 42h26v9H116z" fill="#c8452f"/>`,
  }[p.style];
  const front = p.style === "cap" ? hair : "";
  return `<svg viewBox="0 0 320 180" aria-hidden="true"><rect width="320" height="180" fill="${p.bg}"/>
  <rect x="22" y="22" width="62" height="46" fill="#fff" opacity=".13"/><rect x="238" y="0" width="60" height="180" fill="#000" opacity=".14"/>
  ${front ? "" : hair}<path d="M84 180q4-46 76-46t76 46z" fill="${p.color}"/><rect x="146" y="112" width="28" height="34" fill="${p.skin}"/>
  <ellipse cx="160" cy="92" rx="33" ry="38" fill="${p.skin}"/>
  ${p.style === "cap" ? "" : `<path d="M127 84q4-34 33-34t33 34q-14-16-33-16t-33 16z" fill="${p.hair}"/>`}${front}
  <circle cx="148" cy="93" r="3" fill="#1b1111"/><circle cx="172" cy="93" r="3" fill="#1b1111"/><path d="M149 109q11 9 22 0" stroke="#1b1111" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;
}
function game() {
  let blocks = "";
  const h = [3, 3, 4, 4, 2, 2, 3, 5, 5, 4, 3, 3, 2, 3, 4, 4];
  h.forEach((n, i) => {
    for (let y = 0; y < n; y++) blocks += `<rect x="${i * 40}" y="${360 - (y + 1) * 32}" width="40" height="32" fill="${y === n - 1 ? "#6fbf5a" : (i + y) % 2 ? "#7a4b32" : "#6b402b"}"/>`;
  });
  return `<svg viewBox="0 0 640 360" aria-hidden="true"><rect width="640" height="360" fill="#7ec4e8"/><circle cx="520" cy="70" r="34" fill="#fff3b8"/>
  <path d="M0 260l90-110 80 70 110-140 130 150 90-80 140 120v90H0z" fill="#4f93b8"/><path d="M60 78h90v-16h40v16h34v18H60zM330 50h70v-14h32v14h28v16H330z" fill="#fff" opacity=".85"/>
  ${blocks}<rect x="252" y="230" width="24" height="34" fill="#d9472b"/><rect x="254" y="212" width="20" height="20" fill="#f0c4a4"/><rect x="276" y="236" width="22" height="7" fill="#dfe6ea"/>
  <rect x="408" y="206" width="30" height="26" fill="#3f8f3c"/><rect x="413" y="212" width="6" height="6" fill="#111"/><rect x="427" y="212" width="6" height="6" fill="#111"/>
  <g fill="#c62f2f">${[0, 1, 2, 3, 4].map((i) => `<rect x="${20 + i * 24}" y="18" width="18" height="16" ${i > 3 ? 'opacity=".3"' : ""}/>`).join("")}</g>
  <g fill="#111" opacity=".55">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${197 + i * 42}" y="314" width="38" height="38"/>`).join("")}</g><rect x="197" y="314" width="38" height="38" fill="none" stroke="#fff" stroke-width="3"/></svg>`;
}
function film() {
  return `<svg viewBox="0 0 640 360" aria-hidden="true"><rect width="640" height="360" fill="#000"/><rect y="46" width="640" height="268" fill="#23324a"/>
  <circle cx="452" cy="118" r="44" fill="#f1dfb5"/><path d="M0 230q120-50 260-18t380-30v132H0z" fill="#172338"/><path d="M0 268q220-40 640 6v40H0z" fill="#0c1422"/>
  <path d="M168 270v-58h12l22-24 22 24h12v58z" fill="#080d17"/><rect x="194" y="226" width="16" height="18" fill="#ffc35c"/>
  <path d="M356 278v-34q0-12 9-12t9 12v34zM386 280v-28q0-11 8-11t8 11v28z" fill="#04070d"/><circle cx="365" cy="224" r="8" fill="#04070d"/><circle cx="394" cy="234" r="7" fill="#04070d"/>
  <text x="320" y="300" text-anchor="middle" fill="#fff" font-family="sans-serif" font-size="17">Você também viu aquela luz?</text></svg>`;
}
function desktop() {
  return `<svg viewBox="0 0 640 360" aria-hidden="true"><rect width="640" height="360" fill="#37505c"/><rect x="70" y="40" width="420" height="250" fill="#e9eef0"/><rect x="70" y="40" width="420" height="26" fill="#aebdc4"/><g fill="#aebdc4"><rect x="95" y="90" width="240" height="14"/><rect x="95" y="118" width="350" height="10"/><rect x="95" y="138" width="310" height="10"/></g><rect y="334" width="640" height="26" fill="#1c2a31"/></svg>`;
}
const media = (id) => ({ game, film, desktop }[id.split(":")[1]] ?? (() => cam(owner(id))))();

const PATHS = {
  screen: "M3 4h18v12H3zM8 20h8M12 16v4", cam: "M3 6h12v12H3zM15 10l6-3v10l-6-3", exit: "M10 4H4v16h6M14 8l4 4-4 4M18 12H8",
  sound: "M4 9v6h4l5 4V5L8 9zM16 9q3 3 0 6M19 6q6 6 0 12", mute: "M4 9v6h4l5 4V5L8 9zM16 9l6 6M22 9l-6 6", full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", copy: "M8 8h12v12H8zM4 16V4h12",
};
const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
const btn = (act, label, o = {}) => `<button type="${o.type ?? "button"}" class="btn ${o.kind ?? ""}" data-act="${act}" ${o.pressed === undefined ? "" : `aria-pressed="${o.pressed}"`} ${o.off ? 'aria-disabled="true" aria-describedby="why"' : ""}>${o.icon ? icon(o.icon) : ""}<span>${label}</span></button>`;
const invite = () => `<div class="invite"><output class="link" aria-label="Link de convite">${LINK}</output>${btn("copy", "Copiar link", { icon: "copy" })}</div>`;
const field = (id, label, o = {}) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${o.type ?? "text"}" value="${esc(o.value ?? "")}" maxlength="24" autocomplete="off" ${o.error ? `aria-invalid="true" aria-describedby="${id}-err"` : ""}/><p class="error" id="${id}-err" role="alert">${o.error ?? ""}</p></div>`;

// Signature art of each direction, reused by every screen before the room.
function scene(title, text, seats) {
  if (s.dir === "sofa") {
    const ids = Object.keys(PEOPLE);
    return `<div class="scene"><div class="copy"><h1>${title}</h1><p>${text}</p></div><div class="couch" aria-hidden="true">${ids.map((id, i) => `<i class="seat ${i < seats ? "on" : ""}" style="--c:${PEOPLE[id].color};--i:${i}"></i>`).join("")}<b></b></div></div>`;
  }
  if (s.dir === "canal") return `<div class="scene"><p class="osd" aria-hidden="true">${{ home: "AV 1", wrong: "AV 1", created: "AV 1", join: "CH 01", full: "6/6", gone: "CH --" }[s.view]}</p><div class="copy"><h1>${title}</h1><p>${text}</p></div></div>`;
  return `<div class="scene"><div class="copy"><h1>${title}</h1><p>${text}</p></div></div>`;
}
function door() {
  const views = {
    home: () => [scene("ViewParty", "Mostre sua tela e sua câmera para até cinco amigos. Quem recebe o link entra, sem conta.", 3), `<form data-form="create">${field("pass", "Senha do grupo", { type: "password" })}${btn("submit", "Criar sala", { type: "submit", kind: "main" })}</form><p class="hint">O navegador guarda a senha depois do primeiro acerto.</p>`],
    wrong: () => [scene("ViewParty", "Mostre sua tela e sua câmera para até cinco amigos. Quem recebe o link entra, sem conta.", 3), `<form data-form="create">${field("pass", "Senha do grupo", { type: "password", value: "errada", error: "Senha incorreta. Confira com o grupo e tente de novo." })}${btn("submit", "Criar sala", { type: "submit", kind: "main" })}</form>`],
    created: () => [scene("Sala criada", "Mande o link para os amigos. A sala some 30 minutos depois de ficar vazia.", 1), `${invite()}${btn("go:join", "Entrar na sala", { kind: "main" })}`],
    join: () => [scene("Entrar na sala", "Você entra só assistindo. A câmera e a tela ficam desligadas até você ligar.", 4), `<form data-form="join">${field("nick", "Seu apelido", { value: s.nick })}${btn("submit", "Entrar", { type: "submit", kind: "main" })}</form>`],
    full: () => [scene("Sala cheia", "Já há 6 pessoas nesta sala. Quando alguém sair, você pode entrar.", 6), `${btn("go:join", "Tentar de novo", { kind: "main" })}${btn("go:home", "Criar outra sala")}`],
    gone: () => [scene("Esta sala não existe mais", "As salas somem 30 minutos depois de ficarem vazias. Crie outra e mande o novo link.", 0), btn("go:home", "Criar outra sala", { kind: "main" })],
  };
  const [art, panel] = views[s.view]();
  return `<main class="door">${art}<div class="panel">${panel}</div></main>`;
}
function room() {
  const r = ROOMS[s.view];
  // Manual choice first, then a screen, then a camera.
  const top = s.on.includes(s.pick) ? s.pick : (s.on.find(isScreen) ?? s.on[0]);
  const sharing = s.on.includes("you:desktop");
  const camOn = s.on.includes("you:cam");
  const blocked = !small.matches && !sharing && s.on.filter(isScreen).length >= 2;
  const label = (id) => `<span class="who"><b>${esc(nameOf(id))}</b> <small>${kindOf(id)}</small></span>`;
  const vol = top && hasSound(top) && !top.startsWith("you:")
    ? `<button type="button" class="tool" data-act="mute" aria-label="${s.muted[top] ? "Ativar" : "Silenciar"} som de ${esc(nameOf(top))}">${icon(s.muted[top] ? "mute" : "sound")}</button><input type="range" min="0" max="100" value="${s.volume[top] ?? 80}" aria-label="Volume de ${esc(nameOf(top))}" data-vol="${top}">`
    : top && isScreen(top) ? `<span class="nosound">${icon("mute")}Sem som</span>` : "";
  const stage = top
    ? `<section class="stage" aria-label="Palco"><div class="picture">${media(top)}</div><div class="caption"><span class="ch">${s.on.indexOf(top) + 1}</span>${label(top)}<span class="tools">${vol}<button type="button" class="tool" data-act="full" aria-label="Tela cheia">${icon("full")}</button></span></div></section>`
    : `<section class="stage blank" aria-label="Palco"><div class="copy"><h1>Só você por aqui</h1><p>Mande o link para os amigos ${small.matches ? "ou já ligue sua câmera" : "ou já comece a mostrar sua tela"}.</p>${invite()}</div></section>`;
  // The channel guide lists every stream; the others list what is not on the stage.
  const list = s.dir === "canal" ? s.on : s.on.filter((id) => id !== top);
  const thumbs = list.length ? `<ul class="thumbs" aria-label="Transmissões">${list.map((id) => `<li><button type="button" class="thumb ${isScreen(id) ? "is-screen" : ""}" data-pick="${id}" aria-keyshortcuts="${s.on.indexOf(id) + 1}" ${id === top ? 'aria-current="true"' : ""} style="--c:${owner(id).color}"><span class="ch">${s.on.indexOf(id) + 1}</span><span class="picture">${media(id)}</span>${label(id)}</button></li>`).join("")}</ul>` : "";
  const people = `<ul class="people" aria-label="Participantes">${r.people.map((id) => `<li style="--c:${PEOPLE[id].color}"><i aria-hidden="true">${esc((id === "you" ? s.nick : PEOPLE[id].name)[0])}</i><span>${esc(id === "you" ? `${s.nick} (você)` : PEOPLE[id].name)}</span></li>`).join("")}</ul>`;
  return `<main class="room ${list.length ? "" : "alone"}"><header class="top"><p class="logo">ViewParty</p>${people}<div class="top-invite">${btn("copy", "Copiar link", { icon: "copy" })}</div></header>${stage}${thumbs}
  <div class="controls">${blocked ? '<p id="why" class="why">Já há duas telas no ar. Espere uma terminar.</p>' : ""}${small.matches ? "" : btn("share", sharing ? "Parar tela" : "Mostrar tela", { icon: "screen", kind: "main", pressed: sharing, off: blocked })}${btn("cam", camOn ? "Desligar câmera" : "Ligar câmera", { icon: "cam", pressed: camOn })}${btn("go:home", "Sair", { icon: "exit", kind: "leave" })}</div></main>`;
}
function render() {
  document.documentElement.dataset.dir = s.dir;
  document.documentElement.dataset.colors = s.colors;
  const focus = document.activeElement?.dataset?.act ?? null;
  $("#app").innerHTML = ROOMS[s.view] ? room() : door();
  if (focus) $(`#app [data-act="${focus}"]`)?.focus();
  $("#colors").value = s.colors;
  $("#view").value = s.view;
  const hash = `#${s.colors}/${s.view}`;
  if (location.hash !== hash) history.replaceState(null, "", hash);
  const frame = $("#frame iframe");
  if (frame) frame.src = `index.html?embed${hash}`;
}
function go(view) {
  s.view = view;
  s.on = [...(ROOMS[view]?.on ?? [])];
  s.pick = null;
  render();
}
function read() {
  const [colors, view] = location.hash.slice(1).split("/");
  if ($(`#colors option[value="${colors}"]`)) s.colors = colors;
  go($(`#view option[value="${view}"]`) ? view : "home");
}
const toggle = (id) => {
  s.on = s.on.includes(id) ? s.on.filter((x) => x !== id) : isScreen(id) ? [id, ...s.on] : [...s.on, id];
  render();
};
$("#app").addEventListener("click", async (e) => {
  const pick = e.target.closest("[data-pick]");
  if (pick) { s.pick = pick.dataset.pick; render(); return; }
  const b = e.target.closest("[data-act]");
  if (!b || b.getAttribute("aria-disabled")) return;
  const act = b.dataset.act;
  if (act.startsWith("go:")) go(act.slice(3));
  if (act === "share") toggle("you:desktop");
  if (act === "cam") toggle("you:cam");
  if (act === "mute") { const id = $("[data-vol]").dataset.vol; s.muted[id] = !s.muted[id]; render(); }
  if (act === "full") document.fullscreenElement ? document.exitFullscreen() : $(".stage").requestFullscreen?.();
  if (act === "copy") {
    try { await navigator.clipboard.writeText(`https://${LINK}`); $("span", b).textContent = "Link copiado"; } catch { $("span", b).textContent = "Não copiou"; }
    setTimeout(() => { $("span", b).textContent = "Copiar link"; }, 1800);
  }
});
$("#app").addEventListener("input", (e) => { if (e.target.dataset.vol) s.volume[e.target.dataset.vol] = e.target.value; });
$("#app").addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.dataset.form === "create") { go(["", "errada"].includes(form.pass.value) ? "wrong" : "created"); if (s.view === "wrong") $("#pass").focus(); return; }
  const nick = form.nick.value.trim();
  if (!nick) { form.nick.setAttribute("aria-invalid", "true"); $("#nick-err").textContent = "Escreva um apelido para entrar."; form.nick.focus(); return; }
  s.nick = nick;
  go("two");
});
document.addEventListener("keydown", (e) => {
  if (!ROOMS[s.view] || e.target.closest("input, select") || e.ctrlKey || e.metaKey || e.altKey) return;
  const id = s.on[Number(e.key) - 1];
  if (id) { s.pick = id; render(); }
});
$("#colors").addEventListener("change", (e) => { s.colors = e.target.value; render(); });
$("#view").addEventListener("change", (e) => go(e.target.value));
$("#phone").addEventListener("click", (e) => {
  const open = $("#frame");
  if (open) open.remove();
  else {
    const d = document.createElement("div");
    d.id = "frame";
    d.innerHTML = `<iframe title="Prévia no celular" src="index.html?embed#${s.colors}/${s.view}"></iframe>`;
    document.body.append(d);
  }
  e.currentTarget.setAttribute("aria-pressed", String(!open));
});
addEventListener("hashchange", read);
small.addEventListener("change", render);
if (embed) document.documentElement.classList.add("embed");
read();
