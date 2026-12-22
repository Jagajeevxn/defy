// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title TrustTrailRegistry
/// @notice Shared verification and tracking layer for emergency fundraisers.
/// @dev Money never moves on-chain: donors pay in rupees by UPI through a
///      regulated payment partner. The chain holds *proof* only — verifier
///      identities, signed confirmations, bill fingerprints, payment and
///      receipt proofs, and campaign status. A smart contract enforces the
///      order of stages and blocks a second claim on the same bill among
///      participants, so trust travels across platforms instead of staying
///      inside one company's database.
///
///      Campaign state machine:
///        DRAFT -> VERIFIED -> LIVE -> FUNDED -> PAID -> USED -> CLOSED
///        DRAFT/VERIFIED/LIVE -> CANCELLED
///      Verifier identity, signed confirmation and bill fingerprint are
///      stored on-chain. Names, medical records and documents stay
///      off-chain (encrypted storage), and only a hash is anchored here.
contract TrustTrailRegistry is AccessControl, ReentrancyGuard {
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");
    bytes32 public constant GATEWAY_ROLE = keccak256("GATEWAY_ROLE");

    enum Status {
        DRAFT,       // 0 — raised by family, awaiting verification
        VERIFIED,    // 1 — hospital / verified NGO signed confirmation
        LIVE,        // 2 — accepting donations
        FUNDED,      // 3 — target reached
        PAID,        // 4 — money paid to the hospital
        USED,        // 5 — hospital receipt recorded
        CLOSED,      // 6 — done, surplus rule applied
        CANCELLED,   // 7 — withdrawn before funding completed
        REJECTED     // 8 — rejected during verification (reserved)
    }

    enum SurplusRule {
        REFUND_DONORS,    // 0 — surplus returned to donors pro-rata
        HOSPITAL_ADJUST,  // 1 — surplus adjusts the hospital bill
        NGO_REDIRECT      // 2 — surplus redirected by the verifying NGO
    }

    enum VerifierType { HOSPITAL, NGO }

    struct Verifier {
        string name;
        VerifierType verifierType;
        bool active;
        uint256 registeredAt;
    }

    struct Campaign {
        uint256 id;
        address family;
        address verifier; // hospital / NGO that signed the confirmation
        string hospitalId;
        string billNumber;
        bytes32 fingerprint; // keyed fingerprint of (hospitalId, billNumber, amount)
        uint256 targetAmount; // in paise (INR * 100)
        uint256 raisedAmount;
        uint256 paidAmount;
        Status status;
        SurplusRule surplusRule;
        bytes32 consentHash; // hash of the family's consent record (off-chain doc)
        bytes32 receiptHash; // hash of the hospital receipt (off-chain doc)
        uint256 createdAt;
        uint256 verifiedAt;
    }

    mapping(address => Verifier) public verifiers;
    mapping(uint256 => Campaign) public campaigns;
    mapping(bytes32 => uint256) public billClaims; // fingerprint -> campaign id (0 = unclaimed)
    uint256 public campaignCount;

    event VerifierRegistered(address indexed verifier, string name, VerifierType verifierType);
    event VerifierRevoked(address indexed verifier);
    event CampaignCreated(uint256 indexed campaignId, address indexed family, bytes32 indexed fingerprint, uint256 targetAmount);
    event CampaignVerified(uint256 indexed campaignId, address indexed verifier);
    event CampaignLive(uint256 indexed campaignId);
    event DonationRecorded(uint256 indexed campaignId, uint256 amount, bytes32 paymentRef);
    event PaymentToHospitalRecorded(uint256 indexed campaignId, uint256 amount, bytes32 paymentRef);
    event ReceiptRecorded(uint256 indexed campaignId, bytes32 receiptHash);
    event CampaignClosed(uint256 indexed campaignId);
    event CampaignCancelled(uint256 indexed campaignId);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(GATEWAY_ROLE, msg.sender);
    }

    // ---------------------------------------------------------- verifiers

    /// @notice Register a hospital or NGO as a verifier. Admin only.
    function registerVerifier(address verifier, string calldata name, VerifierType verifierType)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        require(verifier != address(0), "zero verifier");
        require(bytes(name).length > 0, "name required");
        verifiers[verifier] = Verifier({
            name: name,
            verifierType: verifierType,
            active: true,
            registeredAt: block.timestamp
        });
        _grantRole(VERIFIER_ROLE, verifier);
        emit VerifierRegistered(verifier, name, verifierType);
    }

    /// @notice Revoke a verifier (e.g. after a bad signature). Their past
    ///         confirmations remain on-chain, but they cannot sign new ones.
    function revokeVerifier(address verifier) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(verifiers[verifier].registeredAt != 0, "unknown verifier");
        verifiers[verifier].active = false;
        emit VerifierRevoked(verifier);
    }

    function isActiveVerifier(address verifier) external view returns (bool) {
        return verifiers[verifier].active && hasRole(VERIFIER_ROLE, verifier);
    }

    // -------------------------------------------------------- fingerprints

    /// @notice Deterministic fingerprint of a bill: hospital + bill number +
    ///         amount. Production uses an HMAC keyed with a service-held
    ///         secret (see server/fingerprint.js); this helper lets any
    ///         client compute the same value for the demo.
    function computeFingerprint(string calldata hospitalId, string calldata billNumber, uint256 amount)
        external
        pure
        returns (bytes32)
    {
        return keccak256(abi.encodePacked(hospitalId, "|", billNumber, "|", amount));
    }

    /// @notice True if a bill is already claimed by an open campaign.
    function isBillClaimed(bytes32 fingerprint) external view returns (bool) {
        return billClaims[fingerprint] != 0;
    }

    // --------------------------------------------------------- campaigns

    /// @notice Raise a fundraising request. The family consents first; the
    ///         consent document stays off-chain, only its hash is anchored.
    /// @dev Reverts if the bill fingerprint is already claimed — this is
    ///      the cross-platform duplicate check, enforced on-chain.
    function createCampaign(
        string calldata hospitalId,
        string calldata billNumber,
        uint256 targetAmount,
        bytes32 fingerprint,
        SurplusRule surplusRule,
        bytes32 consentHash
    ) external returns (uint256 campaignId) {
        require(targetAmount > 0, "target must be > 0");
        require(fingerprint != bytes32(0), "fingerprint required");
        require(consentHash != bytes32(0), "consent hash required");
        require(uint256(surplusRule) <= uint256(SurplusRule.NGO_REDIRECT), "bad surplus rule");
        require(billClaims[fingerprint] == 0, "duplicate bill already claimed");

        campaignId = ++campaignCount;
        billClaims[fingerprint] = campaignId;
        campaigns[campaignId] = Campaign({
            id: campaignId,
            family: msg.sender,
            verifier: address(0),
            hospitalId: hospitalId,
            billNumber: billNumber,
            fingerprint: fingerprint,
            targetAmount: targetAmount,
            raisedAmount: 0,
            paidAmount: 0,
            status: Status.DRAFT,
            surplusRule: surplusRule,
            consentHash: consentHash,
            receiptHash: bytes32(0),
            createdAt: block.timestamp,
            verifiedAt: 0
        });
        emit CampaignCreated(campaignId, msg.sender, fingerprint, targetAmount);
    }

    /// @notice Hospital / verified NGO signs confirmation of the case and
    ///         estimate. Only an active verifier may sign; DRAFT -> VERIFIED.
    function confirmCampaign(uint256 campaignId) external onlyRole(VERIFIER_ROLE) nonReentrant {
        Campaign storage c = campaigns[campaignId];
        require(c.id != 0, "no such campaign");
        require(verifiers[msg.sender].active, "verifier revoked");
        require(c.status == Status.DRAFT, "not in DRAFT");
        c.verifier = msg.sender;
        c.status = Status.VERIFIED;
        c.verifiedAt = block.timestamp;
        emit CampaignVerified(campaignId, msg.sender);
    }

    /// @notice Family opens a verified campaign for donations. VERIFIED -> LIVE.
    function goLive(uint256 campaignId) external nonReentrant {
        Campaign storage c = campaigns[campaignId];
        require(c.id != 0, "no such campaign");
        require(msg.sender == c.family, "only the family");
        require(c.status == Status.VERIFIED, "must be verified first");
        c.status = Status.LIVE;
        emit CampaignLive(campaignId);
    }

    /// @notice Payment partner records a UPI donation (simulated in the
    ///         demo). LIVE/FUNDED only; reaching target flips to FUNDED.
    function recordDonation(uint256 campaignId, uint256 amount, bytes32 paymentRef)
        external
        onlyRole(GATEWAY_ROLE)
        nonReentrant
    {
        Campaign storage c = campaigns[campaignId];
        require(c.id != 0, "no such campaign");
        require(amount > 0, "amount must be > 0");
        require(paymentRef != bytes32(0), "payment ref required");
        require(c.status == Status.LIVE || c.status == Status.FUNDED, "campaign not live");
        c.raisedAmount += amount;
        if (c.raisedAmount >= c.targetAmount) {
            c.status = Status.FUNDED;
        }
        emit DonationRecorded(campaignId, amount, paymentRef);
    }

    /// @notice Payment partner records payment to the hospital.
    ///         FUNDED -> PAID once the full target has been paid.
    function recordPaymentToHospital(uint256 campaignId, uint256 amount, bytes32 paymentRef)
        external
        onlyRole(GATEWAY_ROLE)
        nonReentrant
    {
        Campaign storage c = campaigns[campaignId];
        require(c.id != 0, "no such campaign");
        require(amount > 0, "amount must be > 0");
        require(paymentRef != bytes32(0), "payment ref required");
        require(c.status == Status.FUNDED, "campaign not funded");
        c.paidAmount += amount;
        if (c.paidAmount >= c.targetAmount) {
            c.status = Status.PAID;
        }
        emit PaymentToHospitalRecorded(campaignId, amount, paymentRef);
    }

    /// @notice Hospital receipt recorded by the payment partner. PAID -> USED.
    function recordReceipt(uint256 campaignId, bytes32 receiptHash)
        external
        onlyRole(GATEWAY_ROLE)
        nonReentrant
    {
        Campaign storage c = campaigns[campaignId];
        require(c.id != 0, "no such campaign");
        require(receiptHash != bytes32(0), "receipt hash required");
        require(c.status == Status.PAID, "campaign not paid");
        c.receiptHash = receiptHash;
        c.status = Status.USED;
        emit ReceiptRecorded(campaignId, receiptHash);
    }

    /// @notice Close a completed campaign. USED -> CLOSED. The surplus
    ///         rule was declared before donating, so closure is unambiguous.
    function closeCampaign(uint256 campaignId) external nonReentrant {
        Campaign storage c = campaigns[campaignId];
        require(c.id != 0, "no such campaign");
        require(msg.sender == c.family || msg.sender == c.verifier, "only family or verifier");
        require(c.status == Status.USED, "campaign not used");
        c.status = Status.CLOSED;
        emit CampaignClosed(campaignId);
    }

    /// @notice Cancel an open campaign and release its bill claim.
    function cancelCampaign(uint256 campaignId) external nonReentrant {
        Campaign storage c = campaigns[campaignId];
        require(c.id != 0, "no such campaign");
        require(msg.sender == c.family, "only the family");
        require(
            c.status == Status.DRAFT || c.status == Status.VERIFIED || c.status == Status.LIVE,
            "too late to cancel"
        );
        billClaims[c.fingerprint] = 0;
        c.status = Status.CANCELLED;
        emit CampaignCancelled(campaignId);
    }
}
