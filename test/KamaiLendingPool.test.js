const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const { parseEther } = ethers;

const VALIDITY = 90 * 24 * 3600;

async function setup() {
  const [deployer, lender, worker, platform, stranger] = await ethers.getSigners();
  const Token = await ethers.getContractFactory("MockINRToken");
  const token = await Token.deploy();
  const Attestation = await ethers.getContractFactory("IncomeAttestation");
  const attestation = await Attestation.deploy();
  const Pool = await ethers.getContractFactory("KamaiLendingPool");
  const pool = await Pool.deploy(await token.getAddress(), await attestation.getAddress());

  await token.mint(lender.address, parseEther("100000"));
  await token.mint(worker.address, parseEther("20000"));
  await token.mint(platform.address, parseEther("10000"));
  await token.connect(lender).approve(await pool.getAddress(), parseEther("100000"));
  await token.connect(worker).approve(await pool.getAddress(), parseEther("20000"));
  await token.connect(platform).approve(await pool.getAddress(), parseEther("10000"));
  await pool.grantRole(await pool.PLATFORM_ROLE(), platform.address);

  return { deployer, lender, worker, platform, stranger, token, attestation, pool };
}

function attest(attestation, worker, income, iss) {
  return attestation.attest(worker, parseEther(income.toString()), iss, ethers.keccak256(ethers.toUtf8Bytes("statement")), VALIDITY);
}

describe("KamaiLendingPool", function () {
  it("lets lenders deposit and withdraw when liquid", async function () {
    const { lender, token, pool } = await setup();
    await pool.connect(lender).deposit(parseEther("5000"));
    expect(await pool.lenderPosition(lender.address)).to.equal(parseEther("5000"));
    await pool.connect(lender).withdraw(parseEther("2000"));
    expect(await token.balanceOf(lender.address)).to.equal(parseEther("97000"));
  });

  it("rejects borrows without a valid attestation", async function () {
    const { worker, pool } = await setup();
    await expect(pool.connect(worker).borrow(parseEther("1000"))).to.be.revertedWith("no valid attestation");
  });

  it("caps borrows by ISS tier (700+ -> 2.0x income, 12% APR)", async function () {
    const { worker, lender, attestation, pool } = await setup();
    await pool.connect(lender).deposit(parseEther("50000"));
    await attest(attestation, worker.address, 20000, 720);
    await expect(pool.connect(worker).borrow(parseEther("40001"))).to.be.revertedWith("exceeds income-based cap");
    const id = await pool.connect(worker).borrow.staticCall(parseEther("40000"));
    await pool.connect(worker).borrow(parseEther("40000"));
    const loan = await pool.loans(id);
    expect(loan.rateBps).to.equal(1200);
    expect(loan.active).to.equal(true);
  });

  it("rejects low ISS (<400) entirely", async function () {
    const { worker, lender, attestation, pool } = await setup();
    await pool.connect(lender).deposit(parseEther("50000"));
    await attest(attestation, worker.address, 15000, 350);
    await expect(pool.connect(worker).borrow(parseEther("1000"))).to.be.revertedWith("ISS too low");
  });

  it("accrues interest and repays interest-first", async function () {
    const { worker, lender, attestation, pool } = await setup();
    await pool.connect(lender).deposit(parseEther("50000"));
    await attest(attestation, worker.address, 20000, 720);
    const id = await pool.connect(worker).borrow.staticCall(parseEther("10000"));
    await pool.connect(worker).borrow(parseEther("10000"));
    await time.increase(365 * 24 * 3600); // one year at 12% -> ~1200 interest
    const due = await pool.accruedInterest(id);
    expect(due).to.be.closeTo(parseEther("1200"), parseEther("1"));
    // Freeze the clock so interest does not grow between reading `due` and repaying.
    await time.setNextBlockTimestamp(await time.latest());
    await pool.connect(worker).repay(id, parseEther("10000") + due);
    const loan = await pool.loans(id);
    expect(loan.active).to.equal(false);
    expect(await pool.totalBorrowed()).to.equal(0);
  });

  it("settles a loan from platform-escrowed earnings", async function () {
    const { worker, lender, platform, attestation, pool } = await setup();
    await pool.connect(lender).deposit(parseEther("50000"));
    await attest(attestation, worker.address, 20000, 720);
    const id = await pool.connect(worker).borrow.staticCall(parseEther("5000"));
    await pool.connect(worker).borrow(parseEther("5000"));
    await pool.connect(platform).escrowEarnings(worker.address, parseEther("6000"));
    await pool.settleFromEscrow(worker.address);
    const loan = await pool.loans(id);
    expect(loan.active).to.equal(false);
    expect(loan.settledFromEscrow).to.equal(true);
    // Remainder is ~1000 INRt minus a few seconds of accrued interest.
    const remainder = await pool.escrowedEarnings(worker.address);
    expect(remainder <= parseEther("1000") && remainder > parseEther("999")).to.equal(true);
  });

  it("only platforms can escrow earnings", async function () {
    const { worker, stranger, pool } = await setup();
    await expect(pool.connect(stranger).escrowEarnings(worker.address, parseEther("100"))).to.be.reverted;
  });

  it("blocks lender withdrawal of borrowed funds", async function () {
    const { worker, lender, attestation, pool } = await setup();
    await pool.connect(lender).deposit(parseEther("5000"));
    await attest(attestation, worker.address, 20000, 720);
    await pool.connect(worker).borrow(parseEther("4500"));
    await expect(pool.connect(lender).withdraw(parseEther("1000"))).to.be.revertedWith("insufficient liquidity");
  });

  it("expires attestations", async function () {
    const { worker, attestation } = await setup();
    await attestation.attest(worker.address, parseEther("20000"), 720, ethers.keccak256(ethers.toUtf8Bytes("s")), 3600);
    expect(await attestation.isValid(worker.address)).to.equal(true);
    await time.increase(3601);
    expect(await attestation.isValid(worker.address)).to.equal(false);
  });
});
