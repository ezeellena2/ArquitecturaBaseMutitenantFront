// Reproduce el botón de la barra móvil. Un blanco táctil ampliado no puede ocultar un desborde real.
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import { checkClipping } from "./prueba-usuarios.mjs";

test("la medición distingue el ::after táctil de un contenido cortado y verifica las nueve posiciones", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
    await page.setContent(`<style>
      button { position:relative; width:40px; height:40px; border:1px solid; padding:0; overflow:visible }
      button::after { position:absolute; content:""; inset:-3px }
      span { display:block; width:18px; height:18px }
    </style><main><header data-slot="app-bar"><button aria-label="Panel" aria-expanded="false"><span></span></button></header></main>`);
    const sizes = () => page.locator("button").evaluate(b => [b.clientWidth, b.scrollWidth]);
    assert.deepEqual(await sizes(), [38, 41]);
    await checkClipping(page);
    assert.deepEqual(await sizes(), [38, 41], "restituye el blanco táctil");
    const clipped = await page.addStyleTag({ content: "span { width:56px }" });
    await assert.rejects(checkClipping(page), /Panel/);
    await clipped.evaluate(style => style.remove());
    await page.addStyleTag({ content: "button::after { content:none }" });
    await assert.rejects(checkClipping(page), /44 × 44/);
  } finally {
    await browser.close();
  }
});
