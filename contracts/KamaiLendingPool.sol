// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./IncomeAttestation.sol";

/// @title KamaiLendingPool
/// @notice Collateral-free micro-lending pool for gig workers, underwritten
///         by on-chain income attestations instead of CIBIL scores.
/// @dev Flow:
///        1. Lenders deposit INRt into the pool and receive a 1:1 position.
///        2. The scoring oracle attests a worker's income + ISS.
///        3. The worker borrows up to a multiple of attested monthly income
///           (2.0x / 1.5x / 1.0x by ISS tier) at a tiered APR.
///        4. Repayment is interest-first. Delivery platforms / aggregators
///           can escrow a worker's next payout, which auto-settles the loan
///           (escrowed-earnings repayment — no collateral, no chasing).
///        Interest is simple interest accrued on outstanding principal.
///        The pool never holds more risk than lenders supplied: borrows are
///        capped by available liquidity and by the worker's attestation.
contract KamaiLendingPool is AccessControl, ReentrancyGuard {
    using SafeERC20 for IERC20;

    bytes32 public constant PLATFORM_ROLE = keccak256("PLATFORM_ROLE");

    uint256 public constant MIN_ISS = 400; // below this: no loan
    uint256 public constant BPS = 10_000;
    uint256 public constant SECONDS_PER_YEAR = 365 days;

    IERC20 public immutable token;
    IncomeAttestation public immutable attestation;

    uint256 public totalDeposits; // sum of lender positions
    uint256 public totalBorrowed; // outstanding principal across active loans
    uint256 public totalEscrowed; // INRt held as worker escrow (not withdrawable)
    uint256 public nextLoanId = 1;

    struct Loan {
        uint256 id;
        address worker;
        uint256 principal; // original principal
        uint256 repaidPrincipal;
        uint256 repaidInterest;
        uint256 rateBps; // APR in basis points (e.g. 1200 = 12%)
        uint256 startTimestamp;
        bool active;
        bool settledFromEscrow;
    }

    mapping(uint256 => Loan) public loans;
    mapping(address => uint256) public lenderPosition;
    mapping(address => uint256) public escrowedEarnings; // worker -> escrowed INRt

    event Deposited(address indexed lender, uint256 amount);
    event Withdrawn(address indexed lender, uint256 amount);
    event Borrowed(uint256 indexed loanId, address indexed worker, uint256 amount, uint256 rateBps);
    event Repaid(uint256 indexed loanId, address indexed payer, uint256 amount, uint256 interestPart, uint256 principalPart);
    event EarningsEscrowed(address indexed worker, address indexed platform, uint256 amount);
    event SettledFromEscrow(uint256 indexed loanId, uint256 amount);

    constructor(address token_, address attestation_) {
        require(token_ != address(0) && attestation_ != address(0), "zero address");
        token = IERC20(token_);
        attestation = IncomeAttestation(attestation_);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(PLATFORM_ROLE, msg.sender);
    }

    // ------------------------------------------------------------- lenders

    /// @notice Deposit INRt. Returns a 1:1 position (no share-price games).
    function deposit(uint256 amount) external nonReentrant {
        require(amount > 0, "amount must be > 0");
        token.safeTransferFrom(msg.sender, address(this), amount);
        lenderPosition[msg.sender] += amount;
        totalDeposits += amount;
        emit Deposited(msg.sender, amount);
    }

    /// @notice Withdraw a deposit, up to the liquid (unborrowed) balance.
    function withdraw(uint256 amount) external nonReentrant {
        require(amount > 0, "amount must be > 0");
        require(lenderPosition[msg.sender] >= amount, "insufficient position");
        require(liquidBalance() >= amount, "insufficient liquidity");
        lenderPosition[msg.sender] -= amount;
        totalDeposits -= amount;
        token.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    /// @notice Funds lenders may withdraw / borrowers may draw: pool balance
    ///         minus outstanding principal minus escrowed worker earnings.
    function liquidBalance() public view returns (uint256) {
        uint256 balance = token.balanceOf(address(this));
        uint256 locked = totalBorrowed + totalEscrowed;
        return balance >= locked ? balance - locked : 0;
    }

    // -------------------------------------------------------------- borrowing

    /// @notice ISS tier -> (max multiple of monthly income, APR).
    function tierFor(uint256 iss)
        public
        pure
        returns (uint256 multipleX100, uint256 rateBps)
    {
        if (iss >= 700) return (200, 1200); // 2.0x, 12% APR
        if (iss >= 500) return (150, 1800); // 1.5x, 18% APR
        if (iss >= MIN_ISS) return (100, 2400); // 1.0x, 24% APR
        revert("ISS too low");
    }

    /// @notice Borrow against a valid income attestation. No collateral.
    function borrow(uint256 amount) external nonReentrant returns (uint256 loanId) {
        require(amount > 0, "amount must be > 0");
        require(attestation.isValid(msg.sender), "no valid attestation");
        IncomeAttestation.Attestation memory a = attestation.getAttestation(msg.sender);
        (uint256 multipleX100, uint256 rateBps) = tierFor(a.iss);

        uint256 cap = (a.monthlyIncome * multipleX100) / 100;
        require(outstandingPrincipal(msg.sender) + amount <= cap, "exceeds income-based cap");
        require(liquidBalance() >= amount, "insufficient pool liquidity");

        token.safeTransfer(msg.sender, amount);
        totalBorrowed += amount;
        loanId = nextLoanId++;
        loans[loanId] = Loan({
            id: loanId,
            worker: msg.sender,
            principal: amount,
            repaidPrincipal: 0,
            repaidInterest: 0,
            rateBps: rateBps,
            startTimestamp: block.timestamp,
            active: true,
            settledFromEscrow: false
        });
        emit Borrowed(loanId, msg.sender, amount, rateBps);
    }

    // -------------------------------------------------------------- repayment

    /// @notice Interest accrued on a loan since start, net of interest repaid.
    function accruedInterest(uint256 loanId) public view returns (uint256) {
        Loan storage l = loans[loanId];
        require(l.id != 0, "loan does not exist");
        uint256 outstanding = l.principal - l.repaidPrincipal;
        if (outstanding == 0) return 0;
        uint256 elapsed = block.timestamp - l.startTimestamp;
        uint256 raw = (outstanding * l.rateBps * elapsed) / (BPS * SECONDS_PER_YEAR);
        return raw > l.repaidInterest ? raw - l.repaidInterest : 0;
    }

    function outstandingPrincipal(address worker) public view returns (uint256 sum) {
        for (uint256 i = 1; i < nextLoanId; i++) {
            if (loans[i].worker == worker) sum += loans[i].principal - loans[i].repaidPrincipal;
        }
    }

    /// @notice Repay a loan. Interest is paid first, then principal.
    function repay(uint256 loanId, uint256 amount) external nonReentrant {
        Loan storage l = loans[loanId];
        require(l.active, "loan not active");
        require(amount > 0, "amount must be > 0");
        _applyRepayment(l, amount, msg.sender);
    }

    function _applyRepayment(Loan storage l, uint256 amount, address payer) internal {
        uint256 interestDue = accruedInterest(l.id);
        uint256 principalDue = l.principal - l.repaidPrincipal;
        uint256 toInterest = amount > interestDue ? interestDue : amount;
        uint256 toPrincipal = amount - toInterest;
        require(toPrincipal <= principalDue, "overpayment");
        require(toInterest + toPrincipal == amount, "internal error");

        token.safeTransferFrom(payer, address(this), amount);
        l.repaidInterest += toInterest;
        l.repaidPrincipal += toPrincipal;
        totalBorrowed -= toPrincipal;

        if (l.repaidPrincipal == l.principal && accruedInterest(l.id) == 0) {
            l.active = false;
        }
        emit Repaid(l.id, payer, amount, toInterest, toPrincipal);
    }

    // ------------------------------------------------- escrowed-earnings repay

    /// @notice A platform (delivery app, aggregator) escrows a worker's next
    ///         payout so the loan auto-repays. Platform role only.
    function escrowEarnings(address worker, uint256 amount) external onlyRole(PLATFORM_ROLE) nonReentrant {
        require(worker != address(0) && amount > 0, "bad escrow");
        token.safeTransferFrom(msg.sender, address(this), amount);
        escrowedEarnings[worker] += amount;
        totalEscrowed += amount;
        emit EarningsEscrowed(worker, msg.sender, amount);
    }

    /// @notice Settle the worker's oldest active loan from escrowed earnings.
    /// @return repaid amount actually settled (0 if nothing to settle).
    function settleFromEscrow(address worker) external nonReentrant returns (uint256 repaid) {
        uint256 available = escrowedEarnings[worker];
        require(available > 0, "no escrowed earnings");
        for (uint256 i = 1; i < nextLoanId; i++) {
            Loan storage l = loans[i];
            if (!l.active || l.worker != worker) continue;
            uint256 due = accruedInterest(l.id) + (l.principal - l.repaidPrincipal);
            uint256 pay = available > due ? due : available;
            // Release escrow first, then apply through the normal path by
            // pulling from the pool's own balance: we temporarily account by
            // zeroing escrow and crediting the repayment inline.
            escrowedEarnings[worker] -= pay;
            totalEscrowed -= pay;
            available -= pay;
            _settleFromPoolBalance(l, pay);
            emit SettledFromEscrow(l.id, pay);
            repaid += pay;
            if (available == 0) break;
        }
    }

    /// @dev Same interest-first logic as repay(), but the funds already sit in
    ///      the pool's token balance (they arrived via escrowEarnings), so no
    ///      transfer is needed — the accounting only needs to move value out
    ///      of the escrow bucket into repaid counters.
    function _settleFromPoolBalance(Loan storage l, uint256 amount) internal {
        uint256 interestDue = accruedInterest(l.id);
        uint256 toInterest = amount > interestDue ? interestDue : amount;
        uint256 toPrincipal = amount - toInterest;
        l.repaidInterest += toInterest;
        l.repaidPrincipal += toPrincipal;
        totalBorrowed -= toPrincipal;
        if (l.repaidPrincipal == l.principal && accruedInterest(l.id) == 0) {
            l.active = false;
            l.settledFromEscrow = true;
        }
    }

    function utilizationBps() external view returns (uint256) {
        if (totalDeposits == 0) return 0;
        return (totalBorrowed * BPS) / totalDeposits;
    }
}
