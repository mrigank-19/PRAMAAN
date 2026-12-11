const { expect } = require("chai");

async function expectRevert(promise, reason) {
  try {
    await promise;
  } catch (e) {
    expect(String(e.message || e)).to.include(reason);
    return;
  }
  throw new Error("expected revert: " + reason);
}
const hre = require("hardhat");

describe("PassportRegistry", () => {
  const id = "0x" + "11".repeat(32);
  const h = "0x" + "ab".repeat(32);
  let reg, issuer, other;

  beforeEach(async () => {
    [issuer, other] = await hre.ethers.getSigners();
    reg = await (await hre.ethers.getContractFactory("PassportRegistry")).deploy();
  });

  it("anchors a fingerprint and returns it", async () => {
    await reg.anchor(id, h);
    const [hash, ts] = await reg.anchored(id);
    expect(hash).to.equal(h);
    expect(Number(ts)).to.be.greaterThan(0);
    expect(await reg.matches(id, h)).to.equal(true);
  });

  it("detects a different fingerprint", async () => {
    await reg.anchor(id, h);
    expect(await reg.matches(id, "0x" + "cd".repeat(32))).to.equal(false);
  });

  it("reports an unknown passport as not anchored", async () => {
    const [hash, ts] = await reg.anchored(id);
    expect(Number(ts)).to.equal(0);
    expect(await reg.matches(id, h)).to.equal(false);
  });

  it("only the issuer can write", async () => {
    await expectRevert(reg.connect(other).anchor(id, h), "only issuer");
  });

  it("cannot overwrite an anchored passport", async () => {
    await reg.anchor(id, h);
    await expectRevert(reg.anchor(id, "0x" + "cd".repeat(32)), "already anchored");
  });
});
