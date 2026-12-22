// Deploys TrustTrailRegistry, registers two demo verifiers, and seeds one
// verified, live campaign. Run:
//   npx hardhat node            (terminal 1)
//   npm run deploy:local        (terminal 2)
const hre = require("hardhat");

async function main() {
  const [admin, hospital, ngo, family, gateway] = await hre.ethers.getSigners();

  const Factory = await hre.ethers.getContractFactory("TrustTrailRegistry");
  const registry = await Factory.deploy();
  await registry.waitForDeployment();

  await registry.registerVerifier(hospital.address, "Apollo Hospitals Chennai", 0);
  await registry.registerVerifier(ngo.address, "Seva Foundation", 1);
  await registry.grantRole(await registry.GATEWAY_ROLE(), gateway.address);

  const target = hre.ethers.parseEther("1"); // demo units
  const fingerprint = await registry.computeFingerprint("HOSP-001", "BILL-100", target);
  await registry
    .connect(family)
    .createCampaign("HOSP-001", "BILL-100", target, fingerprint, 0,
      hre.ethers.keccak256(hre.ethers.toUtf8Bytes("demo-consent")));
  await registry.connect(hospital).confirmCampaign(1);
  await registry.connect(family).goLive(1);

  console.log("TrustTrailRegistry:", await registry.getAddress());
  console.log("Hospital verifier: ", hospital.address);
  console.log("NGO verifier:      ", ngo.address);
  console.log("Payment gateway:   ", gateway.address);
  console.log("Seed campaign #1:  LIVE (target 1 demo unit, HOSP-001 / BILL-100)");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
