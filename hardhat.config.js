require("@nomicfoundation/hardhat-toolbox");

/** @type {import('hardhat/config').HardhatUserConfig} */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 }, viaIR: true },
  },
  networks: {
    hardhat: { allowBlocksWithSameTimestamp: true },
    localhost: { url: "http://127.0.0.1:8545" },
    // Polygon Amoy testnet (per the Round 1 plan). Set AMOY_RPC_URL +
    // PRIVATE_KEY in .env first.
    amoy: {
      url: process.env.AMOY_RPC_URL || "",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
  },
};
