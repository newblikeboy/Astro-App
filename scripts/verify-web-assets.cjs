const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const assert = require("node:assert/strict");

/** verifyDirectory checks that every compressed build asset decodes to its final deployed original, including Vite's resolved preloads. */
function verifyDirectory(directory) {
  let count = 0;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) count += verifyDirectory(file);
    else if (entry.name.endsWith(".gz")) {
      assert.deepEqual(zlib.gunzipSync(fs.readFileSync(file)), fs.readFileSync(file.slice(0, -3)), `Compressed asset differs from final original: ${file}`);
      count++;
    }
  }
  return count;
}

const count = verifyDirectory(path.resolve(__dirname, "../web/dist"));
assert.ok(count > 0, "No compressed build assets were produced");
console.log(`Verified ${count} compressed assets against final originals.`);
