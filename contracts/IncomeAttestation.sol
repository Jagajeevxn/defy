// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/// @title IncomeAttestation
/// @notice Stores off-chain-verified income attestations on-chain.
/// @dev The scoring service (Adaption model + UPI/bank statement checks) is
///      the only entity allowed to attest. A worker's Income Stability Score
///      (ISS, 0–1000) and average monthly income become public, portable and
///      tamper-evident — any lender can read them without trusting the
///      platform. The raw statement never goes on-chain, only its keccak256
///      hash, so the worker can prove "this attestation came from this exact
///      statement" while keeping transaction details private.
contract IncomeAttestation is AccessControl {
    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");

    struct Attestation {
        uint256 monthlyIncome; // average monthly income, in INRt (18 decimals)
        uint256 iss; // Income Stability Score, 0..1000
        bytes32 proofHash; // keccak256 of the source statement (CSV/PDF)
        uint256 attestedAt;
        uint256 validUntil; // attestation expires; worker must re-verify
        bool revoked;
    }

    mapping(address => Attestation) private _attestations;

    event Attested(
        address indexed worker,
        uint256 monthlyIncome,
        uint256 iss,
        bytes32 proofHash,
        uint256 validUntil
    );
    event Revoked(address indexed worker);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ORACLE_ROLE, msg.sender);
    }

    /// @notice Record a fresh attestation for a worker. Oracle only.
    function attest(
        address worker,
        uint256 monthlyIncome,
        uint256 iss,
        bytes32 proofHash,
        uint256 validitySeconds
    ) external onlyRole(ORACLE_ROLE) {
        require(worker != address(0), "zero worker");
        require(monthlyIncome > 0, "income must be > 0");
        require(iss <= 1000, "iss must be 0..1000");
        require(proofHash != bytes32(0), "proof hash required");

        _attestations[worker] = Attestation({
            monthlyIncome: monthlyIncome,
            iss: iss,
            proofHash: proofHash,
            attestedAt: block.timestamp,
            validUntil: block.timestamp + validitySeconds,
            revoked: false
        });
        emit Attested(worker, monthlyIncome, iss, proofHash, block.timestamp + validitySeconds);
    }

    /// @notice A worker can revoke their own attestation at any time
    ///         (e.g. before a loan is drawn).
    function revoke() external {
        require(_attestations[msg.sender].attestedAt != 0, "no attestation");
        _attestations[msg.sender].revoked = true;
        emit Revoked(msg.sender);
    }

    function getAttestation(address worker)
        external
        view
        returns (Attestation memory)
    {
        return _attestations[worker];
    }

    /// @notice True only if an attestation exists, is unexpired, unrevoked.
    function isValid(address worker) external view returns (bool) {
        Attestation memory a = _attestations[worker];
        return a.attestedAt != 0 && !a.revoked && block.timestamp <= a.validUntil;
    }
}
