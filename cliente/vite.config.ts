import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import { PROTOCOL_VERSION } from "../spike/src/protocol.ts";

// shortcut: la versión es el commit; publicar siempre con todo commiteado, o dos builds distintos comparten versión y las pestañas viejas no se recargan.
const commit = () => { try { return execSync("git rev-parse --short HEAD").toString().trim(); } catch { return "local"; } };

// El motor vive en ../spike/src/engine; Vite debe poder servir esa carpeta en dev.
export default defineConfig(({ command }) => {
  const version = command === "build" ? commit() : "local";
  return {
    server: { fs: { allow: [".."] } },
    define: { __COMMIT__: JSON.stringify(version) },
    // dist/version.json: lo consulta el juego para saber si hay una versión nueva (antes se escribía a mano al publicar).
    plugins: [{
      name: "version-json",
      apply: "build" as const,
      generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ commit: version, protocolo: PROTOCOL_VERSION }) }); },
    }],
  };
});
