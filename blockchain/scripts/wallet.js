// Creates a brand-new throwaway wallet for the platform to sign passport fingerprints with.
// Nothing is saved to disk: copy the key into an environment variable yourself.
const { Wallet } = require("ethers");

const w = Wallet.createRandom();
console.log("Wallet created (use it for test networks only, never for real money)\n");
console.log("  Address (public, paste this into the faucet):", w.address);
console.log("  Private key (secret, keep it out of files and chats):", w.privateKey);
console.log("\nPowerShell, in the window where you deploy and run the backend:");
console.log(`  $env:DEPLOYER_PRIVATE_KEY = "${w.privateKey}"`);
console.log(`  $env:BLOCKCHAIN_PRIVATE_KEY = "${w.privateKey}"`);
