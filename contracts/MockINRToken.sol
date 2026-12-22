// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title MockINRToken — demo INR stablecoin ("INRt")
/// @notice Stands in for a real rupee-backed stablecoin (e.g. a BharatLiquid
///         INR token) so the lending pool can be demoed end-to-end on a local
///         node / Sepolia without mainnet liquidity. 18 decimals, like most
///         ERC-20s. Minting is restricted to the owner (the deployer) for
///         seeding demos; a production token would be backed by reserves.
contract MockINRToken is ERC20, Ownable {
    constructor() ERC20("Bharat INR Token", "INRt") Ownable(msg.sender) {}

    function decimals() public pure override returns (uint8) {
        return 18;
    }

    /// @notice Mint demo tokens. Only the deployer/owner may call this.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
