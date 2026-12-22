// Deploys MockINRToken + IncomeAttestation + KamaiLendingPool, seeds demo
// liquidity and one demo attestation. Run:
//   npx hardhat node            (terminal 1)
//   npm run deploy:local        (terminal 2)
const hre = require("hardhat");

async function main() {
  const [deployer, lender, worker] = await hre.ethers.getSigners();
  const parse = hre.ethers.parseEther;

  const Token = await hre.ethers.getContractFactory("MockINRToken");
  const token = await Token.deploy();
  await token.waitForDeployment();

  const Attestation = await hre.ethers.getContractFactory("IncomeAttestation");
  const attestation = await Attestation.deploy();
  await attestation.waitForDeployment();

  const Pool = await hre.ethers.getContractFactory("KamaiLendingPool");
  const pool = await Pool.deploy(await token.getAddress(), await attestation.getAddress());
  await pool.waitForDeployment();

  // Seed: lender deposits 50,000 INRt; worker gets a 72k/month, ISS-720 attestation.
  await token.mint(lender.address, parse("100000"));
  await token.connect(lender).approve(await pool.getAddress(), parse("100000"));
  await pool.connect(lender).deposit(parse("50000"));
  await attestation.attest(
    worker.address,
    parse("72000"),
    720,
    hre.ethers.keccak256(hre.ethers.toUtf8Bytes("demo-statement")),
    90 * 24 * 3600
  );

  console.log("MockINRToken:      ", await token.getAddress());
  console.log("IncomeAttestation: ", await attestation.getAddress());
  console.log("KamaiLendingPool:  ", await pool.getAddress());
  console.log("Demo worker:       ", worker.address, "(ISS 720, 72,000 INR/month)");
  console.log("Lender deposit:    50,000 INRt");
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
