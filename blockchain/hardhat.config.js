require("@nomicfoundation/hardhat-ethers");
const { subtask } = require("hardhat/config");
const { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } = require("hardhat/builtin-tasks/task-names");

// Compile with the solc package from npm, so no compiler download is needed (works offline).
const SOLC_VERSION = require("solc/package.json").version;
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, async (args, hre, runSuper) => {
  if (args.solcVersion === SOLC_VERSION) {
    return {
      compilerPath: require.resolve("solc/soljson.js"),
      isSolcJs: true,
      version: SOLC_VERSION,
      longVersion: SOLC_VERSION,
    };
  }
  return runSuper();
});

// Testnet settings come from environment variables only. Never write the key into a file.
//   TESTNET_RPC_URL        e.g. https://sepolia.base.org
//   DEPLOYER_PRIVATE_KEY   the throwaway wallet's private key (0x...)
const networks = { localhost: { url: "http://127.0.0.1:8545" } };
if (process.env.TESTNET_RPC_URL && process.env.DEPLOYER_PRIVATE_KEY) {
  networks.testnet = {
    url: process.env.TESTNET_RPC_URL,
    accounts: [process.env.DEPLOYER_PRIVATE_KEY],
  };
}

module.exports = { solidity: SOLC_VERSION, networks };
