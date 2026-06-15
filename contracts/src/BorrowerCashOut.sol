// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract BorrowerCashOut {
    using SafeERC20 for IERC20;

    IERC20 public stablecoin;
    address public owner;

    mapping(bytes32 => bool) public claimed;

    event CashOutRequested(bytes32 indexed id, address indexed borrower, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "BCO: not owner");
        _;
    }

    constructor(address _stablecoin) {
        require(_stablecoin != address(0), "BCO: invalid stablecoin");
        stablecoin = IERC20(_stablecoin);
        owner = msg.sender;
    }

    function cashOut(bytes32 id, uint256 amount) external {
        require(!claimed[id], "BCO: already claimed");
        require(stablecoin.balanceOf(address(this)) >= amount, "BCO: insufficient funds");

        claimed[id] = true;
        stablecoin.safeTransfer(msg.sender, amount);

        emit CashOutRequested(id, msg.sender, amount);
    }

    function depositFunds(uint256 amount) external {
        stablecoin.safeTransferFrom(msg.sender, address(this), amount);
    }

    function withdrawFunds(uint256 amount) external onlyOwner {
        stablecoin.safeTransfer(owner, amount);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "BCO: zero address");
        owner = newOwner;
    }
}
