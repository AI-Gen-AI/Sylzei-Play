import * as THREE from "three";

import { MEDIDAS } from "../scene/medidas.js";
import { BOTON, boxSlot, CASA, HUECO, LOOK, SHELF, trayCenter, traySize, traySlot, type Mood, type Place } from "./look.js";

export interface Rect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface Anchors {
  readonly trays: Partial<Record<Place, Rect>>;
  readonly pieces: Record<number, Rect>;
  readonly button: Rect;
}
/** Lo que la escena necesita de una pieza: todo lo que se ve, no solo forma y color. */
export interface PieceLook {
  readonly shape: number;
  /** Solo en los huecos de bandeja: el disco va relleno del color, porque la regla es el color. */
  readonly filled?: boolean;
  readonly color: number;
  readonly hole: number;
  readonly size: number;
  readonly mark: number;
}
export interface StageState {
  readonly pieces: readonly PieceLook[];
  readonly placed: readonly { readonly piece: number; readonly place: Place }[];
  readonly machine: readonly { readonly piece: number; readonly place: Place }[];
  readonly mood: Mood;
  /** En predecir con «no se puede saber» hay un tercer sitio: el estante de la interrogación. */
  readonly unsure?: boolean;
  /** En el 7 lo que se toca son las bandejas: la cámara se acerca a ellas para que cada pieza tenga su sitio. */
  /** El hueco dibujado en cada bandeja: la forma (y el agujero, el tamaño o las rayas) de lo que va dentro. */
  readonly hints?: { readonly LEFT: readonly PieceLook[]; readonly RIGHT: readonly PieceLook[] };
}

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });

/** El contorno de la pieza visto desde arriba: redonda, cuadrada o triangular. */
function outline(shape: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  if (shape === 1) {
    s.moveTo(-r, -r); s.lineTo(r, -r); s.lineTo(r, r); s.lineTo(-r, r); s.closePath();
  } else if (shape === 2) {
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 3;
      const x = Math.cos(a) * r * 1.15, y = Math.sin(a) * r * 1.15;
      if (k === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    s.closePath();
  } else {
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
  }
  return s;
}

/** Rayas para el dibujo: la textura se pinta una vez por color y se reutiliza. */
const rayas = new Map<string, THREE.Texture>();
function rayasTexture(hex: string): THREE.Texture {
  const hecha = rayas.get(hex);
  if (hecha) return hecha;
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 64;
  const g = lienzo.getContext("2d")!;
  g.fillStyle = hex;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(255,255,255,.85)";
  g.lineWidth = 7;
  for (let i = -64; i < 128; i += 20) {
    g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 64, 0); g.stroke();
  }
  const t = new THREE.CanvasTexture(lienzo);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  rayas.set(hex, t);
  return t;
}

/** El hueco de una bandeja: el contorno de la pieza que va ahí, dibujado plano. */
function huecoMesh(p: PieceLook): THREE.Object3D {
  const r = (MEDIDAS.pieza / 2) * (p.size ? 0.68 : 1);
  if (p.filled) {
    // La regla es el color: el hueco es una mancha del color que va ahí, sin forma de pieza.
    const disco = new THREE.Mesh(new THREE.CircleGeometry(r * 0.86, 40),
      new THREE.MeshBasicMaterial({ color: LOOK.piezas[p.color] ?? LOOK.piezas[0], transparent: true, opacity: 0.9 }));
    disco.rotation.x = -Math.PI / 2;
    return disco;
  }
  if (p.mark) {
    // «Con rayas» se dibuja con rayas de verdad, no con otro color: un disco con rayas blancas encima.
    const grupo = new THREE.Group();
    const disco = new THREE.Mesh(new THREE.CircleGeometry(r * 0.92, 40),
      new THREE.MeshBasicMaterial({ color: "#dff3ee", transparent: true, opacity: 0.9 }));
    disco.rotation.x = -Math.PI / 2;
    grupo.add(disco);
    for (let i = -2; i <= 2; i++) {
      const raya = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.7, 0.075),
        new THREE.MeshBasicMaterial({ color: "#1f5f63", transparent: true, opacity: 0.95 }));
      raya.rotation.x = -Math.PI / 2;
      raya.rotation.z = Math.PI / 4;
      raya.position.set(0, 0.045, i * 0.19);
      grupo.add(raya);
    }
    return grupo;
  }
  const banda = outline(p.shape, r);
  banda.holes.push(new THREE.Path(outline(p.shape, r * 0.8).getPoints(40)));
  const geometry = new THREE.ExtrudeGeometry(banda, { depth: 0.04, bevelEnabled: false, curveSegments: 26 });
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ color: "#dff3ee", transparent: true, opacity: 0.85 });
  const aro = new THREE.Mesh(geometry, material);
  if (!p.hole) return aro;
  // El agujero se dibuja como un disco oscuro aparte: metido como tercer hueco de la misma forma
  // salía un aro con una cuña dentro.
  const grupo = new THREE.Group();
  grupo.add(aro);
  const hueco = new THREE.Mesh(new THREE.CircleGeometry(r * 0.34, 32),
    new THREE.MeshBasicMaterial({ color: "#0e2a2c", transparent: true, opacity: 0.9 }));
  hueco.rotation.x = -Math.PI / 2;
  hueco.position.y = 0.045;
  grupo.add(hueco);
  return grupo;
}

/** La pieza con todo lo que se ve: forma, tamaño, agujero y dibujo. */
export function pieceMesh(p: PieceLook): THREE.Mesh {
  const r = (MEDIDAS.pieza / 2) * (p.size ? 0.68 : 1);
  const contorno = outline(p.shape, r);
  if (p.hole) {
    const hueco = new THREE.Path();
    hueco.absarc(0, 0, r * 0.34, 0, Math.PI * 2, true);
    contorno.holes.push(hueco);
  }
  const geometry = new THREE.ExtrudeGeometry(contorno, { depth: 0.34, bevelEnabled: false, curveSegments: 26 });
  // El contorno se dibuja en el plano y se extruye hacia arriba: la pieza queda apoyada en el suelo.
  geometry.rotateX(-Math.PI / 2);
  const color = LOOK.piezas[p.color] ?? LOOK.piezas[0];
  const material = p.mark
    ? mat("#ffffff", { map: rayasTexture(color), roughness: 0.5 })
    : mat(color, { roughness: 0.55 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createWorkshop(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#101a24");
  const camera = new THREE.PerspectiveCamera(MEDIDAS.camara.campo, 1, 0.1, 140);

  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x241a12, 0.8));
  const lamp = new THREE.DirectionalLight(0xfff3dc, 1.9);
  lamp.position.set(-7, 10, -3);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.left = -12;
  lamp.shadow.camera.right = 12;
  lamp.shadow.camera.top = 12;
  lamp.shadow.camera.bottom = -12;
  scene.add(lamp);

  const pared = new THREE.Mesh(new THREE.PlaneGeometry(48, 28), mat("#16242c"));
  pared.position.set(0, 6, MEDIDAS.maquina.z + 3.4);
  scene.add(pared);
  for (let i = 0; i < 7; i++) {
    const estante = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.5), mat(LOOK.maderaOscura));
    estante.position.set(-9.3 + i * 3.1, 2.4 + (i % 3) * 1.4, MEDIDAS.maquina.z + 3.1);
    scene.add(estante);
    const bote = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.85, 12), mat(i % 2 ? LOOK.verde : "#c9b48c"));
    bote.position.set(-9.3 + i * 3.1, 2.95, MEDIDAS.maquina.z + 3.1);
    scene.add(bote);
  }

  const mesa = new THREE.Mesh(new THREE.BoxGeometry(MEDIDAS.mesa.ancho, 0.5, MEDIDAS.mesa.fondo), mat(LOOK.madera, { roughness: 0.9 }));
  mesa.position.set(0, -0.25, 0);
  mesa.receiveShadow = true;
  scene.add(mesa);
  const canto = new THREE.Mesh(new THREE.BoxGeometry(MEDIDAS.mesa.ancho + 0.4, 0.6, 0.3), mat(LOOK.maderaOscura));
  canto.position.set(0, -0.3, -MEDIDAS.mesa.fondo / 2);
  scene.add(canto);
  const cajon = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.7, 1.1), mat(LOOK.maderaOscura));
  cajon.position.set(0, -0.35, -MEDIDAS.mesa.fondo / 2 + 0.6);
  cajon.receiveShadow = true;
  scene.add(cajon);
  const tirador = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), mat(LOOK.blanco));
  tirador.position.set(0, -0.3, -MEDIDAS.mesa.fondo / 2 + 1.1);
  scene.add(tirador);

  const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 1.7), mat(LOOK.blanco, { roughness: 0.6 }));
  cuerpo.position.set(0, 1.15, MEDIDAS.maquina.z);
  cuerpo.castShadow = true;
  scene.add(cuerpo);
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), mat(LOOK.verde, { emissive: LOOK.verdeClaro, emissiveIntensity: 0.45, roughness: 0.35 }));
  pantalla.position.set(0, 1.6, MEDIDAS.maquina.z - 0.88);
  pantalla.rotation.y = Math.PI;
  scene.add(pantalla);
  const ojoMat = mat(LOOK.tinta, { emissive: LOOK.tinta, emissiveIntensity: 0.25 });
  const ojoGeo = new THREE.CircleGeometry(0.11, 16);
  const ojoIzq = new THREE.Mesh(ojoGeo, ojoMat);
  ojoIzq.position.set(-0.34, 1.72, MEDIDAS.maquina.z - 0.9);
  const ojoDer = new THREE.Mesh(ojoGeo, ojoMat);
  ojoDer.position.set(0.34, 1.72, MEDIDAS.maquina.z - 0.9);
  const boca = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 8, 20, Math.PI), ojoMat);
  boca.position.set(0, 1.42, MEDIDAS.maquina.z - 0.9);
  boca.rotation.z = Math.PI;
  scene.add(ojoIzq, ojoDer, boca);
  for (const x of [-1.2, 1.2]) {
    const rueda = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 10, 20), mat(LOOK.tinta));
    rueda.position.set(x, 0.35, MEDIDAS.maquina.z - 0.9);
    scene.add(rueda);
  }

  const addTray = (place: Place, round: boolean) => {
    const c = trayCenter(place);
    const [w, d] = traySize(place);
    const radio = Math.min(w, d) / 2;
    const base = round
      ? new THREE.Mesh(new THREE.CylinderGeometry(radio, radio, 0.14, 34), mat(LOOK.verde))
      : new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.14, d * 0.94), mat(LOOK.verde));
    base.position.copy(c);
    base.receiveShadow = true;
    scene.add(base);
    // El borde de la bandeja es un marco, no una tapa: la madera del centro tiene que dejar ver el hueco.
    const marco = (): THREE.Mesh => {
      const ancho = (w * 0.94) / 2, fondo = (d * 0.94) / 2, gordo = 0.22;
      const fuera = new THREE.Shape();
      fuera.moveTo(-ancho, -fondo); fuera.lineTo(ancho, -fondo); fuera.lineTo(ancho, fondo); fuera.lineTo(-ancho, fondo); fuera.closePath();
      const dentro = new THREE.Path();
      dentro.moveTo(-ancho + gordo, -fondo + gordo); dentro.lineTo(ancho - gordo, -fondo + gordo);
      dentro.lineTo(ancho - gordo, fondo - gordo); dentro.lineTo(-ancho + gordo, fondo - gordo); dentro.closePath();
      fuera.holes.push(dentro);
      const g = new THREE.ExtrudeGeometry(fuera, { depth: 0.06, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      return new THREE.Mesh(g, mat(LOOK.verdeClaro, { roughness: 0.5 }));
    };
    const aro = round
      ? new THREE.Mesh(new THREE.TorusGeometry(radio, 0.09, 10, 34), mat(LOOK.verdeClaro))
      : marco();
    if (round) { aro.rotation.x = Math.PI / 2; aro.position.set(c.x, c.y + 0.1, c.z); }
    else aro.position.set(c.x, c.y + 0.09, c.z);
    scene.add(aro);
    // El dibujo de la bandeja no es fijo: lo pone el hueco de cada regla al pintar.
  };
  addTray("LEFT", true);
  addTray("RIGHT", false);

  const tabla = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.9), mat(LOOK.verde));
  tabla.position.set(CASA.x, 0.09, CASA.z);
  tabla.receiveShadow = true;
  scene.add(tabla);
  for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) {
    const sep = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 1.9), mat(LOOK.verdeClaro));
    sep.position.set(CASA.x + x, 0.2, CASA.z);
    scene.add(sep);
  }

  // El botón de verdad es el de la pantalla: aquí no se dibuja un disco que parezca pulsable.
  // `BOTON` sigue siendo el sitio donde cae.

  const piezas = new THREE.Group();
  scene.add(piezas);

  const clear = () => {
    for (const child of [...piezas.children]) {
      piezas.remove(child);
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material;
      if (m && !Array.isArray(m)) m.dispose();
    }
  };

  const setMood = (next: Mood) => {
    const abierto = next !== "sleep";
    ojoIzq.scale.set(1, abierto ? 1 : 0.12, 1);
    ojoDer.scale.set(1, abierto ? 1 : 0.12, 1);
    boca.rotation.z = next === "wrong" ? 0 : Math.PI;
    boca.scale.setScalar(next === "wrong" ? 0.65 : 1);
    ojoMat.color.set(next === "wrong" ? "#c0452f" : LOOK.tinta);
  };

  const paint = (state: StageState) => {
    clear();
    if (state.unsure) {
      const estante = new THREE.Mesh(new THREE.BoxGeometry(SHELF.w, 0.14, SHELF.d), mat(LOOK.verdeClaro, { roughness: 0.6 }));
      estante.position.set(SHELF.x, 0.1, SHELF.z);
      estante.receiveShadow = true;
      piezas.add(estante);
    }
    // El hueco de cada personaje, en el borde de atrás de su bandeja.
    for (const id of ["LEFT", "RIGHT"] as const) {
      const h = HUECO[id];
      const base = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, 0.06, 40), mat(LOOK.verde, { roughness: 0.5 }));
      base.position.set(h.x, 0.26, h.z);
      base.receiveShadow = true;
      piezas.add(base);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(h.r * 0.78, 0.035, 12, 44), mat(LOOK.verdeClaro, { roughness: 0.4 }));
      aro.rotation.x = Math.PI / 2;
      aro.position.set(h.x, 0.3, h.z);
      piezas.add(aro);
    }
    const inBox = state.pieces.map((_, i) => i)
      .filter((i) => !state.placed.some((p) => p.piece === i) && !state.machine.some((m) => m.piece === i));
    inBox.forEach((i, order) => {
      const pos = boxSlot(order);
      const mesh = pieceMesh(state.pieces[i]!);
      mesh.scale.setScalar(0.72);
      mesh.position.set(pos.x, pos.y, pos.z);
      piezas.add(mesh);
    });
    // El hueco de cada bandeja, en el mismo sitio donde luego cae la pieza.
    for (const place of ["LEFT", "RIGHT"] as const) {
      const huecos = state.hints?.[place] ?? [];
      const centro = trayCenter(place);
      const [w, fondo] = traySize(place);
      huecos.forEach((look, k) => {
        // En el borde de delante de la bandeja: ahí no llegan las piezas y el dibujo se sigue viendo.
        const marca = huecoMesh(look);
        marca.scale.setScalar(0.62);
        marca.position.set(centro.x + (huecos.length === 1 ? 0 : (k - 0.5) * Math.min(1.6, w * 0.4)),
          0.27, centro.z - fondo / 2 + 0.52);
        piezas.add(marca);
      });
    }
    const counts: Record<string, number> = { LEFT: 0, RIGHT: 0, UNSURE: 0 };
    const totals: Record<string, number> = { LEFT: 0, RIGHT: 0, UNSURE: 0 };
    for (const item of [...state.machine, ...state.placed]) totals[item.place] = (totals[item.place] ?? 0) + 1;
    for (const item of [...state.machine, ...state.placed]) {
      const k = counts[item.place] ?? 0;
      const cajas = celdas(item.place, totals[item.place] ?? 1, tam.width, tam.height);
      const caja = cajas[k];
      const pos = caja ? worldAt(caja.x + caja.w / 2, caja.y + caja.h / 2) : traySlot(item.place, k, totals[item.place] ?? 1);
      counts[item.place] = k + 1;
      const mesh = pieceMesh(state.pieces[item.piece]!);
      // En la bandeja las piezas se dibujan algo más pequeñas: así caben sin taparse y se ven sus rasgos.
      mesh.scale.setScalar(escalaPieza(item.place, pos));
      mesh.position.set(pos.x, 0.24, pos.z);
      piezas.add(mesh);
    }
    setMood(state.mood);
  };

  const target = new THREE.Vector3(0, 0.5, -1.4);
  // En pantalla ancha se mira algo más arriba y más hacia la máquina: si no, su cara se corta por arriba.
  const targetAncho = new THREE.Vector3(0, 1.7, -1.1);
  const away = new THREE.Vector3(0, 9.6, -8.0).normalize();
  let tam = { width: 0, height: 0 };
  const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.24);
  const rayo = new THREE.Raycaster();
  /** De un punto de la pantalla al punto de la mesa que hay debajo (a la altura de las piezas). */
  const worldAt = (sx: number, sy: number): THREE.Vector3 => {
    if (!tam.width || !tam.height) return new THREE.Vector3();
    rayo.setFromCamera(new THREE.Vector2((sx / tam.width) * 2 - 1, -(sy / tam.height) * 2 + 1), camera);
    const out = new THREE.Vector3();
    return rayo.ray.intersectPlane(plano, out) ?? new THREE.Vector3();
  };
  /**
   * Un solo reparto para el dibujo y el toque: las piezas de una bandeja se colocan en una rejilla de
   * celdas de 44 px centrada en la bandeja, y la pieza se dibuja en el centro de su celda. Así el
   * centro de la zona siempre cae dentro de la pieza y no hay solapes.
   */
  const celdas = (place: Place, n: number, width: number, height: number): Rect[] => {
    const zona = trayRects(width, height)[place];
    if (!zona || n <= 0) return [];
    const lado = 44;
    const cols = Math.max(1, Math.min(n, Math.floor(zona.w / lado) || 1));
    const rows = Math.ceil(n / cols);
    const x0 = zona.x + zona.w / 2 - (cols * lado) / 2;
    const y0 = zona.y + zona.h / 2 - (rows * lado) / 2;
    return Array.from({ length: n }, (_, k) => ({
      x: x0 + ((k % cols) + 0.5) * lado - lado / 2,
      y: y0 + (Math.floor(k / cols) + 0.5) * lado - lado / 2,
      w: lado,
      h: lado,
    }));
  };
  /** Cuánto ocupa una pieza de la bandeja en pantalla, para no salirse de su celda de 44 px. */
  const escalaPieza = (place: Place, pos?: THREE.Vector3): number => {
    const c = pos ?? trayCenter(place);
    const a = project(new THREE.Vector3(c.x - 0.5, 0.24, c.z), tam.width, tam.height);
    const b = project(new THREE.Vector3(c.x + 0.5, 0.24, c.z), tam.width, tam.height);
    const pxPorUnidad = Math.abs(b.x - a.x);
    if (!pxPorUnidad) return 0.8;
    // 40 px de pieza como mucho dentro de una celda de 44: así nunca se tocan dos piezas.
    return Math.min(0.8, 40 / (MEDIDAS.pieza * pxPorUnidad));
  };
  const resize = (width: number, height: number) => {
    tam = { width, height };
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const half = Math.tan((MEDIDAS.camara.campo * Math.PI) / 360);
    // En vertical la cámara se acerca: la mesa llena la pantalla y las piezas no bajan de 44 px.
    // En vertical entra la mesa entera de ancho; en horizontal, lo alto manda.
    // En horizontal, la máquina va arriba y se cortaba: se abre el alto para que entre entera.
    const alto = camera.aspect < 1 ? 5.5 : 6.8;
    const ancho = camera.aspect < 1 ? 5.2 : 7.6;
    const distance = Math.max(alto / half, ancho / (half * camera.aspect));
    // Cualquier pantalla más ancha que alta mira como la tableta horizontal: si no, la máquina se corta.
    const mira = camera.aspect > 1 ? targetAncho : target;
    camera.position.copy(mira).add(away.clone().multiplyScalar(distance));
    camera.lookAt(mira);
    camera.updateProjectionMatrix();
  };

  const project = (p: THREE.Vector3, width: number, height: number) => {
    const v = p.clone().project(camera);
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height };
  };
  const rectAt = (p: THREE.Vector3, width: number, height: number, escala = 1): Rect => {
    const c = project(p, width, height);
    const e = project(p.clone().add(new THREE.Vector3(0.55 * escala, 0, 0)), width, height);
    const side = Math.max(44, Math.abs(e.x - c.x) * 2);
    return { x: c.x - side / 2, y: c.y - side / 2, w: side, h: side };
  };

  const trayRects = (width: number, height: number): Partial<Record<Place, Rect>> => {
    const trays: Partial<Record<Place, Rect>> = {};
    for (const place of ["LEFT", "RIGHT", "UNSURE"] as Place[]) {
      const c = trayCenter(place);
      const [w, d] = traySize(place);
      const a = project(new THREE.Vector3(c.x - w / 2, 0.16, c.z + d / 2), width, height);
      const b = project(new THREE.Vector3(c.x + w / 2, 0.16, c.z - d / 2), width, height);
      trays[place] = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
    }
    return trays;
  };

  const anchors = (state: StageState, width: number, height: number): Anchors => {
    const trays = trayRects(width, height);
    if (!state.unsure) delete trays.UNSURE;
    const pieces: Record<number, Rect> = {};
    // Cada pieza tiene su zona y no se pisa con la de al lado: las de una bandeja se reparten su
    // rectángulo en celdas iguales, sin solapes. Lo que se toca es la celda de esa pieza, no la de otra.
    const porBandeja: Record<string, number[]> = { LEFT: [], RIGHT: [], UNSURE: [] };
    for (const item of [...state.machine, ...state.placed]) porBandeja[item.place]?.push(item.piece);
    const enBandeja = (i: number) => porBandeja.LEFT!.includes(i) || porBandeja.RIGHT!.includes(i) || porBandeja.UNSURE!.includes(i);
    let order = 0;
    for (let i = 0; i < state.pieces.length; i++) {
      if (enBandeja(i)) continue;
      pieces[i] = rectAt(boxSlot(order++), width, height);
    }
    for (const place of ["LEFT", "RIGHT", "UNSURE"] as Place[]) {
      const ids = porBandeja[place]!;
      if (!ids.length) continue;
      const cajas = celdas(place, ids.length, width, height);
      ids.forEach((piece, k) => {
        const caja = cajas[k];
        if (caja) pieces[piece] = caja;
        else pieces[piece] = rectAt(traySlot(place, k, ids.length), width, height, 0.8);
      });
    }
    // El botón es el disco: su ancho en pantalla, y el texto en el centro.
    const izq = project(BOTON.clone().add(new THREE.Vector3(-0.62, 0, 0)), width, height);
    const der = project(BOTON.clone().add(new THREE.Vector3(0.62, 0, 0)), width, height);
    const centro = project(BOTON, width, height);
    const anchoPx = Math.max(44, der.x - izq.x);
    const altoPx = Math.max(44, anchoPx * 0.62);
    return { trays, pieces, button: { x: centro.x - anchoPx / 2, y: centro.y - altoPx / 2, w: anchoPx, h: altoPx } };
  };

  return {
    renderer, scene, camera, resize, setMood, paint, anchors,
    dispose() {
      clear();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
