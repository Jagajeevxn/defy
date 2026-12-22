// Compile contracts with the `solc` npm package (soljson) and emit
// Hardhat-style artifacts into artifacts/ — so `npx hardhat test
// --no-compile` works even where binaries.soliditylang.org is unreachable
// (Hardhat's compiler downloader needs that host; solc-js needs only npm).
// On a normal machine, plain `npx hardhat compile` works too.
const fs = require("fs");
const path = require("path");
const solc = require("solc");

const root = path.join(__dirname, "..");

function findFile(sourceName) {
  if (sourceName.startsWith("@openzeppelin/")) {
    return path.join(root, "node_modules", sourceName);
  }
  // Relative imports inside contracts/ and bare names handled by caller.
  const candidates = [
    path.join(root, sourceName),
    path.join(root, "contracts", path.basename(sourceName)),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error(`Import not found: ${sourceName}`);
}

const sources = {};
for (const file of fs.readdirSync(path.join(root, "contracts"))) {
  if (file.endsWith(".sol")) sources[`contracts/${file}`] = fs.readFileSync(path.join(root, "contracts", file), "utf8");
}

const input = {
  language: "Solidity",
  sources: Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, { content: v }])),
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode", "evm.deployedBytecode"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input), {
  import: (sourceName) => {
    try { return { contents: fs.readFileSync(findFile(sourceName), "utf8") }; }
    catch (e) { return { error: String(e) }; }
  },
}));

if (output.errors) {
  const fatal = output.errors.filter((e) => e.severity === "error");
  for (const e of output.errors) console.error(e.formattedMessage);
  if (fatal.length) process.exit(1);
}

for (const [sourceName, contracts] of Object.entries(output.contracts)) {
  for (const [contractName, c] of Object.entries(contracts)) {
    const dir = path.join(root, "artifacts", sourceName);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, `${contractName}.json`),
      JSON.stringify({
        _format: "hh-sol-artifact-1",
        contractName,
        sourceName,
        abi: c.abi,
        bytecode: "0x" + c.evm.bytecode.object,
        deployedBytecode: "0x" + c.evm.deployedBytecode.object,
        linkReferences: c.evm.bytecode.linkReferences || {},
        deployedLinkReferences: c.evm.deployedBytecode.linkReferences || {},
      }, null, 2)
    );
    console.log(`✓ ${contractName} -> artifacts/${sourceName}/${contractName}.json`);
  }
}
