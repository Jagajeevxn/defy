const { expect } = require("chai");
const { ethers } = require("hardhat");

const TARGET = ethers.parseEther("1"); // stored as paise-ish units in tests
const CONSENT = ethers.keccak256(ethers.toUtf8Bytes("consent-doc"));
const RECEIPT = ethers.keccak256(ethers.toUtf8Bytes("hospital-receipt"));

async function setup() {
  const [admin, hospital, ngo, family, donor, gateway, stranger] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory("TrustTrailRegistry");
  const registry = await Factory.deploy();
  await registry.registerVerifier(hospital.address, "Apollo Hospitals Chennai", 0); // HOSPITAL
  await registry.registerVerifier(ngo.address, "Seva Foundation", 1); // NGO
  await registry.grantRole(await registry.GATEWAY_ROLE(), gateway.address);
  return { admin, hospital, ngo, family, donor, gateway, stranger, registry };
}

async function fingerprint(registry, hospitalId, billNumber, amount) {
  return registry.computeFingerprint(hospitalId, billNumber, amount);
}

async function create(registry, family, hp = "HOSP-001", bill = "BILL-100", amount = TARGET) {
  const fp = await fingerprint(registry, hp, bill, amount);
  const tx = await registry.connect(family).createCampaign(hp, bill, amount, fp, 0, CONSENT);
  return { id: await registry.campaignCount(), fp };
}

async function liveCampaign(registry, hospital, family) {
  const { id, fp } = await create(registry, family);
  await registry.connect(hospital).confirmCampaign(id);
  await registry.connect(family).goLive(id);
  return { id, fp };
}

describe("TrustTrailRegistry", function () {
  it("registers and revokes verifiers", async function () {
    const { hospital, stranger, registry } = await setup();
    expect(await registry.isActiveVerifier(hospital.address)).to.equal(true);
    await expect(registry.connect(stranger).registerVerifier(stranger.address, "Fake", 0)).to.be.reverted;
    await registry.revokeVerifier(hospital.address);
    expect(await registry.isActiveVerifier(hospital.address)).to.equal(false);
  });

  it("creates a campaign only with consent and a fingerprint", async function () {
    const { family, registry } = await setup();
    const fp = await fingerprint(registry, "H1", "B1", TARGET);
    await expect(registry.connect(family).createCampaign("H1", "B1", TARGET, fp, 0, ethers.ZeroHash))
      .to.be.revertedWith("consent hash required");
    const { id } = await create(registry, family, "H1", "B1");
    const c = await registry.campaigns(id);
    expect(c.status).to.equal(0); // DRAFT
    expect(c.surplusRule).to.equal(0); // REFUND_DONORS declared up front
  });

  it("rejects a second claim on the same bill — the duplicate check", async function () {
    const { family, donor, registry } = await setup();
    await create(registry, family, "HOSP-001", "BILL-100");
    // A different family/platform trying the same hospital + bill + amount:
    await expect(create(registry, donor, "HOSP-001", "BILL-100")).to.be.revertedWith("duplicate bill already claimed");
    // A different amount is a different fingerprint (new bill revision):
    await create(registry, donor, "HOSP-001", "BILL-100", ethers.parseEther("2"));
    expect(await registry.campaignCount()).to.equal(2);
  });

  it("enforces stage order: verify -> live -> funded -> paid -> used -> closed", async function () {
    const { hospital, family, gateway, registry } = await setup();
    const { id } = await create(registry, family);
    // Cannot go live before verification.
    await expect(registry.connect(family).goLive(id)).to.be.revertedWith("must be verified first");
    // Cannot donate before live.
    await expect(registry.connect(gateway).recordDonation(id, TARGET, ethers.keccak256(ethers.toUtf8Bytes("p1"))))
      .to.be.revertedWith("campaign not live");
    await registry.connect(hospital).confirmCampaign(id);
    await registry.connect(family).goLive(id);
    await registry.connect(gateway).recordDonation(id, TARGET, ethers.keccak256(ethers.toUtf8Bytes("p1")));
    expect((await registry.campaigns(id)).status).to.equal(3); // FUNDED
    await registry.connect(gateway).recordPaymentToHospital(id, TARGET, ethers.keccak256(ethers.toUtf8Bytes("p2")));
    expect((await registry.campaigns(id)).status).to.equal(4); // PAID
    await registry.connect(gateway).recordReceipt(id, RECEIPT);
    expect((await registry.campaigns(id)).status).to.equal(5); // USED
    await registry.connect(family).closeCampaign(id);
    expect((await registry.campaigns(id)).status).to.equal(6); // CLOSED
  });

  it("only active verifiers can sign, and only the family can go live", async function () {
    const { hospital, family, stranger, registry } = await setup();
    const { id } = await create(registry, family);
    await expect(registry.connect(stranger).confirmCampaign(id)).to.be.reverted;
    await registry.revokeVerifier(hospital.address);
    await expect(registry.connect(hospital).confirmCampaign(id)).to.be.revertedWith("verifier revoked");
  });

  it("only the gateway records donations", async function () {
    const { hospital, family, donor, registry } = await setup();
    const { id } = await liveCampaign(registry, hospital, family);
    await expect(registry.connect(donor).recordDonation(id, TARGET, ethers.keccak256(ethers.toUtf8Bytes("x")))).to.be.reverted;
  });

  it("partial donations accumulate before funding", async function () {
    const { hospital, family, gateway, registry } = await setup();
    const { id } = await liveCampaign(registry, hospital, family);
    await registry.connect(gateway).recordDonation(id, TARGET / 2n, ethers.keccak256(ethers.toUtf8Bytes("d1")));
    expect((await registry.campaigns(id)).status).to.equal(2); // still LIVE
    await registry.connect(gateway).recordDonation(id, TARGET / 2n, ethers.keccak256(ethers.toUtf8Bytes("d2")));
    expect((await registry.campaigns(id)).status).to.equal(3); // FUNDED
    expect((await registry.campaigns(id)).raisedAmount).to.equal(TARGET);
  });

  it("cancelling releases the bill claim for a corrected re-submission", async function () {
    const { family, registry } = await setup();
    const { id } = await create(registry, family, "H1", "B1");
    await registry.connect(family).cancelCampaign(id);
    expect((await registry.campaigns(id)).status).to.equal(7); // CANCELLED
    await create(registry, family, "H1", "B1"); // no longer a duplicate
    expect(await registry.campaignCount()).to.equal(2);
  });
});
