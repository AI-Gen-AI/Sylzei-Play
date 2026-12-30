import React, { useEffect, useRef } from "react";
import type { TeachCase, TeachPiece, TeachPlace } from "@sylzei/content-schemas";
import * as THREE from "three";

import { MEDIDAS } from "./medidas.js";
import "./techdomo-scene.css";

export interface SceneState {
  readonly case: TeachCase;
  readonly placed: readonly { readonly piece: number; readonly place: TeachPlace }[];
  readonly machine: readonly { readonly piece: number; readonly place: TeachPlace }[];
  readonly lit: readonly number[];
  readonly selected?: number;
}

const COLOURS = ["#2f66d6", "#e89422", "#f49ac4"] as const;
const WOOD = "#6b4a2f";
const TRAY = "#3d4d70";
const MACHINE = "#22304f";

function pieceMesh(piece: TeachPiece): THREE.Mesh {
  const size = MEDIDAS.pieza;
  const alto = 0.36;
  const geometry = piece.shape === 0
    ? new THREE.CylinderGeometry(size / 2, size / 2, alto, 28)
    : piece.shape === 1
      ? new THREE.BoxGeometry(size, alto, size)
      : new THREE.CylinderGeometry(size / 2, size / 2, alto, 3);
  const material = new THREE.MeshStandardMaterial({ color: COLOURS[piece.color] ?? COLOURS[0], roughness: 0.6, metalness: 0.05 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.y = alto / 2 + 0.01;
  return mesh;
}

function build(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(MEDIDAS.camara.campo, 1, 0.1, 100);
  camera.lookAt(new THREE.Vector3(...MEDIDAS.camara.mira));

  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2a2118, 0.9));
  const lamp = new THREE.DirectionalLight(0xfff2d8, 1.6);
  lamp.position.set(-3, 9, -4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.left = -9;
  lamp.shadow.camera.right = 9;
  lamp.shadow.camera.top = 9;
  lamp.shadow.camera.bottom = -9;
  scene.add(lamp);

  const table = new THREE.Mesh(
    new THREE.BoxGeometry(MEDIDAS.mesa.ancho, 0.5, MEDIDAS.mesa.fondo),
    new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.9 }),
  );
  table.position.set(0, -0.25, 0);
  table.receiveShadow = true;
  scene.add(table);

  const machine = new THREE.Mesh(
    new THREE.BoxGeometry(MEDIDAS.maquina.ancho, MEDIDAS.maquina.alto, MEDIDAS.maquina.fondo),
    new THREE.MeshStandardMaterial({ color: MACHINE, roughness: 0.5, metalness: 0.2 }),
  );
  machine.position.set(0, MEDIDAS.maquina.alto / 2, MEDIDAS.maquina.z);
  machine.castShadow = true;
  scene.add(machine);
  const ventana = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.1),
    new THREE.MeshStandardMaterial({ color: "#8ff0ff", emissive: "#2a6f7d", emissiveIntensity: 0.7, roughness: 0.2 }),
  );
  ventana.position.set(0, MEDIDAS.maquina.alto - 0.75, MEDIDAS.maquina.z - MEDIDAS.maquina.fondo / 2 - 0.01);
  ventana.rotation.y = Math.PI;
  scene.add(ventana);

  const rims = new THREE.Group();
  const addTray = (x0: number, x1: number, z0: number, z1: number) => {
    const ancho = x1 - x0, fondo = z1 - z0, alto = MEDIDAS.bandejas.borde;
    const material = new THREE.MeshStandardMaterial({ color: TRAY, roughness: 0.8 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.12, fondo), material);
    board.position.set((x0 + x1) / 2, 0.06, (z0 + z1) / 2);
    board.receiveShadow = true;
    rims.add(board);
    const side = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, alto, d), material);
      m.position.set(x, alto / 2, z);
      m.castShadow = true;
      rims.add(m);
    };
    side(ancho, 0.12, (x0 + x1) / 2, z0);
    side(ancho, 0.12, (x0 + x1) / 2, z1);
    side(0.12, fondo, x0, (z0 + z1) / 2);
    side(0.12, fondo, x1, (z0 + z1) / 2);
  };
  const L = MEDIDAS.bandejas.izquierda, R = MEDIDAS.bandejas.derecha;
  addTray(L[0], L[1], L[2], L[3]);
  addTray(R[0], R[1], R[2], R[3]);
  addTray(MEDIDAS.caja.x - MEDIDAS.caja.ancho / 2, MEDIDAS.caja.x + MEDIDAS.caja.ancho / 2,
    MEDIDAS.caja.z - MEDIDAS.caja.fondo / 2, MEDIDAS.caja.z + MEDIDAS.caja.fondo / 2);
  scene.add(rims);

  const pieces = new THREE.Group();
  scene.add(pieces);

  const clear = () => {
    for (const child of [...pieces.children]) {
      pieces.remove(child);
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (material && !Array.isArray(material)) material.dispose();
    }
  };

  const paint = (state: SceneState) => {
    clear();
    const inTray = (place: TeachPlace, order: number) => {
      const [x0, x1, z0, z1] = place === "LEFT" ? L : R;
      const cols = 3;
      const col = order % cols, row = Math.floor(order / cols);
      return [(x0 + x1) / 2 + (col - 1) * (MEDIDAS.pieza + 0.2), (z0 + z1) / 2 + (row - 0.5) * (MEDIDAS.pieza + 0.2)] as const;
    };
    const put = (piece: TeachPiece, x: number, z: number) => {
      const mesh = pieceMesh(piece);
      mesh.position.set(x, mesh.position.y, z);
      pieces.add(mesh);
    };
    const placedIds = new Set(state.placed.map((p) => p.piece));
    const machineIds = new Set(state.machine.map((p) => p.piece));
    const box = state.case.pieces.map((_, i) => i).filter((i) => !placedIds.has(i) && !machineIds.has(i));
    // En la caja las piezas se ven algo más pequeñas para que quepan todas sin salirse del borde.
    const enCaja = 0.72;
    const cols = 3;
    const rows = Math.max(1, Math.ceil(box.length / cols));
    box.forEach((i, order) => {
      const col = order % cols, row = Math.floor(order / cols);
      const mesh = pieceMesh(state.case.pieces[i]!);
      mesh.scale.setScalar(enCaja);
      mesh.position.set(
        MEDIDAS.caja.x + (col - (cols - 1) / 2) * (MEDIDAS.pieza * enCaja + 0.06),
        mesh.position.y * enCaja,
        MEDIDAS.caja.z + (row - (rows - 1) / 2) * (MEDIDAS.pieza * enCaja + 0.06),
      );
      pieces.add(mesh);
    });
    const counts: Record<string, number> = { LEFT: 0, RIGHT: 0, UNSURE: 0 };
    for (const item of state.machine) {
      const [x, z] = inTray(item.place, counts[item.place] ?? 0);
      counts[item.place] = (counts[item.place] ?? 0) + 1;
      put(state.case.pieces[item.piece]!, x, z);
    }
    for (const item of state.placed) {
      const [x, z] = inTray(item.place, counts[item.place] ?? 0);
      counts[item.place] = (counts[item.place] ?? 0) + 1;
      put(state.case.pieces[item.piece]!, x, z);
    }
  };

  // La mesa entera tiene que caber: en vertical la cámara se aleja hasta que entra el ancho.
  const target = new THREE.Vector3(...MEDIDAS.camara.mira);
  const away = new THREE.Vector3(MEDIDAS.camara.x, MEDIDAS.camara.y, MEDIDAS.camara.z).sub(target).normalize();
  const resize = () => {
    const width = host.clientWidth || 1, height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const half = Math.tan((MEDIDAS.camara.campo * Math.PI) / 360);
    const distance = Math.max(6.6 / half, 6.4 / (half * camera.aspect));
    camera.position.copy(target).add(away.clone().multiplyScalar(distance));
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  };
  resize();

  return {
    renderer, scene, camera, paint, resize,
    dispose() {
      clear();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** La escena del Techdomo: máquina, mesa, bandejas y piezas con volumen. Solo se carga al entrar. */
export function TechdomoScene(state: SceneState) {
  const host = useRef<HTMLDivElement>(null);
  const built = useRef<ReturnType<typeof build> | undefined>(undefined);

  useEffect(() => {
    if (!host.current) return;
    try {
      built.current = build(host.current);
    } catch {
      if (host.current) host.current.dataset.noWebgl = "true";
      return;
    }
    let handle = requestAnimationFrame(function frame() {
      if (!built.current) return;
      built.current.renderer.render(built.current.scene, built.current.camera);
      handle = requestAnimationFrame(frame);
    });
    const onResize = () => built.current?.resize();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(handle);
      window.removeEventListener("resize", onResize);
      built.current?.dispose();
      built.current = undefined;
    };
  }, []);

  useEffect(() => {
    built.current?.paint(state);
  }, [state]);

  return <div className="techdomo-scene" ref={host} data-techdomo-scene aria-hidden="true"/>;
}
