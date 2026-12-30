// Check the actual positions and indices submitted to Three, including on
// backward routes (which can start at a negative world-space phase).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function compile(path, imports = {}) {
  const source = await readFile(new URL("../src/game-v2/" + path, import.meta.url), "utf8");
  let { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  for (const [name, url] of Object.entries(imports)) {
    outputText = outputText.replace(JSON.stringify(name), JSON.stringify(url));
  }
  return "data:text/javascript;base64," + Buffer.from(outputText).toString("base64");
}
const { characters, frameSize } = await import(
  await compile("assets/characters.ts", {
    "./character-bounds": await compile("assets/character-bounds.ts"),
  })
);
const { stridePlane, stride, strideSoles } = await import(
  await compile("world/walking.ts", { three: import.meta.resolve("three") })
);

const cast = [characters.benji, ...Object.values(characters.pedestrian)];
for (const actor of cast) {
  for (const face of ["front", "back", "left", "right"]) {
    const label = actor.id + "/" + face;
    const mesh = stridePlane(frameSize(actor, face), actor.id, face);
    const p = mesh.getAttribute("position");
    const indices = mesh.getIndex().array;
    assert.ok(Math.max(...indices) < p.count && p.count === mesh.getAttribute("uv").count, label);
    const lifts = [0, 0];
    const reach = [];
    for (let i = -12; i <= 12; i++) {
      stride(mesh, i / 12, 1.1);
      assert.ok(p.array.every(Number.isFinite), label);
      const [a, b] = strideSoles(mesh);
      assert.equal(Math.min(a.y, b.y), 0, label + " has no planted sole");
      lifts[0] = Math.max(lifts[0], a.y);
      lifts[1] = Math.max(lifts[1], b.y);
      reach.push(a.x - b.x);
    }
    assert.ok(Math.min(...lifts) > 0.06, label + " must lift both feet in turn");
    if (face === "left" || face === "right") {
      assert.ok(Math.min(...reach) < -0.36 && Math.max(...reach) > 0.36, label + " must pass");
    }
    mesh.dispose();
  }
}
console.log("PASS:", cast.length, "walkers × four views, alternating lift, planted sole and side reach");
