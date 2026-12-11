const hre = require("hardhat");

async function main() {
  const factory = await hre.ethers.getContractFactory("PassportRegistry");
  const c = await factory.deploy();
  await c.waitForDeployment();
  const address = await c.getAddress();
  const [signer] = await hre.ethers.getSigners();
  console.log("PassportRegistry deployed");
  console.log("  contract address:", address);
  console.log("  issuer wallet:   ", signer.address);
  console.log("Set BLOCKCHAIN_CONTRACT to the contract address above for the backend.");
}

main().catch((e) => { console.error(e); process.exit(1); });
