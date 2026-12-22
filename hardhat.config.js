require("@nomicfoundation/hardhat-toolbox");

/** @type {import('hardhat/config').HardhatUserConfig} */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {
      // Lets tests freeze the block timestamp so interest is deterministic.
      allowBlocksWithSameTimestamp: true,
    },
    // Local Hardhat node:  npx hardhat node   then   npm run deploy:local
    localhost: { url: "http://127.0.0.1:8545" },
    // Sepolia testnet (for Defy'27 demo if you deploy there):
    //   set SEPOLIA_RPC_URL and PRIVATE_KEY in .env first.
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
    },
  },
};
