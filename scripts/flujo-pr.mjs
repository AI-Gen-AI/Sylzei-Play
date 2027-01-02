#!/usr/bin/env node
// Flujo completo de un carril: pruebas, PR en borrador y espera de la CI.
//
//   node scripts/flujo-pr.mjs --rama feat/mi-rama --titulo "feat(x): lo que sea" --cuerpo cuerpo.md
//
// Pasos, en este orden y sin saltarse ninguno:
//   1. Comprueba que la rama existe en local y que el árbol está limpio.
//   2. Ejecuta las pruebas del proyecto (por defecto: typecheck y test de todo el monorepo). Si salen
//      en rojo, aquí se acaba: no hay push y no hay PR.
//   3. Empuja la rama (nunca a la fuerza).
//   4. Abre la PR en borrador contra la rama base (si ya hay una abierta para esa rama, la reutiliza).
//   5. Espera a que la CI termine y devuelve el resultado con el enlace de cada trabajo.
//
// Nunca fusiona y nunca reescribe una rama: si el push falla porque el remoto va por delante, para
// y lo dice, en vez de forzar. El token se lee del entorno (GITHUB_TOKEN o GH_TOKEN) y no se escribe
// en ningún sitio.
//
// Salidas: 0 todo en verde · 2 fallaron las pruebas · 3 la CI salió roja · 4 se agotó la espera.
//
// Opciones:
//   --rama <nombre>        Rama que se sube y se convierte en PR. Obligatoria.
//   --titulo <texto>       Título de la PR. Obligatorio.
//   --cuerpo <fichero>     Fichero Markdown con el cuerpo de la PR. Opcional.
//   --base <rama>          Rama contra la que se abre. Por defecto, la de Dirección del repo.
//   --pruebas <comando>    Comando de pruebas. Por defecto, typecheck y test del monorepo.
//   --sin-pruebas          Se salta el paso 2 (solo para ramas de documentación).
//   --espera <minutos>     Tiempo máximo de espera de la CI. Por defecto, 30.
//   --cada <segundos>      Cada cuánto se pregunta por la CI. Por defecto, 20.
//   --sin-push             No empuja: da por hecho que la rama ya está en el remoto.
//   --simulacro            No toca nada: enseña el repositorio, la base y el comando de pruebas que
//                          usaría, comprueba que la base existe en el remoto y sale con 0.
//   --ayuda                Esto mismo.

import { spawn } from 'node:child_process';

const BASE_POR_DEFECTO = 'claude/friendly-goldberg-svinlp';
const PRUEBAS_POR_DEFECTO = 'pnpm -r typecheck && pnpm -r test';

const opciones = leerArgumentos(process.argv.slice(2));

if (opciones.ayuda) {
  const texto = (await import('node:fs')).readFileSync(new URL(import.meta.url), 'utf8');
  const desde = texto.indexOf('// Flujo completo');
  console.log(texto.slice(desde, texto.indexOf('import { spawn }')).replace(/^\/\/ ?/gm, ''));
  process.exit(0);
}

if (!opciones.rama || !opciones.titulo) {
  salir(1, 'Faltan datos: hacen falta --rama y --titulo. Usa --ayuda para ver el resto.');
}

const repo = await repoDelRemoto();
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) salir(1, 'Falta el token: ponlo en GITHUB_TOKEN (o GH_TOKEN). No se escribe en ningún fichero.');

console.log(`Repositorio: ${repo.dueno}/${repo.nombre} · rama ${opciones.rama} · base ${opciones.base}`);

// 1. Estado del árbol y de la rama.
await exigir(arbolLimpio(), 'el árbol tiene cambios sin confirmar; confírmalos antes de lanzar el flujo.');
await exigir(ramaExiste(opciones.rama), `la rama ${opciones.rama} no existe en local.`);

const cabeza = (await capturar('git', ['rev-parse', 'HEAD'])).trim();
console.log(`Cabeza: ${cabeza.slice(0, 10)}`);

if (opciones.simulacro) {
  console.log('\n== Simulacro: no se empuja, no se abre PR y no se toca nada.');
  console.log(`Base que se usaría: ${opciones.base}`);
  console.log(`Pruebas que se lanzarían: ${opciones.sinPruebas ? '(omitidas)' : opciones.pruebas}`);
  const existe = await api('GET', `/repos/${repo.dueno}/${repo.nombre}/branches/${encodeURIComponent(opciones.base)}`);
  console.log(`La base existe en el remoto: ${existe.name} en ${existe.commit.sha.slice(0, 10)}`);
  console.log('Simulacro correcto: el flujo sabe dónde está y contra qué abriría.');
  process.exit(0);
}

// 1. Pruebas del proyecto, ANTES de empujar nada.
if (!opciones.sinPruebas) {
  console.log(`\n== Pruebas: ${opciones.pruebas}`);
  const codigo = await correr('sh', ['-c', opciones.pruebas]);
  if (codigo !== 0) salir(2, `las pruebas fallaron (código ${codigo}). No se empuja y no se abre PR.`);
  console.log('Pruebas en verde.');
} else {
  console.log('\n== Pruebas: omitidas a propósito (--sin-pruebas).');
}

// 2. Push, solo con las pruebas en verde.
if (!opciones.sinPush) {
  console.log(`\n== Push de ${opciones.rama}`);
  const push = await correr('git', ['push', '--set-upstream', 'origin', opciones.rama]);
  if (push !== 0) salir(3, 'el push falló. No se fuerza nunca: mira si el remoto va por delante y tráelo con merge.');
} else {
  console.log('\n== Push: omitido a propósito (--sin-push).');
}

// 3. PR en borrador.
console.log('\n== PR');
const existente = await api('GET', `/repos/${repo.dueno}/${repo.nombre}/pulls?state=open&head=${repo.dueno}:${opciones.rama}`);
let pr;
if (Array.isArray(existente) && existente.length) {
  pr = existente[0];
  console.log(`Ya había una PR abierta para esta rama: #${pr.number} ${pr.html_url}`);
} else {
  const cuerpo = opciones.cuerpo ? await leerFichero(opciones.cuerpo) : '';
  pr = await api('POST', `/repos/${repo.dueno}/${repo.nombre}/pulls`, {
    title: opciones.titulo,
    head: opciones.rama,
    base: opciones.base,
    body: cuerpo,
    draft: true,
  });
  console.log(`PR en borrador: #${pr.number} ${pr.html_url}`);
}

// 4. Espera de la CI.
console.log(`\n== CI (máximo ${opciones.espera} minutos, preguntando cada ${opciones.cada} s)`);
const limite = Date.now() + opciones.espera * 60_000;
let ultimoResumen = '';
for (;;) {
  const estado = await estadoDeCi(repo, cabeza);
  const resumen = estado.trabajos.map((t) => `${t.nombre}=${t.estado}`).join(' · ');
  if (resumen !== ultimoResumen) {
    console.log(`[${new Date().toLocaleTimeString('es-ES')}] ${resumen || 'sin trabajos todavía'}`);
    ultimoResumen = resumen;
  }
  if (estado.terminado) {
    imprimirTabla(estado.trabajos);
    const rojos = estado.trabajos.filter((t) => !t.bien);
    if (rojos.length) {
      console.log(`\nCI en rojo: ${rojos.map((t) => t.nombre).join(', ')}`);
      for (const t of rojos) console.log(`  ${t.nombre}: ${t.enlace || '(sin enlace)'}`);
      salir(3, 'la CI no está en verde.');
    }
    console.log(`\nCI en verde sobre ${cabeza.slice(0, 10)}. PR: ${pr.html_url}`);
    process.exit(0);
  }
  if (Date.now() > limite) {
    imprimirTabla(estado.trabajos);
    salir(4, `la CI no terminó en ${opciones.espera} minutos. PR: ${pr.html_url}`);
  }
  await esperar(opciones.cada * 1000);
}

// ---------------------------------------------------------------------------

function leerArgumentos(args) {
  const salida = {
    base: BASE_POR_DEFECTO,
    pruebas: PRUEBAS_POR_DEFECTO,
    espera: 30,
    cada: 20,
    sinPruebas: false,
    sinPush: false,
    simulacro: false,
    ayuda: false,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const siguiente = () => {
      const v = args[++i];
      if (v === undefined) salir(1, `a ${a} le falta el valor.`);
      return v;
    };
    if (a === '--rama') salida.rama = siguiente();
    else if (a === '--titulo') salida.titulo = siguiente();
    else if (a === '--cuerpo') salida.cuerpo = siguiente();
    else if (a === '--base') salida.base = siguiente();
    else if (a === '--pruebas') salida.pruebas = siguiente();
    else if (a === '--espera') salida.espera = Number(siguiente());
    else if (a === '--cada') salida.cada = Number(siguiente());
    else if (a === '--sin-pruebas') salida.sinPruebas = true;
    else if (a === '--sin-push') salida.sinPush = true;
    else if (a === '--simulacro') salida.simulacro = true;
    else if (a === '--ayuda' || a === '-h' || a === '--help') salida.ayuda = true;
    else salir(1, `opción desconocida: ${a}. Usa --ayuda.`);
  }
  return salida;
}

async function repoDelRemoto() {
  const url = (await capturar('git', ['remote', 'get-url', 'origin'])).trim();
  const m = url.match(/github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?$/);
  if (!m) salir(1, `no sé leer el repositorio de este remoto: ${url}`);
  return { dueno: m[1], nombre: m[2] };
}

async function arbolLimpio() {
  return (await capturar('git', ['status', '--porcelain'])).trim() === '';
}

async function ramaExiste(rama) {
  const r = await capturar('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${rama}`], { silencioso: true });
  return r !== null;
}

async function exigir(condicion, mensaje) {
  if (!(await condicion)) salir(1, mensaje);
}

async function correr(cmd, args) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: 'inherit' });
    p.on('close', (codigo) => resolve(codigo ?? 1));
  });
}

async function capturar(cmd, args, { silencioso = false } = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', silencioso ? 'ignore' : 'inherit'] });
    let salida = '';
    p.stdout.on('data', (d) => (salida += d));
    p.on('close', (codigo) => resolve(codigo === 0 ? salida : silencioso ? null : salir(1, `${cmd} ${args.join(' ')} falló`)));
  });
}

async function leerFichero(ruta) {
  const { readFile } = await import('node:fs/promises');
  return readFile(ruta, 'utf8');
}

async function api(metodo, ruta, cuerpo) {
  const respuesta = await fetch(`https://api.github.com${ruta}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'sylzei-flujo-pr',
      ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (!respuesta.ok) {
    const detalle = await respuesta.text();
    salir(3, `GitHub respondió ${respuesta.status} en ${metodo} ${ruta}: ${detalle.slice(0, 300)}`);
  }
  return respuesta.json();
}

async function estadoDeCi(repo, sha) {
  const [checks, estados] = await Promise.all([
    api('GET', `/repos/${repo.dueno}/${repo.nombre}/commits/${sha}/check-runs?per_page=100`),
    api('GET', `/repos/${repo.dueno}/${repo.nombre}/commits/${sha}/status`),
  ]);
  const trabajos = [
    ...(checks.check_runs ?? []).map((c) => ({
      nombre: c.name,
      estado: c.status === 'completed' ? c.conclusion : c.status,
      bien: c.status === 'completed' && ['success', 'neutral', 'skipped'].includes(c.conclusion),
      enlace: c.html_url,
    })),
    ...(estados.statuses ?? []).map((s) => ({
      nombre: s.context,
      estado: s.state,
      bien: s.state === 'success',
      enlace: s.target_url,
    })),
  ];
  const terminado = trabajos.length > 0 && trabajos.every((t) => t.estado !== 'queued' && t.estado !== 'in_progress' && t.estado !== 'pending' && t.estado !== 'waiting' && t.estado !== 'requested');
  return { trabajos, terminado };
}

function imprimirTabla(trabajos) {
  if (!trabajos.length) {
    console.log('\nNo hay trabajos de CI en esta cabeza (el repo no los lanza para estos cambios).');
    return;
  }
  console.log('');
  const ancho = Math.max(...trabajos.map((t) => t.nombre.length));
  for (const t of trabajos) {
    console.log(`${t.bien ? 'OK  ' : 'MAL '} ${t.nombre.padEnd(ancho)}  ${t.estado}  ${t.enlace ?? ''}`);
  }
}

function esperar(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function salir(codigo, mensaje) {
  console.error(`\n${mensaje}`);
  process.exit(codigo);
}
