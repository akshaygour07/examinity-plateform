const fs = require("node:fs");
const zlib = require("node:zlib");

function literalStrings(text) {
  const values = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "(") continue;
    let depth = 1;
    let value = "";
    for (i++; i < text.length && depth > 0; i++) {
      const character = text[i];
      if (character === "\\") {
        const escaped = text[++i];
        if (escaped === "n") value += "\n";
        else if (escaped === "r") value += "\r";
        else if (escaped === "t") value += "\t";
        else if (escaped === "b") value += "\b";
        else if (escaped === "f") value += "\f";
        else if (escaped === "\r" || escaped === "\n") {
          if (escaped === "\r" && text[i + 1] === "\n") i++;
        } else if (/[0-7]/.test(escaped || "")) {
          let octal = escaped;
          for (let count = 0; count < 2 && /[0-7]/.test(text[i + 1] || ""); count++) octal += text[++i];
          value += String.fromCharCode(parseInt(octal, 8));
        } else value += escaped || "";
      } else if (character === "(") {
        depth++;
        value += character;
      } else if (character === ")") {
        depth--;
        if (depth > 0) value += character;
      } else value += character;
    }
    if (depth === 0 && value.trim()) values.push(value);
    i--;
  }
  return values;
}

for (const file of process.argv.slice(2)) {
  const bytes = fs.readFileSync(file);
  const source = bytes.toString("latin1");
  const output = [];
  let position = 0;
  while ((position = source.indexOf("stream", position)) >= 0) {
    let start = position + 6;
    while (bytes[start] === 10 || bytes[start] === 13) start++;
    const end = source.indexOf("endstream", start);
    if (end < 0) break;
    let stop = end;
    while (stop > start && (bytes[stop - 1] === 10 || bytes[stop - 1] === 13)) stop--;
    const dictionary = source.slice(Math.max(0, position - 160), position);
    if (dictionary.includes("FlateDecode")) {
      const stream = bytes.subarray(start, stop);
      for (const inflate of [zlib.inflateSync, zlib.inflateRawSync]) {
        try {
          const decoded = inflate(stream, { maxOutputLength: 16 * 1024 * 1024 }).toString("latin1");
          if (/\b(?:BT|Tj|TJ|Tf)\b/.test(decoded)) output.push(decoded);
          break;
        } catch {}
      }
    }
    position = end + 9;
  }
  console.log(`\n### ${file}\n${literalStrings(output.join("\n")).join(" ")}`);
}
